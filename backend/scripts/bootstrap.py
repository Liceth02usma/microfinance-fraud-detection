"""Prepara datos y modelos desde cero (entorno nuevo, CI o tras cambiar supuestos).

`data/` y `models/` no se versionan: este script los reconstruye de forma
determinista (semilla 42) en el orden correcto:

1. Genera, valida y particiona el dataset sintético (HU-06, HU-07, HU-08).
2. Estima las tablas de la red bayesiana → knowledge/red_bayesiana_cpds.json.
3. Entrena la regresión logística base (HU-14) y el XGBoost calibrado (HU-15).
4. Con `--metrics`, recalcula las métricas del artículo y la auditoría.

Uso (desde backend/):
    uv run python scripts/bootstrap.py            # datos + red + modelos
    uv run python scripts/bootstrap.py --metrics  # además, métricas y reporte
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))
SCRIPTS_DIR = BACKEND_DIR / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))
REPO_DIR = BACKEND_DIR.parent


def main() -> None:
    """Ejecuta los pasos en orden; cada uno imprime su resultado."""
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--metrics", action="store_true", help="Recalcular métricas y reporte")
    args = parser.parse_args()

    from app.data.generate_dataset import generate_validate_and_split_datasets
    from app.engines.train_baseline import train_and_evaluate_baseline
    from app.engines.train_main_model import train_and_evaluate_main_model

    data_dir = REPO_DIR / "data"
    models_dir = REPO_DIR / "models"
    models_dir.mkdir(exist_ok=True)

    print("[1/4] Generando dataset sintético…")
    generate_validate_and_split_datasets(output_dir=data_dir)

    print("[2/4] Estimando tablas de la red bayesiana…")
    import estimate_bayes_cpds

    estimate_bayes_cpds.main()

    print("[3/4] Entrenando modelos…")
    train_and_evaluate_baseline(data_dir=data_dir, models_dir=models_dir)
    train_and_evaluate_main_model(data_dir=data_dir, models_dir=models_dir)

    if args.metrics:
        print("[4/4] Recalculando métricas y auditoría…")
        import export_metrics

        export_metrics.main()
    else:
        print("[4/4] Métricas omitidas (usar --metrics para recalcularlas).")
    print("Listo.")


if __name__ == "__main__":
    main()
