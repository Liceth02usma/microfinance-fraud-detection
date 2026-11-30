"""Pruebas del análisis financiero: cuota, capacidad de pago e inconsistencias."""

from __future__ import annotations

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.data.generator import SyntheticDataGenerator
from app.data.schema import GeneratorConfig
from app.engines.financial import (
    CAPACIDAD_ADECUADA,
    CAPACIDAD_AJUSTADA,
    CAPACIDAD_INSUFICIENTE,
    add_financial_features,
    assess_capacity,
    compute_profile,
    cuota_mensual,
    monto_para_cuota,
)
from app.engines.hybrid import combine_with_capacity, get_hybrid_engine
from app.schemas.evaluation import EvaluationRequest, Semaforo

WEAK = [
    "sin_historial",
    "vive_lejos",
    "sin_local_fijo",
    "sin_fiador",
    "cedula_otra_region",
    "celular_prepago",
    "sin_cuenta_bancaria",
    "factura_manual",
    "fotos_poco_convincentes",
    "sin_referencias_comerciales",
    "nombre_distinto_recibo",
    "negocio_pequeno_monto",
    "direccion_sin_georreferenciar",
]


def _request(**overrides: object) -> EvaluationRequest:
    data: dict = {
        "id_solicitud": "SOL-FIN-1",
        "tipo_zona": "urbana",
        "oficina": "Oficina Centro",
        "genero": "masculino",
        "pertenencia_etnica": "ninguno",
        "producto_credito": "microempresa",
        "tipo_negocio": "local_fijo",
        "monto_solicitado": 5_000_000,
        "plazo_meses": 12,
        "ingresos_declarados": 2_500_000,
        "edad_solicitante": 40,
        "es_estacional": False,
        "antiguedad_negocio_meses": 60,
        **{k: False for k in WEAK},
    }
    data.update(overrides)
    return EvaluationRequest(**data)


# ── Fórmula de la cuota ──────────────────────────────────────────────────────


def test_cuota_matches_french_amortization() -> None:
    """Cuota fija: 10 M a 12 meses al 2 % mensual ≈ 945.596."""
    assert cuota_mensual(10_000_000, 0.02, 12) == pytest.approx(945_596, abs=1)
    assert cuota_mensual(1_200_000, 0.0, 12) == pytest.approx(100_000)


def test_monto_para_cuota_is_inverse_of_cuota() -> None:
    """El valor presente de la cuota devuelve el monto original."""
    cuota = cuota_mensual(7_500_000, 0.014, 18)
    assert monto_para_cuota(cuota, 0.014, 18) == pytest.approx(7_500_000)
    assert monto_para_cuota(100_000, 0.0, 12) == pytest.approx(1_200_000)


def test_cuota_rejects_invalid_term() -> None:
    """Un plazo no positivo es un error de programación."""
    with pytest.raises(ValueError):
        cuota_mensual(1_000_000, 0.02, 0)


# ── Capacidad de pago ────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("ingreso", "nivel"),
    [
        (3_000_000, CAPACIDAD_ADECUADA),
        (1_300_000, CAPACIDAD_AJUSTADA),
        (600_000, CAPACIDAD_INSUFICIENTE),
    ],
)
def test_capacity_levels_follow_financial_burden(ingreso: float, nivel: str) -> None:
    """La carga financiera define el nivel (30 % y 45 % en financial.yaml)."""
    result = assess_capacity(5_000_000, 12, ingreso, "microempresa", 40)
    assert result.nivel == nivel


def test_insufficient_capacity_suggests_viable_amount_and_term() -> None:
    """Sin capacidad, se propone un monto viable y un plazo que lo permite."""
    result = assess_capacity(5_000_000, 6, 1_500_000, "microempresa", 40)
    assert result.nivel == CAPACIDAD_INSUFICIENTE
    assert result.monto_maximo_sugerido is not None
    assert result.monto_maximo_sugerido < 5_000_000
    assert result.plazo_sugerido in (12, 18, 24, 36)
    assert "viable" in result.mensaje


def test_age_at_end_of_credit_is_checked() -> None:
    """El titular no debe terminar de pagar después de la edad máxima."""
    result = assess_capacity(2_000_000, 36, 3_000_000, "consumo", 69)
    assert result.edad_excede is True
    assert "años" in result.mensaje


# ── Inconsistencias financieras ──────────────────────────────────────────────


def test_profile_flags_each_inconsistency() -> None:
    """Cada inconsistencia se activa con su umbral de financial.yaml."""
    clean = compute_profile(5_000_000, 12, 2_500_000, "microempresa", "local_fijo", 60, 40)
    assert clean.inconsistencias == []

    odd = compute_profile(20_000_000, 12, 800_000, "consumo", "parcela_finca", 2, 40)
    assert set(odd.inconsistencias) == {
        "negocio_nuevo",
        "monto_alto_relativo",
        "monto_fuera_rango",
    }
    rich = compute_profile(5_000_000, 12, 15_000_000, "agropecuario", "parcela_finca", 60, 40)
    assert rich.ingreso_atipico is True


