"""Red bayesiana para detección de fraude en microfinanzas (HU-12, HU-13).

Estructura del grafo (acíclico, validado por pgmpy):

    zona ─▶ fraude ─▶ {6 indicios fuertes}
      │        ├──▶ {3 inconsistencias financieras}
      │        └──▶ {13 señales débiles} ◀── zona
      ├─▶ tipo_negocio ─▶ sin_local_fijo, negocio_pequeno_monto
      └─▶ es_estacional

Supuestos éticos y probabilísticos (artefactos auditables, ver AGENTS.md):

1. **La zona no es predictora directa de fraude con sesgo**: el generador fija
   una tasa de fraude similar en ambas zonas (HU-07); P(fraude | zona) se
   estima del dataset y queda en `knowledge/red_bayesiana_cpds.json`.
2. **Las señales débiles no implican fraude en lo rural**: P(señal | fraude,
   zona) es casi igual con y sin fraude en zona rural, así que la razón de
   verosimilitud ≈ 1 y la señal casi no mueve la probabilidad.
3. **Indicios fuertes e inconsistencias financieras son informativos**:
   ingreso atípico para la actividad, negocio con menos de 6 meses y monto
   mayor a 18 meses de ingreso se calculan en `app/engines/financial.py` a
   partir de los datos de la solicitud; el analista no los marca a mano.
4. **La capacidad de pago no es evidencia de fraude**: la carga financiera
   (cuota / ingreso) no entra a la red; se evalúa como dimensión aparte.
5. **Procedencia de cada valor**: todas las CPDs se estiman por conteo con
   suavizado de Laplace (`backend/scripts/estimate_bayes_cpds.py`) y además
   se recortan a [0.001, 0.999] para que la inferencia sea estable (HU-13).
"""

from __future__ import annotations

import itertools
import json
import math
from pathlib import Path
from typing import Any

from pgmpy.factors.discrete import TabularCPD
from pgmpy.inference import VariableElimination
from pgmpy.models import DiscreteBayesianNetwork

from app.engines.financial import profile_from_request
from app.schemas.evaluation import EvaluationRequest

# ── Estados ──────────────────────────────────────────────────────────────────
BIN = ["no", "si"]  # 0 = no, 1 = si
ZONAS = ["rural", "urbana"]
TIPOS_NEGOCIO = ["local_fijo", "parcela_finca", "plaza_mercado_feria", "servicios_domicilio"]

