"""Análisis financiero de la solicitud: capacidad de pago e inconsistencias.

Dos usos distintos, deliberadamente separados:

1. **Capacidad de pago** (no es fraude): ¿puede el solicitante pagar la cuota
   con el ingreso que declara? Se calcula con amortización francesa:

       cuota = M · i / (1 − (1 + i)^(−n))

   donde M es el monto, i la tasa mensual del producto y n el plazo en meses.
   La carga financiera es cuota / ingreso. Un solicitante legítimo puede no
   tener capacidad: eso lleva a revisar monto o plazo, nunca a una alerta de
   fraude.

2. **Inconsistencias financieras** (evidencia de posible fraude): un ingreso
   atípico para la actividad declarada, un negocio recién creado que pide un
   monto alto o un monto fuera del rango del producto. Entran a los tres
   motores (reglas, red bayesiana y ML) como evidencia, no como veredicto.

Los umbrales viven en `app/core/financial.yaml` (supuestos auditables).
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import yaml

FINANCIAL_CONFIG_PATH = Path(__file__).resolve().parents[1] / "core" / "financial.yaml"

# Plazos que ofrece la cooperativa (validación del DTO: 6 a 36 meses).
PLAZOS_ESTANDAR = (6, 12, 18, 24, 36)

# Variables derivadas que se agregan a la fila del ML (mismo orden siempre).
# La cuota y la carga financiera NO entran al modelo de fraude: miden capacidad
# de pago, y un solicitante sobreendeudado no es por eso sospechoso de fraude.
DERIVED_NUMERIC = ["monto_meses_ingreso"]
DERIVED_BINARY = ["ingreso_atipico", "negocio_nuevo", "monto_alto_relativo", "monto_fuera_rango"]

CAPACIDAD_ADECUADA = "adecuada"
CAPACIDAD_AJUSTADA = "ajustada"
CAPACIDAD_INSUFICIENTE = "insuficiente"


@dataclass(frozen=True)
class FinancialConfig:
    """Parámetros de `financial.yaml`."""

    version: str
    tasa_mensual: dict[str, float]
    carga_adecuada_max: float
    carga_ajustada_max: float
    carga_objetivo: float
    edad_maxima_fin_credito: int
    ingreso_atipico_por_negocio: dict[str, float]
    negocio_nuevo_meses: int
    monto_meses_ingreso_max: float
    monto_por_producto: dict[str, tuple[float, float]]


@lru_cache(maxsize=1)
def load_financial_config(path: str | None = None) -> FinancialConfig:
    """Carga y valida `financial.yaml` (se cachea por proceso)."""
    data = yaml.safe_load(Path(path or FINANCIAL_CONFIG_PATH).read_text(encoding="utf-8"))
    cap = data["capacidad"]
    inc = data["inconsistencias"]
    return FinancialConfig(
        version=str(data.get("version", "0.0.0")),
        tasa_mensual={k: float(v) for k, v in data["tasa_mensual"].items()},
        carga_adecuada_max=float(cap["carga_adecuada_max"]),
        carga_ajustada_max=float(cap["carga_ajustada_max"]),
        carga_objetivo=float(cap["carga_objetivo"]),
        edad_maxima_fin_credito=int(cap["edad_maxima_fin_credito"]),
        ingreso_atipico_por_negocio={
            k: float(v) for k, v in inc["ingreso_atipico_por_negocio"].items()
        },
        negocio_nuevo_meses=int(inc["negocio_nuevo_meses"]),
        monto_meses_ingreso_max=float(inc["monto_meses_ingreso_max"]),
        monto_por_producto={
            k: (float(v[0]), float(v[1])) for k, v in inc["monto_por_producto"].items()
        },
    )


def cuota_mensual(monto: float, tasa: float, plazo: int) -> float:
    """Cuota fija (amortización francesa). Con tasa 0 es monto / plazo."""
    if plazo <= 0:
        raise ValueError("El plazo debe ser positivo.")
    if tasa <= 0:
        return monto / plazo
    return monto * tasa / (1 - (1 + tasa) ** (-plazo))


def monto_para_cuota(cuota: float, tasa: float, plazo: int) -> float:
    """Monto que se puede financiar con una cuota dada (valor presente)."""
    if tasa <= 0:
        return cuota * plazo
    return cuota * (1 - (1 + tasa) ** (-plazo)) / tasa


@dataclass(frozen=True)
class FinancialProfile:
    """Variables financieras derivadas de una solicitud."""

    tasa_mensual: float
    cuota_estimada: float
    carga_financiera: float
    monto_meses_ingreso: float
    edad_fin_credito: float
    ingreso_atipico: bool
    negocio_nuevo: bool
    monto_alto_relativo: bool
    monto_fuera_rango: bool

    @property
    def inconsistencias(self) -> list[str]:
        """Nombres de las inconsistencias financieras presentes."""
        return [name for name in DERIVED_BINARY if getattr(self, name)]


def compute_profile(
    monto: float,
    plazo: int,
    ingreso: float,
    producto: str,
    tipo_negocio: str,
    antiguedad_meses: int,
    edad: int,
    config: FinancialConfig | None = None,
) -> FinancialProfile:
    """Calcula el perfil financiero de una solicitud."""
    cfg = config or load_financial_config()
    tasa = cfg.tasa_mensual[producto]
    cuota = cuota_mensual(monto, tasa, plazo)
    ingreso_seguro = max(float(ingreso), 1.0)
    lo, hi = cfg.monto_por_producto[producto]
    meses_ingreso = monto / ingreso_seguro
    return FinancialProfile(
        tasa_mensual=tasa,
        cuota_estimada=cuota,
        carga_financiera=cuota / ingreso_seguro,
        monto_meses_ingreso=meses_ingreso,
        edad_fin_credito=edad + plazo / 12,
        ingreso_atipico=ingreso > cfg.ingreso_atipico_por_negocio[tipo_negocio],
        negocio_nuevo=antiguedad_meses < cfg.negocio_nuevo_meses,
        monto_alto_relativo=meses_ingreso > cfg.monto_meses_ingreso_max,
        monto_fuera_rango=not (lo <= monto <= hi),
    )


def add_financial_features(df: pd.DataFrame, config: FinancialConfig | None = None) -> pd.DataFrame:
    """Agrega las variables derivadas a un DataFrame (entrenamiento e inferencia).

    Vectorizado y con la misma fórmula que `compute_profile`, para que el
    modelo vea en producción exactamente lo que vio al entrenar.
    """
    cfg = config or load_financial_config()
    out = df.copy()
    tasa = out["producto_credito"].map(cfg.tasa_mensual).astype(float)
    monto = out["monto_solicitado"].astype(float)
    plazo = out["plazo_meses"].astype(float)
    ingreso = out["ingresos_declarados"].astype(float).clip(lower=1.0)
    cuota = monto * tasa / (1 - (1 + tasa) ** (-plazo))
    out["cuota_estimada"] = cuota
    out["carga_financiera"] = cuota / ingreso
    out["monto_meses_ingreso"] = monto / ingreso
    umbral = out["tipo_negocio"].map(cfg.ingreso_atipico_por_negocio).astype(float)
    out["ingreso_atipico"] = (ingreso > umbral).astype(int)
    out["negocio_nuevo"] = (
        out["antiguedad_negocio_meses"].astype(float) < cfg.negocio_nuevo_meses
    ).astype(int)
    out["monto_alto_relativo"] = (out["monto_meses_ingreso"] > cfg.monto_meses_ingreso_max).astype(
        int
    )
    lo = out["producto_credito"].map(lambda p: cfg.monto_por_producto[p][0]).astype(float)
    hi = out["producto_credito"].map(lambda p: cfg.monto_por_producto[p][1]).astype(float)
    out["monto_fuera_rango"] = ((monto < lo) | (monto > hi)).astype(int)
    return out


@dataclass(frozen=True)
class CapacityAssessment:
    """Resultado de la evaluación de capacidad de pago."""

    nivel: str
    cuota_estimada: float
    carga_financiera: float
    tasa_mensual: float
    monto_maximo_sugerido: float | None
    plazo_sugerido: int | None
    edad_fin_credito: float
    edad_excede: bool
    mensaje: str


def _money(value: float) -> str:
    return "$ " + f"{value:,.0f}".replace(",", ".")


def assess_capacity(
    monto: float,
    plazo: int,
    ingreso: float,
    producto: str,
    edad: int,
    config: FinancialConfig | None = None,
) -> CapacityAssessment:
    """Clasifica la capacidad de pago y propone un ajuste viable si no alcanza."""
    cfg = config or load_financial_config()
    tasa = cfg.tasa_mensual[producto]
    cuota = cuota_mensual(monto, tasa, plazo)
    ingreso_seguro = max(float(ingreso), 1.0)
    carga = cuota / ingreso_seguro
    edad_fin = edad + plazo / 12
    edad_excede = edad_fin > cfg.edad_maxima_fin_credito

    if carga <= cfg.carga_adecuada_max:
        nivel = CAPACIDAD_ADECUADA
    elif carga <= cfg.carga_ajustada_max:
        nivel = CAPACIDAD_AJUSTADA
    else:
        nivel = CAPACIDAD_INSUFICIENTE

    monto_max: float | None = None
    plazo_sug: int | None = None
    cuota_obj = cfg.carga_objetivo * ingreso_seguro
    if nivel == CAPACIDAD_INSUFICIENTE:
        # Monto que cabe en la carga objetivo con el mismo plazo (redondeado
        # a $100.000 hacia abajo) y plazo estándar más corto que lo permite.
        monto_max = float(np.floor(monto_para_cuota(cuota_obj, tasa, plazo) / 100_000) * 100_000)
        for n in PLAZOS_ESTANDAR:
            if n >= plazo and cuota_mensual(monto, tasa, n) <= cuota_obj:
                plazo_sug = n
                break

    pct = f"{carga * 100:.0f} %"
    if nivel == CAPACIDAD_ADECUADA:
        mensaje = (
            f"La cuota estimada ({_money(cuota)}) es el {pct} del ingreso: capacidad adecuada."
        )
    elif nivel == CAPACIDAD_AJUSTADA:
        mensaje = (
            f"La cuota estimada ({_money(cuota)}) es el {pct} del ingreso: capacidad ajustada, "
            "conviene verificar gastos y otras deudas."
        )
    else:
        partes = [
            f"La cuota estimada ({_money(cuota)}) es el {pct} del ingreso: "
            "no alcanza a cubrirla con holgura."
        ]
        if plazo_sug:
            partes.append(f"Con un plazo de {plazo_sug} meses la cuota sería viable.")
        if monto_max and monto_max >= 1_000_000:
            partes.append(f"Con el plazo actual, el monto viable es de hasta {_money(monto_max)}.")
        mensaje = " ".join(partes)
    if edad_excede:
        mensaje += (
            f" El titular terminaría de pagar a los {edad_fin:.0f} años, por encima del "
            f"máximo de {cfg.edad_maxima_fin_credito}."
        )

    return CapacityAssessment(
        nivel=nivel,
        cuota_estimada=round(cuota, 2),
        carga_financiera=round(carga, 4),
        tasa_mensual=tasa,
        monto_maximo_sugerido=monto_max,
        plazo_sugerido=plazo_sug,
        edad_fin_credito=round(edad_fin, 1),
        edad_excede=edad_excede,
        mensaje=mensaje,
    )


def profile_from_request(request: Any) -> FinancialProfile:
    """Perfil financiero a partir de un `EvaluationRequest`."""
    return compute_profile(
        monto=request.monto_solicitado,
        plazo=request.plazo_meses,
        ingreso=request.ingresos_declarados,
        producto=request.producto_credito.value,
        tipo_negocio=request.tipo_negocio.value,
        antiguedad_meses=request.antiguedad_negocio_meses,
        edad=request.edad_solicitante,
    )


def capacity_from_request(request: Any) -> CapacityAssessment:
    """Capacidad de pago a partir de un `EvaluationRequest`."""
    return assess_capacity(
        monto=request.monto_solicitado,
        plazo=request.plazo_meses,
        ingreso=request.ingresos_declarados,
        producto=request.producto_credito.value,
        edad=request.edad_solicitante,
    )
