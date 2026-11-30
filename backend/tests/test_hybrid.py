"""Pruebas de la fusión híbrida (HU-18, HU-19, HU-27) y degradación.

Garantías cubiertas:
- HU-18: cada una de las 13 señales débiles presentada sola, en zona rural y
  urbana, jamás produce semáforo `rojo`.
- HU-27: los 3 casos de referencia (rural legítimo → verde/amarillo, urbano
  fraudulento → rojo, ambiguo → amarillo).
- HU-19: umbrales y pisos por indicios fuertes desde `app/core/fusion.yaml`.
- Degradación: motor ML ausente → fusión renormalizada y engine_status lo reporta.
"""

from __future__ import annotations

import pytest

from app.engines.hybrid import (
    HybridEngine,
    build_explanatory_factors,
    classify,
    get_hybrid_engine,
    load_fusion_config,
)
from app.schemas.evaluation import EvaluationRequest, Semaforo

WEAK_SIGNALS = [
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
STRONG_SIGNALS = [
    "cedula_alterada",
    "ingresos_inconsistentes",
    "factura_falsa",
    "referencias_falsas",
    "historial_adverso",
    "negocio_inconsistente",
]


def _base_request(**overrides: object) -> EvaluationRequest:
    """Solicitud limpia por defecto (rural); acepta overrides."""
    data: dict = {
        "id_solicitud": "SOL-T-0002",
        "tipo_zona": "rural",
        "oficina": "Corregimiento El Porvenir",
        "genero": "femenino",
        "pertenencia_etnica": "campesino",
        "producto_credito": "agropecuario",
        "tipo_negocio": "parcela_finca",
        "monto_solicitado": 5_000_000,
        "plazo_meses": 12,
        "ingresos_declarados": 1_500_000,
        "edad_solicitante": 40,
        "es_estacional": True,
        "antiguedad_negocio_meses": 60,
    }
    for name in WEAK_SIGNALS + STRONG_SIGNALS:
        data[name] = False
    data.update(overrides)
    return EvaluationRequest(**data)


@pytest.fixture(scope="module")
def engine() -> HybridEngine:
    """Instancia singleton de la fusión (modelos ya entrenados en models/)."""
    return get_hybrid_engine()


# ── HU-18: señal débil aislada jamás rojo ─────────────────────────────────────


@pytest.mark.parametrize("zona", ["rural", "urbana"])
@pytest.mark.parametrize("signal", WEAK_SIGNALS)
def test_weak_signal_alone_never_rojo(engine: HybridEngine, zona: str, signal: str) -> None:
    """HU-18: una señal débil aislada nunca alcanza `rojo` (26 casos)."""
    overrides: dict = {signal: True, "tipo_zona": zona}
    if zona == "urbana":
        overrides.update(tipo_negocio="local_fijo", es_estacional=False)
    result = engine.evaluate(_base_request(**overrides))
    assert result.semaforo is not Semaforo.ROJO, (
        f"{signal} en {zona} produjo rojo con score {result.risk_score}"
    )
    assert result.risk_score < 20.0


def test_all_weak_signals_rural_never_rojo(engine: HybridEngine) -> None:
    """HU-18: las 13 señales débiles juntas en rural siguen sin llegar a rojo."""
    overrides = {s: True for s in WEAK_SIGNALS}
    result = engine.evaluate(_base_request(**overrides))
    assert result.semaforo is Semaforo.VERDE
    assert result.risk_score < 20.0


# ── HU-27: casos de referencia ───────────────────────────────────────────────


def test_reference_rural_legit_is_verde_or_amarillo(engine: HybridEngine) -> None:
    """HU-27 caso 1: rural legítimo con varias señales débiles → verde/amarillo."""
    request = _base_request(
        sin_historial=True,
        celular_prepago=True,
        sin_cuenta_bancaria=True,
        vive_lejos=True,
        direccion_sin_georreferenciar=True,
        sin_local_fijo=True,
        factura_manual=True,
    )
    result = engine.evaluate(request)
    assert result.semaforo in (Semaforo.VERDE, Semaforo.AMARILLO)
    factors = build_explanatory_factors(request, result)
    assert len(factors) >= 3  # HU-20


def test_reference_urban_fraud_is_rojo(engine: HybridEngine) -> None:
    """HU-27 caso 2: urbano fraudulento con indicios fuertes → rojo."""
    request = _base_request(
        tipo_zona="urbana",
        tipo_negocio="local_fijo",
        es_estacional=False,
        genero="masculino",
        pertenencia_etnica="ninguno",
        producto_credito="consumo",
        monto_solicitado=20_000_000,
        ingresos_declarados=100_000,
        cedula_alterada=True,
        ingresos_inconsistentes=True,
        factura_falsa=True,
        sin_fiador=True,
    )
    result = engine.evaluate(request)
    assert result.semaforo is Semaforo.ROJO
    assert result.risk_score >= 70


def test_reference_ambiguous_is_amarillo(engine: HybridEngine) -> None:
    """HU-27 caso 3: caso ambiguo (1 indicio fuerte + señales débiles) → amarillo."""
    request = _base_request(
        ingresos_inconsistentes=True,
        sin_historial=True,
        celular_prepago=True,
    )
    result = engine.evaluate(request)
    assert result.semaforo is Semaforo.AMARILLO


# ── HU-19: umbrales y pisos ──────────────────────────────────────────────────


def test_fusion_config_loads_weights_and_thresholds() -> None:
    """HU-19: pesos 0.25/0.35/0.40 y pisos por indicios fuertes desde YAML."""
    config = load_fusion_config()
    assert config.weight_rules == pytest.approx(0.25)
    assert config.weight_bayesian == pytest.approx(0.35)
    assert config.weight_ml == pytest.approx(0.40)
    assert config.verde_max == 20
    assert config.amarillo_max == 40
    assert (1, Semaforo.AMARILLO) in config.strong_signal_floors
    assert (2, Semaforo.ROJO) in config.strong_signal_floors


def test_one_strong_signal_never_verde_by_floor() -> None:
    """HU-19: 1 indicio fuerte activa el piso → nunca verde."""
    config = load_fusion_config()
    semaforo = classify(10.0, config, strong_count=1)
    assert semaforo is Semaforo.AMARILLO


def test_two_strong_signals_always_rojo_by_floor() -> None:
    """HU-19: 2 indicios fuertes activan el piso → siempre rojo."""
    config = load_fusion_config()
    semaforo = classify(30.0, config, strong_count=2)
    assert semaforo is Semaforo.ROJO


def test_score_thresholds_without_strong_signals() -> None:
    """HU-19: sin indicios fuertes solo mandan los umbrales de puntaje."""
    config = load_fusion_config()
    assert classify(19.99, config, strong_count=0) is Semaforo.VERDE
    assert classify(20.0, config, strong_count=0) is Semaforo.AMARILLO
    assert classify(39.99, config, strong_count=0) is Semaforo.AMARILLO
    assert classify(40.0, config, strong_count=0) is Semaforo.ROJO


# ── Revisión QA PR #51: una sola inconsistencia financiera jamás rojo ───────

# Cada caso activa exactamente UNA inconsistencia financiera, sin indicios fuertes.
SINGLE_INCONSISTENCY_CASES: dict[str, dict[str, object]] = {
    "ingreso_atipico_maximo": {"ingresos_declarados": 100_000_000},
    "ingreso_atipico_buen_ano": {"ingresos_declarados": 30_000_000},
    "negocio_nuevo": {"antiguedad_negocio_meses": 0},
    "monto_alto_relativo": {
        "producto_credito": "vivienda",
        "monto_solicitado": 30_000_000,
        "ingresos_declarados": 1_500_000,
        "plazo_meses": 36,
    },
    "monto_fuera_rango": {
        "producto_credito": "consumo",
        "monto_solicitado": 9_000_000,
        "ingresos_declarados": 3_000_000,
        "plazo_meses": 36,
    },
}


@pytest.mark.parametrize("with_weak", [False, True], ids=["sin_debiles", "13_debiles"])
@pytest.mark.parametrize(
    "tipo_negocio", ["parcela_finca", "plaza_mercado_feria", "servicios_domicilio", "local_fijo"]
)
@pytest.mark.parametrize("zona", ["rural", "urbana"])
@pytest.mark.parametrize("case", list(SINGLE_INCONSISTENCY_CASES))
def test_single_financial_inconsistency_never_rojo(
    engine: HybridEngine, case: str, zona: str, tipo_negocio: str, with_weak: bool
) -> None:
    """Propiedad: 1 inconsistencia financiera y 0 indicios fuertes ⇒ nunca rojo.

    Protege al productor rural legítimo con un buen año de cosecha (ingreso
    alto para la actividad), aunque además tenga las 13 señales débiles.
    """
    overrides: dict[str, object] = {"tipo_zona": zona, "tipo_negocio": tipo_negocio}
    overrides.update(SINGLE_INCONSISTENCY_CASES[case])
    if with_weak:
        overrides.update({name: True for name in WEAK_SIGNALS})
    result = engine.evaluate(_base_request(**overrides), explain=False)
    assert result.profile is not None
    assert len(result.profile.inconsistencias) == 1, result.profile.inconsistencias
    assert result.strong_count == 0
    assert result.semaforo_fraude is not Semaforo.ROJO, (case, result.risk_score)
    assert result.semaforo is not Semaforo.ROJO


def test_ceiling_is_reported_when_it_lowers_the_semaforo(engine: HybridEngine) -> None:
    """Si el techo baja el semáforo, queda registrado para el analista."""
    result = engine.evaluate(
        _base_request(ingresos_declarados=100_000_000, tipo_zona="urbana"), explain=False
    )
    assert result.semaforo_by_score is Semaforo.ROJO
    assert result.semaforo_fraude is Semaforo.AMARILLO
    assert result.ceiling_applied is True
    assert any("Techo de evidencia" in note for note in result.notes)


def test_ceiling_config_loaded_from_yaml() -> None:
    """El techo vive en fusion.yaml: ≤ 1 inconsistencia sin indicios fuertes → amarillo."""
    config = load_fusion_config()
    assert config.financial_evidence_ceiling == (1, Semaforo.AMARILLO)


def test_ceiling_only_applies_without_strong_signals_and_single_inconsistency() -> None:
    """Dos inconsistencias que se confirman, o un indicio fuerte, sí permiten rojo."""
    config = load_fusion_config()
    assert classify(60.0, config, strong_count=0, financial_count=1) is Semaforo.AMARILLO
    assert classify(60.0, config, strong_count=0, financial_count=0) is Semaforo.AMARILLO
    assert classify(60.0, config, strong_count=0, financial_count=2) is Semaforo.ROJO
    assert classify(60.0, config, strong_count=1, financial_count=1) is Semaforo.ROJO
    # Sin información de inconsistencias (None) solo mandan umbrales y pisos.
    assert classify(60.0, config, strong_count=0) is Semaforo.ROJO
    # El techo nunca sube el semáforo.
    assert classify(10.0, config, strong_count=0, financial_count=1) is Semaforo.VERDE


# ── Degradación (HU-18) ──────────────────────────────────────────────────────


def test_degrades_when_ml_missing() -> None:
    """Sin modelo ML: fusión renormalizada y engine_status lo reporta."""
    broken = HybridEngine()
    # Un error previo con el mismo archivo impide reintentar la carga
    from app.engines.hybrid import ML_MODEL_PATH

    broken._ml_error = "modelo no disponible en test"  # noqa: SLF001 — forzar fallo
    broken._ml_failed_mtime = ML_MODEL_PATH.stat().st_mtime  # noqa: SLF001
    broken._ml_model = None  # noqa: SLF001

    result = broken.evaluate(_base_request(cedula_alterada=True))
    assert result.engines_ok["rules"] is True
    assert result.engines_ok["bayesian"] is True
    assert result.engines_ok["ml"] is False
    assert "ml" in result.missing_engines
    assert any("renormalizada" in n for n in result.notes)
    # Con 1 indicio fuerte el piso lo mantiene en amarillo aunque falte el ML
    assert result.semaforo is Semaforo.AMARILLO


def test_degrades_when_rules_missing() -> None:
    """Sin motor de reglas: la bayesiana + ML sostienen la respuesta."""
    broken = HybridEngine()

    # monkeypatch evaluate_rules para fallar
    import app.engines.hybrid as hybrid_mod

    original = hybrid_mod.evaluate_rules

    def _boom(request: EvaluationRequest) -> object:
        raise RuntimeError("reglas caídas (test)")

    hybrid_mod.evaluate_rules = _boom  # type: ignore[assignment]
    try:
        result = broken.evaluate(_base_request(cedula_alterada=True))
    finally:
        hybrid_mod.evaluate_rules = original  # type: ignore[assignment]

    assert result.engines_ok["rules"] is False
    assert result.engines_ok["bayesian"] is True
    assert "rules" in result.missing_engines
    assert result.semaforo is not Semaforo.VERDE  # piso por indicio fuerte


def test_explanatory_factors_min_three(engine: HybridEngine) -> None:
    """HU-20: siempre ≥3 factores explicativos en lenguaje claro."""
    request = _base_request(vive_lejos=True, celular_prepago=True)
    result = engine.evaluate(request)
    factors = build_explanatory_factors(request, result)
    assert len(factors) >= 3
    assert any("Supervisión humana" in f for f in factors)  # supervisión humana presente
    assert not any("HU-" in f for f in factors)  # sin referencias internas


def test_shap_failure_keeps_ml_probability(caplog: pytest.LogCaptureFixture) -> None:
    """Si SHAP falla, el motor ML sigue aportando su probabilidad (y se registra)."""
    engine = HybridEngine()
    model = engine.ml_model
    assert model is not None

    def broken_explain(*_args: object, **_kwargs: object) -> list:
        raise RuntimeError("SHAP no disponible")

    model.explain = broken_explain  # type: ignore[method-assign]
    with caplog.at_level("ERROR"):
        result = engine.evaluate(_base_request())
    assert result.engines_ok["ml"] is True
    assert result.ml_probability is not None
    assert "SHAP falló" in caplog.text


def test_ml_prediction_failure_is_logged_and_degrades(caplog: pytest.LogCaptureFixture) -> None:
    """Si la predicción falla, se fusiona sin ML y el error queda en el log."""
    engine = HybridEngine()
    model = engine.ml_model
    assert model is not None

    def broken_predict(*_args: object, **_kwargs: object) -> list:
        raise ValueError("columnas faltantes")

    model.predict_proba = broken_predict  # type: ignore[method-assign]
    with caplog.at_level("ERROR"):
        result = engine.evaluate(_base_request())
    assert result.engines_ok["ml"] is False
    assert "falló al predecir" in caplog.text


def test_ml_load_is_retried_when_the_file_changes(
    tmp_path: object, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    """Un modelo que no carga se reintenta cuando el archivo se reemplaza."""
    from pathlib import Path

    import app.engines.hybrid as hybrid_module

    path = Path(str(tmp_path)) / "modelo.joblib"
    path.write_text("no es un modelo")
    monkeypatch.setattr(hybrid_module, "ML_MODEL_PATH", path)
    engine = HybridEngine()
    with caplog.at_level("ERROR"):
        assert engine.ml_model is None
    assert "No se pudo cargar el modelo ML" in caplog.text
    first_error = engine._ml_error
    assert first_error is not None

    # Mismo archivo: no se reintenta.
    assert engine.ml_model is None

    # Archivo reemplazado por el modelo real: se carga sin reiniciar.
    import os
    import shutil

    shutil.copy(hybrid_module.MODELS_DIR / "main_gradient_boosting.joblib", path)
    os.utime(path, (path.stat().st_atime, path.stat().st_mtime + 10))
    assert engine.ml_model is not None


def test_missing_model_file_is_reported(tmp_path: object, monkeypatch: pytest.MonkeyPatch) -> None:
    """Sin archivo de modelo, el motor queda ausente con un mensaje claro."""
    from pathlib import Path

    import app.engines.hybrid as hybrid_module

    monkeypatch.setattr(hybrid_module, "ML_MODEL_PATH", Path(str(tmp_path)) / "no-existe.joblib")
    engine = HybridEngine()
    assert engine.ml_model is None
    assert engine._ml_error is not None and "no encontrado" in engine._ml_error