WEAK_SIGNALS: list[str] = [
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

STRONG_INDICATORS: list[str] = [
    "cedula_alterada",
    "ingresos_inconsistentes",
    "factura_falsa",
    "referencias_falsas",
    "historial_adverso",
    "negocio_inconsistente",
]

# ── CPDs estimadas del dataset (knowledge/red_bayesiana_cpds.json) ──────────
# Procedencia: conteo con suavizado de Laplace sobre data/train.csv
# (backend/scripts/estimate_bayes_cpds.py). Se versionan en la base de
# conocimiento para que cada número sea auditable y la red funcione sin datos.
CPDS_PATH = Path(__file__).resolve().parents[3] / "knowledge" / "red_bayesiana_cpds.json"

# Inconsistencias financieras observables (app/engines/financial.py): hijas
# directas de `fraude`. La capacidad de pago (carga financiera) NO es evidencia
# de fraude y no entra a la red.
FINANCIAL_NODES: list[str] = ["ingreso_atipico", "negocio_nuevo", "monto_alto_relativo"]


def _load_cpds() -> dict[str, Any]:
    return json.loads(CPDS_PATH.read_text(encoding="utf-8"))


_CPDS = _load_cpds()

# P(zona) y P(fraude | zona)
ZONA_PRIOR: dict[str, float] = _CPDS["zona_prior"]
FRAUDE_POR_ZONA: dict[str, float] = _CPDS["fraude_por_zona"]

# P(tipo_negocio | zona)
TIPO_NEGOCIO_POR_ZONA: dict[str, dict[str, float]] = _CPDS["tipo_negocio_por_zona"]

# P(es_estacional | zona)
ESTACIONAL_POR_ZONA: dict[str, float] = _CPDS["estacional_por_zona"]


def _w(no_r: float, no_u: float, si_r: float, si_u: float) -> dict[tuple[int, str], float]:
    """Helper: tabla (fraude, zona) → P(señal | fraude, zona)."""
    return {(0, "rural"): no_r, (0, "urbana"): no_u, (1, "rural"): si_r, (1, "urbana"): si_u}


def _keyed(table: dict[str, float]) -> dict[tuple[Any, ...], float]:
    """Convierte claves "0|rural|tipo" del JSON en tuplas (0, "rural", "tipo")."""
    out: dict[tuple[Any, ...], float] = {}
    for key, value in table.items():
        parts = key.split("|")
        out[(int(parts[0]), *parts[1:])] = float(value)
    return out


# P(señal débil | fraude, zona)
WEAK_CPDS: dict[str, dict[tuple[Any, ...], float]] = {
    name: _keyed(table) for name, table in _CPDS["debiles"].items()
}

# P(indicio fuerte | fraude) — [no fraude, fraude]
STRONG_CPDS: dict[str, tuple[float, float]] = {
    name: (float(v[0]), float(v[1])) for name, v in _CPDS["fuertes"].items()
}

# P(inconsistencia financiera | fraude) — [no fraude, fraude]
FINANCIAL_CPDS: dict[str, tuple[float, float]] = {
    name: (float(v[0]), float(v[1])) for name, v in _CPDS["financieras"].items()
}

# Señales con padre adicional tipo_negocio: P(señal | fraude, zona, tipo)
SIGNALS_WITH_TIPO = ("sin_local_fijo", "negocio_pequeno_monto")
SIN_LOCAL_FIJO_CPDS: dict[tuple[Any, ...], float] = _keyed(
    _CPDS["debiles_con_tipo"]["sin_local_fijo"]
)
NEGOCIO_PEQUENO_CPDS: dict[tuple[Any, ...], float] = _keyed(
    _CPDS["debiles_con_tipo"]["negocio_pequeno_monto"]
)
for _name, _table in (
    ("sin_local_fijo", SIN_LOCAL_FIJO_CPDS),
    ("negocio_pequeno_monto", NEGOCIO_PEQUENO_CPDS),
):
    # Vista marginal por zona (promedio sobre tipos) para reportes resumidos.
    WEAK_CPDS[_name] = {
        (f, z): sum(_table[(f, z, t)] for t in TIPOS_NEGOCIO) / len(TIPOS_NEGOCIO)
        for f in (0, 1)
        for z in ZONAS
    }

# Suavizado: probabilidad mínima para evitar ceros (evidencia parcial HU-13)
EPS = 0.001


def _smooth(p: float) -> float:
    """Recorta p al rango [EPS, 1-EPS] para inferencia estable."""
    return max(EPS, min(1.0 - EPS, p))


def _binary_cpd(
    name: str,
    parents: list[str],
    prob_si: dict[tuple[Any, ...], float],
) -> TabularCPD:
    """Construye una CPD binaria (no/si) para `name` con los padres dados.

    `prob_si` mapea cada combinación de estados de padres (en el orden de
    `parents`) a P(name=si | padres). Sin padres se interpreta como prior.
    """
    if not parents:
        p = _smooth(prob_si[()])
        return TabularCPD(variable=name, variable_card=2, values=[[1 - p, p]])

    evidence_cards = [len(_states_of(p_)) for p_ in parents]
    total = 1
    for card in evidence_cards:
        total *= card

    # Columnas en orden row-major: primer padre varía más lento (convención pgmpy)
    values_no: list[float] = []
    values_si: list[float] = []
    parent_states = [list(_states_of(p_)) for p_ in parents]
    for combo in itertools.product(*parent_states):
        p_si = _smooth(prob_si[tuple(combo)])
        values_no.append(1.0 - p_si)
        values_si.append(p_si)

    return TabularCPD(
        variable=name,
        variable_card=2,
        values=[values_no, values_si],
        evidence=parents,
        evidence_card=evidence_cards,
    )


def _states_of(node: str) -> list[str]:
    """Estados discretos de un nodo del grafo."""
    if node == "zona":
        return ZONAS
    if node == "tipo_negocio":
        return TIPOS_NEGOCIO
    return BIN


class BayesianEngine:
    """Red bayesiana con inferencia P(fraude | evidencia) < 1 s (HU-13)."""

    def __init__(self) -> None:
        """Construye el grafo y las CPDs una sola vez (singleton por proceso)."""
        self.model = self._build_model()
        self.infer = VariableElimination(self.model)

    @staticmethod
    def _build_model() -> DiscreteBayesianNetwork:
        """Construye la red discreta con todas las CPDs documentadas."""
        edges: list[tuple[str, str]] = [("zona", "fraude"), ("zona", "tipo_negocio")]
        edges += [("fraude", s) for s in STRONG_INDICATORS]
        edges += [("fraude", w) for w in WEAK_SIGNALS]
        edges += [("zona", w) for w in WEAK_SIGNALS]
        edges += [("zona", "es_estacional")]
        edges += [("fraude", n) for n in FINANCIAL_NODES]
        # Señales con padre adicional tipo_negocio
        for w in SIGNALS_WITH_TIPO:
            edges.append(("tipo_negocio", w))

        model = DiscreteBayesianNetwork(edges)

        cpds: list[TabularCPD] = []

        # P(zona)
        cpds.append(
            TabularCPD(
                variable="zona",
                variable_card=2,
                values=[[ZONA_PRIOR["rural"]], [ZONA_PRIOR["urbana"]]],
                state_names={"zona": ZONAS},
            )
        )

        # P(fraude | zona)
        cpds.append(
            TabularCPD(
                variable="fraude",
                variable_card=2,
                values=[
                    [1 - FRAUDE_POR_ZONA["rural"], 1 - FRAUDE_POR_ZONA["urbana"]],
                    [FRAUDE_POR_ZONA["rural"], FRAUDE_POR_ZONA["urbana"]],
                ],
                evidence=["zona"],
                evidence_card=[2],
                state_names={"fraude": BIN, "zona": ZONAS},
            )
        )

        # P(tipo_negocio | zona): fila por estado de tipo, columna por zona
        tipo_rows = [
            [
                _smooth(TIPO_NEGOCIO_POR_ZONA["rural"][t]),
                _smooth(TIPO_NEGOCIO_POR_ZONA["urbana"][t]),
            ]
            for t in TIPOS_NEGOCIO
        ]
        cpds.append(
            TabularCPD(
                variable="tipo_negocio",
                variable_card=len(TIPOS_NEGOCIO),
                values=tipo_rows,
                evidence=["zona"],
                evidence_card=[2],
                state_names={"tipo_negocio": TIPOS_NEGOCIO, "zona": ZONAS},
            )
        )

        # P(es_estacional | zona)
        cpds.append(
            TabularCPD(
                variable="es_estacional",
                variable_card=2,
                values=[
                    [
                        1 - _smooth(ESTACIONAL_POR_ZONA["rural"]),
                        1 - _smooth(ESTACIONAL_POR_ZONA["urbana"]),
                    ],
                    [
                        _smooth(ESTACIONAL_POR_ZONA["rural"]),
                        _smooth(ESTACIONAL_POR_ZONA["urbana"]),
                    ],
                ],
                evidence=["zona"],
                evidence_card=[2],
                state_names={"es_estacional": BIN, "zona": ZONAS},
            )
        )

        # Indicios fuertes: P(indicio | fraude)
        for name, (p_no, p_si) in STRONG_CPDS.items():
            cpds.append(
                TabularCPD(
                    variable=name,
                    variable_card=2,
                    values=[[1 - _smooth(p_no), 1 - _smooth(p_si)], [_smooth(p_no), _smooth(p_si)]],
                    evidence=["fraude"],
                    evidence_card=[2],
                    state_names={name: BIN, "fraude": BIN},
                )
            )

        # Inconsistencias financieras: P(inconsistencia | fraude)
        for name, (p_no, p_si) in FINANCIAL_CPDS.items():
            cpds.append(
                TabularCPD(
                    variable=name,
                    variable_card=2,
                    values=[[1 - _smooth(p_no), 1 - _smooth(p_si)], [_smooth(p_no), _smooth(p_si)]],
                    evidence=["fraude"],
                    evidence_card=[2],
                    state_names={name: BIN, "fraude": BIN},
                )
            )

        # Señales débiles con padres (fraude, zona)
        for name, table in WEAK_CPDS.items():
            if name in SIGNALS_WITH_TIPO:
                continue  # se construyen abajo con 3 padres
            # columnas row-major: fraude (lento) × zona (rápido)
            probs = [
                _smooth(table[(0, "rural")]),
                _smooth(table[(0, "urbana")]),
                _smooth(table[(1, "rural")]),
                _smooth(table[(1, "urbana")]),
            ]
            cpds.append(
                TabularCPD(
                    variable=name,
                    variable_card=2,
                    values=[[1 - p for p in probs], probs],
                    evidence=["fraude", "zona"],
                    evidence_card=[2, 2],
                    state_names={name: BIN, "fraude": BIN, "zona": ZONAS},
                )
            )

        # Señales débiles con padres (fraude, zona, tipo_negocio)
        tipo_tables = {
            "sin_local_fijo": SIN_LOCAL_FIJO_CPDS,
            "negocio_pequeno_monto": NEGOCIO_PEQUENO_CPDS,
        }
        for name, table in tipo_tables.items():
            probs: list[float] = []
            for f in (0, 1):
                for z in ZONAS:
                    for t in TIPOS_NEGOCIO:
                        probs.append(_smooth(table[(f, z, t)]))
            cpds.append(
                TabularCPD(
                    variable=name,
                    variable_card=2,
                    values=[[1 - p for p in probs], probs],
                    evidence=["fraude", "zona", "tipo_negocio"],
                    evidence_card=[2, 2, len(TIPOS_NEGOCIO)],
                    state_names={
                        name: BIN,
                        "fraude": BIN,
                        "zona": ZONAS,
                        "tipo_negocio": TIPOS_NEGOCIO,
                    },
                )
            )

        model.add_cpds(*cpds)
        model.check_model()
        return model

    def probability(self, request: EvaluationRequest) -> float:
        """Devuelve P(fraude | evidencia) ∈ [0, 1] (HU-13).

        La evidencia se limita a los nodos observables de la solicitud; los
        campos faltantes simplemente no se observan (inferencia con evidencia
        parcial, sin fallar).
        """
        evidence: dict[str, Any] = {
            "zona": request.tipo_zona.value,
            "tipo_negocio": request.tipo_negocio.value,
            "es_estacional": "si" if request.es_estacional else "no",
        }
        for signal in WEAK_SIGNALS:
            evidence[signal] = "si" if getattr(request, signal) else "no"
        for indicator in STRONG_INDICATORS:
            evidence[indicator] = "si" if getattr(request, indicator) else "no"
        profile = profile_from_request(request)
        for node in FINANCIAL_NODES:
            evidence[node] = "si" if getattr(profile, node) else "no"

        result = self.infer.query(variables=["fraude"], evidence=evidence)
        # Estados del nodo fraude: ["no", "si"]
        values = result.values
        return float(values[1])

    def explain(self, request: EvaluationRequest, posterior: float | None = None) -> dict[str, Any]:
        """Descompone P(fraude | evidencia) en prior × razones de verosimilitud.

        Con la zona observada, cada señal e indicio depende solo de
        (fraude, zona[, tipo_negocio]) y es condicionalmente independiente
        de los demás, así que la inferencia exacta equivale a:

            odds_post = odds(P(fraude | zona)) × Π_i LR_i
            LR_i = P(e_i | fraude=si, padres) / P(e_i | fraude=no, padres)

        `tipo_negocio` y `es_estacional` no son descendientes de `fraude`:
        no aportan LR propio (solo seleccionan la columna de la CPD).
        La posterior se toma de la inferencia pgmpy (fuente de verdad); el
        desglose usa las mismas CPDs suavizadas, por lo que coincide.
        """
        zona = request.tipo_zona.value
        tipo = request.tipo_negocio.value
        prior = FRAUDE_POR_ZONA[zona]

        def _lr(p_si: float, p_no: float, observed: bool) -> float:
            if observed:
                return p_si / p_no
            return (1 - p_si) / (1 - p_no)

        evidence: list[dict[str, Any]] = []
        for signal in WEAK_SIGNALS:
            observed = bool(getattr(request, signal))
            if signal == "sin_local_fijo":
                p_no = _smooth(SIN_LOCAL_FIJO_CPDS[(0, zona, tipo)])
                p_si = _smooth(SIN_LOCAL_FIJO_CPDS[(1, zona, tipo)])
            elif signal == "negocio_pequeno_monto":
                p_no = _smooth(NEGOCIO_PEQUENO_CPDS[(0, zona, tipo)])
                p_si = _smooth(NEGOCIO_PEQUENO_CPDS[(1, zona, tipo)])
            else:
                p_no = _smooth(WEAK_CPDS[signal][(0, zona)])
                p_si = _smooth(WEAK_CPDS[signal][(1, zona)])
            evidence.append(
                {
                    "variable": signal,
                    "observed": observed,
                    "kind": "debil",
                    "likelihood_ratio": _lr(p_si, p_no, observed),
                }
            )
        for indicator in STRONG_INDICATORS:
            observed = bool(getattr(request, indicator))
            p_no_raw, p_si_raw = STRONG_CPDS[indicator]
            evidence.append(
                {
                    "variable": indicator,
                    "observed": observed,
                    "kind": "fuerte",
                    "likelihood_ratio": _lr(_smooth(p_si_raw), _smooth(p_no_raw), observed),
                }
            )

        profile = profile_from_request(request)
        for node in FINANCIAL_NODES:
            observed = bool(getattr(profile, node))
            p_no_raw, p_si_raw = FINANCIAL_CPDS[node]
            evidence.append(
                {
                    "variable": node,
                    "observed": observed,
                    "kind": "financiera",
                    "likelihood_ratio": _lr(_smooth(p_si_raw), _smooth(p_no_raw), observed),
                }
            )

        evidence.sort(key=lambda e: abs(math.log(e["likelihood_ratio"])), reverse=True)
        return {
            "prior": prior,
            "posterior": posterior if posterior is not None else self.probability(request),
            "evidence": evidence,
        }


_engine: BayesianEngine | None = None


def get_bayesian_engine() -> BayesianEngine:
    """Devuelve (creando si hace falta) la instancia singleton de la red."""
    global _engine
    if _engine is None:
        _engine = BayesianEngine()
    return _engine


def predict_bayesian_probability(request: EvaluationRequest) -> float:
    """API funcional: P(fraude | evidencia) con la instancia singleton."""
    return get_bayesian_engine().probability(request)
