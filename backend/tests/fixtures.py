"""Fixtures de ejemplo para integración del contrato HU-17.

⚠️ Estos son ejemplos deterministas para validar el contrato, NO salidas
de motores reales (rules/bayesian/ml). La inferencia real es HU-18.
"""

from __future__ import annotations

from app.schemas.evaluation import (
    CapacidadPago,
    EngineState,
    EngineStatus,
    EvaluationResponse,
    NivelCapacidad,
    RuleActivation,
    Semaforo,
)

# Capacidad de pago de ejemplo (adecuada) para los tres casos de contrato.
_CAPACIDAD_ADECUADA = CapacidadPago(
    nivel=NivelCapacidad.ADECUADA,
    cuota_estimada=450_000.0,
    carga_financiera=0.25,
    tasa_mensual=0.014,
    edad_fin_credito=43.0,
    edad_excede=False,
    mensaje="La cuota estimada es el 25 % del ingreso: capacidad adecuada.",
)

# Ejemplo 1: rural legítimo con varias señales débiles -> verde/amarillo (nunca rojo)
EXAMPLE_RURAL_LEGIT = EvaluationResponse(
    risk_score=12.0,
    semaforo=Semaforo.VERDE,
    semaforo_fraude=Semaforo.VERDE,
    capacidad_pago=_CAPACIDAD_ADECUADA,
    activated_rules=[],
    bayesian_probability=0.08,
    ml_probability=0.05,
    rules_subscore=0.0,
    explanatory_factors=[
        "Caso rural con 8 señales débiles: frecuente en productores sin acceso "
        "al sistema financiero formal; no implica fraude (HU-18).",
        "Sin indicadores fuertes de fraude detectados.",
        "El sistema recomienda; la decisión final es del analista (HU-09).",
    ],
    model_version="0.1.0-baseline",
    engine_status=EngineStatus(rules=EngineState.OK, bayesian=EngineState.OK, ml=EngineState.OK),
)

# Ejemplo 2: urbano fraudulento con indicadores fuertes -> rojo
EXAMPLE_URBAN_FRAUD = EvaluationResponse(
    risk_score=95.0,
    semaforo=Semaforo.ROJO,
    semaforo_fraude=Semaforo.ROJO,
    capacidad_pago=_CAPACIDAD_ADECUADA,
    activated_rules=[
        RuleActivation(
            id_regla="R-STRONG-CEDULA",
            peso=0.95,
            justificacion="Cédula con alteraciones detectadas",
        ),
        RuleActivation(
            id_regla="R-STRONG-FACTURA",
            peso=0.92,
            justificacion="Factura presenta indicios de falsedad",
        ),
    ],
    bayesian_probability=0.92,
    ml_probability=0.89,
    rules_subscore=0.95,
    explanatory_factors=[
        "Se detectaron 6 indicador(es) fuerte(s) de fraude (HU-02).",
        "Cédula alterada y factura falsa son evidencia directa de fraude.",
        "El sistema recomienda rechazo; el comité humano confirma (HU-09).",
    ],
    model_version="0.1.0-baseline",
    engine_status=EngineStatus(rules=EngineState.OK, bayesian=EngineState.OK, ml=EngineState.OK),
)

# Ejemplo 3: caso ambiguo -> amarillo
EXAMPLE_AMBIGUOUS = EvaluationResponse(
    risk_score=45.0,
    semaforo=Semaforo.AMARILLO,
    semaforo_fraude=Semaforo.AMARILLO,
    capacidad_pago=_CAPACIDAD_ADECUADA,
    activated_rules=[
        RuleActivation(
            id_regla="R-STRONG-INGRESOS",
            peso=0.90,
            justificacion="Ingresos declarados inconsistentes con el monto solicitado",
        ),
    ],
    bayesian_probability=0.45,
    ml_probability=0.38,
    rules_subscore=0.9,
    explanatory_factors=[
        "Un indicador fuerte presente: ingresos inconsistentes.",
        "Se recomienda revisión manual por analista.",
        "El sistema recomienda; la decisión final es del analista (HU-09).",
    ],
    model_version="0.1.0-baseline",
    engine_status=EngineStatus(rules=EngineState.OK, bayesian=EngineState.OK, ml=EngineState.OK),
)
