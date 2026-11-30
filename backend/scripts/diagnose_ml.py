"""Diagnóstico del modelo ML (XGBoost calibrado + SHAP).

Comprueba, paso a paso y mostrando el error completo, por qué el motor ML
podría aparecer como «no disponible» en el analizador:

1. Versiones de Python y de las librerías.
2. Existencia y carga de models/main_gradient_boosting.joblib.
3. Predicción con los tres casos de referencia.
4. Explicación SHAP de cada caso.

Uso (desde backend/):
    uv run python scripts/diagnose_ml.py
"""

from __future__ import annotations

import platform
import sys
import traceback
from importlib import metadata
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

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


def _step(title: str) -> None:
    print(f"\n=== {title} ===")


def _cases() -> dict[str, dict[str, object]]:
    base: dict[str, object] = {
        "id_solicitud": "DIAG-1",
        "oficina": "Oficina",
        "genero": "femenino",
        "pertenencia_etnica": "campesino",
        "edad_solicitante": 42,
        "plazo_meses": 24,
        **{k: False for k in WEAK},
    }
    return {
        "Rural legítimo": {
            **base,
            "tipo_zona": "rural",
            "producto_credito": "agropecuario",
            "tipo_negocio": "parcela_finca",
            "monto_solicitado": 8_500_000,
            "ingresos_declarados": 2_800_000,
            "es_estacional": True,
            "antiguedad_negocio_meses": 96,
            "celular_prepago": True,
            "sin_cuenta_bancaria": True,
        },
        "Urbano fraude": {
            **base,
            "tipo_zona": "urbana",
            "producto_credito": "microempresa",
            "tipo_negocio": "local_fijo",
            "monto_solicitado": 18_000_000,
            "ingresos_declarados": 14_000_000,
            "es_estacional": False,
            "antiguedad_negocio_meses": 3,
            "cedula_alterada": True,
            "factura_falsa": True,
        },
        "Ambiguo": {
            **base,
            "tipo_zona": "rural",
            "producto_credito": "agropecuario",
            "tipo_negocio": "plaza_mercado_feria",
            "monto_solicitado": 22_000_000,
            "ingresos_declarados": 3_200_000,
            "es_estacional": True,
            "antiguedad_negocio_meses": 48,
            "ingresos_inconsistentes": True,
        },
    }


def main() -> int:
    """Ejecuta el diagnóstico; devuelve 0 si todo funciona."""
    ok = True
    _step("1. Entorno")
    print(f"Python {platform.python_version()} · {platform.system()} {platform.machine()}")
    for pkg in ("numpy", "pandas", "scikit-learn", "xgboost", "shap", "joblib", "numba"):
        try:
            print(f"  {pkg:13s} {metadata.version(pkg)}")
        except metadata.PackageNotFoundError:
            print(f"  {pkg:13s} NO INSTALADO")

    _step("2. Carga del modelo")
    from app.engines.hybrid import ML_MODEL_PATH, request_to_dataframe
    from app.engines.ml_model import GradientBoostingModel
    from app.schemas.evaluation import EvaluationRequest

    print(f"Ruta: {ML_MODEL_PATH}")
    if not ML_MODEL_PATH.exists():
        print("NO EXISTE. Ejecuta: uv run python scripts/bootstrap.py")
        return 1
    try:
        model = GradientBoostingModel.load(ML_MODEL_PATH)
        print("Carga correcta.")
    except Exception:  # noqa: BLE001
        traceback.print_exc()
        print("\nNo se pudo cargar. Prueba a reentrenar: uv run python scripts/bootstrap.py")
        return 1

    for name, data in _cases().items():
        _step(f"3. {name}")
        df = request_to_dataframe(EvaluationRequest(**data))
        try:
            print(f"Probabilidad ML: {float(model.predict_proba(df)[0]):.4f}")
        except Exception:  # noqa: BLE001
            ok = False
            print("FALLÓ LA PREDICCIÓN:")
            traceback.print_exc()
            continue
        try:
            factors = model.explain(df, top_k=3)
            print("SHAP: " + "; ".join(f["title"] for f in factors))
        except Exception:  # noqa: BLE001
            ok = False
            print("FALLÓ SHAP (el analizador ahora usa la probabilidad sin esta explicación):")
            traceback.print_exc()

    _step("Resultado")
    print("Todo funciona." if ok else "Hay errores: copia esta salida completa.")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