def test_vectorized_features_match_single_profile() -> None:
    """El ML ve en producción lo mismo que vio al entrenar."""
    df = pd.DataFrame(
        [
            {
                "monto_solicitado": 20_000_000,
                "plazo_meses": 12,
                "ingresos_declarados": 800_000,
                "producto_credito": "consumo",
                "tipo_negocio": "parcela_finca",
                "antiguedad_negocio_meses": 2,
            }
        ]
    )
    row = add_financial_features(df).iloc[0]
    single = compute_profile(20_000_000, 12, 800_000, "consumo", "parcela_finca", 2, 40)
    assert row["carga_financiera"] == pytest.approx(single.carga_financiera)
    assert row["monto_meses_ingreso"] == pytest.approx(single.monto_meses_ingreso)
    for name in ("ingreso_atipico", "negocio_nuevo", "monto_alto_relativo", "monto_fuera_rango"):
        assert bool(row[name]) == getattr(single, name)


# ── Coherencia del motor completo ────────────────────────────────────────────


def test_financial_data_change_the_verdict() -> None:
    """Los datos financieros cambian el resultado (antes eran ignorados)."""
    engine = get_hybrid_engine()
    base = engine.evaluate(_request(), explain=False)
    suspicious = engine.evaluate(
        _request(
            ingresos_declarados=15_000_000,
            antiguedad_negocio_meses=2,
            monto_solicitado=18_000_000,
        ),
        explain=False,
    )
    assert base.semaforo == Semaforo.VERDE
    assert suspicious.risk_score > base.risk_score + 40
    assert suspicious.semaforo_fraude == Semaforo.ROJO


def test_no_capacity_is_review_not_fraud() -> None:
    """Sin capacidad de pago: amarillo final, pero el fraude sigue en verde."""
    result = get_hybrid_engine().evaluate(
        _request(ingresos_declarados=900_000, monto_solicitado=8_000_000, plazo_meses=12),
        explain=False,
    )
    assert result.capacity is not None
    assert result.capacity.nivel == CAPACIDAD_INSUFICIENTE
    assert result.semaforo_fraude == Semaforo.VERDE
    assert result.semaforo == Semaforo.AMARILLO


def test_capacity_never_raises_to_red() -> None:
    """La capacidad solo eleva verde a amarillo; el rojo es exclusivo del fraude."""
    insufficient = assess_capacity(9_000_000, 6, 500_000, "consumo", 40)
    assert combine_with_capacity(Semaforo.VERDE, insufficient) == Semaforo.AMARILLO
    assert combine_with_capacity(Semaforo.AMARILLO, insufficient) == Semaforo.AMARILLO
    assert combine_with_capacity(Semaforo.ROJO, insufficient) == Semaforo.ROJO
    ok = assess_capacity(2_000_000, 12, 3_000_000, "consumo", 40)
    assert combine_with_capacity(Semaforo.VERDE, ok) == Semaforo.VERDE


def test_evaluate_endpoint_reports_capacity(client: TestClient) -> None:
    """La API devuelve capacidad, semáforo de fraude e inconsistencias."""
    payload = _request(antiguedad_negocio_meses=3).model_dump(mode="json")
    body = client.post("/api/v1/evaluate", json=payload).json()
    assert body["capacidad_pago"]["nivel"] == "adecuada"
    assert body["capacidad_pago"]["cuota_estimada"] > 0
    assert body["semaforo_fraude"] in ("verde", "amarillo", "rojo")
    assert body["inconsistencias_financieras"] == ["negocio_nuevo"]
    assert any("R-FIN-02" in f for f in body["explanatory_factors"])


# ── Coherencia del dataset sintético ─────────────────────────────────────────


def test_generator_links_fraud_with_financial_inconsistencies() -> None:
    """En el dataset, el fraude se asocia a inconsistencias financieras."""
    gen = SyntheticDataGenerator(GeneratorConfig(n_records=6000, fraud_rate=0.05, seed=7))
    df = add_financial_features(gen.generate_records())
    fraud = df[df["es_fraude_real"] == 1]
    legit = df[df["es_fraude_real"] == 0]
    assert fraud["negocio_nuevo"].mean() > 5 * legit["negocio_nuevo"].mean()
    assert fraud["ingreso_atipico"].mean() > 0.1
    assert legit["ingreso_atipico"].mean() < 0.005
    # La mayoría de legítimos pide un monto que puede pagar.
    assert (legit["carga_financiera"] <= 0.45).mean() > 0.85
