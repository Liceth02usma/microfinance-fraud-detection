"""Estima las tablas de probabilidad de la red bayesiana (HU-12, HU-13).

Lee `data/train.csv`, calcula cada probabilidad condicional por conteo con
suavizado de Laplace (α = 1) y escribe `knowledge/red_bayesiana_cpds.json`.
El archivo queda versionado en la base de conocimiento: es un artefacto
auditable (se puede revisar cada número) y la red no depende de tener el
dataset en disco para funcionar.

Uso (desde backend/):
    uv run python scripts/estimate_bayes_cpds.py
"""

from __future__ import annotations

import json
import sys
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pandas as pd

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))
REPO_DIR = BACKEND_DIR.parent

from app.data.schema import STRONG_INDICATORS, WEAK_SIGNALS  # noqa: E402
from app.engines.financial import add_financial_features  # noqa: E402

OUTPUT = REPO_DIR / "knowledge" / "red_bayesiana_cpds.json"
ZONAS = ["rural", "urbana"]
TIPOS = ["local_fijo", "parcela_finca", "plaza_mercado_feria", "servicios_domicilio"]
SIGNALS_WITH_TIPO = ["sin_local_fijo", "negocio_pequeno_monto"]
FINANCIAL_NODES = ["ingreso_atipico", "negocio_nuevo", "monto_alto_relativo"]
ALPHA = 1.0


def _rate(series: pd.Series) -> float:
    """P(valor = 1) con suavizado de Laplace."""
    return round(float((series.sum() + ALPHA) / (len(series) + 2 * ALPHA)), 4)


def estimate(df: pd.DataFrame) -> dict[str, Any]:
    """Calcula todas las tablas de la red."""
    df = add_financial_features(df)
    f = df["es_fraude_real"]
    out: dict[str, Any] = {
        "zona_prior": {z: round(float((df["tipo_zona"] == z).mean()), 4) for z in ZONAS},
        "fraude_por_zona": {z: _rate(f[df["tipo_zona"] == z]) for z in ZONAS},
        "tipo_negocio_por_zona": {
            z: {
                t: round(
                    float(((df["tipo_zona"] == z) & (df["tipo_negocio"] == t)).sum() + ALPHA)
                    / float((df["tipo_zona"] == z).sum() + len(TIPOS) * ALPHA),
                    4,
                )
                for t in TIPOS
            }
            for z in ZONAS
        },
        "estacional_por_zona": {
            z: _rate(df.loc[df["tipo_zona"] == z, "es_estacional"]) for z in ZONAS
        },
        # P(señal | fraude, zona): claves "fraude|zona"
        "debiles": {
            w: {
                f"{k}|{z}": _rate(df.loc[(f == k) & (df["tipo_zona"] == z), w])
                for k in (0, 1)
                for z in ZONAS
            }
            for w in WEAK_SIGNALS
            if w not in SIGNALS_WITH_TIPO
        },
        # P(señal | fraude, zona, tipo): claves "fraude|zona|tipo"
        "debiles_con_tipo": {
            w: {
                f"{k}|{z}|{t}": _rate(
                    df.loc[(f == k) & (df["tipo_zona"] == z) & (df["tipo_negocio"] == t), w]
                )
                for k in (0, 1)
                for z in ZONAS
                for t in TIPOS
            }
            for w in SIGNALS_WITH_TIPO
        },
        # P(indicio | fraude): [no fraude, fraude]
        "fuertes": {
            s: [_rate(df.loc[f == 0, s]), _rate(df.loc[f == 1, s])] for s in STRONG_INDICATORS
        },
        # P(inconsistencia financiera | fraude): [no fraude, fraude]
        "financieras": {
            s: [_rate(df.loc[f == 0, s]), _rate(df.loc[f == 1, s])] for s in FINANCIAL_NODES
        },
    }
    return out


def main() -> None:
    """Estima y escribe el archivo de la base de conocimiento."""
    train = pd.read_csv(REPO_DIR / "data" / "train.csv")
    tables = estimate(train)
    payload = {
        "descripcion": (
            "Tablas de probabilidad condicional de la red bayesiana, estimadas por conteo "
            "con suavizado de Laplace (alfa = 1) sobre data/train.csv. Regenerar con "
            "backend/scripts/estimate_bayes_cpds.py."
        ),
        "estimado_en": datetime.now(UTC).isoformat(timespec="seconds"),
        "n_registros": int(len(train)),
        **tables,
    }
    OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"CPDs escritas en {OUTPUT} ({len(train)} registros).")


if __name__ == "__main__":
    main()
