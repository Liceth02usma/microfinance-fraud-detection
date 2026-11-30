import { useMemo, useState } from "react";
import { MaterialIcon } from "../../../components/MaterialIcon";
import { metrics, num, pct } from "../../../data/metrics";

type Zona = "rural" | "urbana";

interface LrRow {
  signal: string;
  label: string;
  kind: string;
  lr_rural: number;
  lr_urbana: number;
  p_fraude_rural: number;
  p_legit_rural: number;
  p_fraude_urbana: number;
  p_legit_urbana: number;
}

/** Probabilidades reales de la red (exportadas por `export_metrics.py`). */
const ROWS = metrics.bayes.likelihood_ratios as LrRow[];
const PRIOR: Record<Zona, number> = {
  rural: metrics.bayes.prior_rural,
  urbana: metrics.bayes.prior_urbana,
};

const GROUPS: { kind: string; title: string; hint: string }[] = [
  { kind: "fuerte", title: "Indicios fuertes", hint: "Hallazgos de la verificación" },
  {
    kind: "financiera",
    title: "Inconsistencias financieras",
    hint: "Calculadas de los datos de la solicitud",
  },
  { kind: "debil", title: "Señales débiles", hint: "Habituales en la economía campesina" },
];

const odds = (p: number): number => p / (1 - p);

/** LR de una evidencia observada (presente) o no observada (ausente). */
function lrFor(row: LrRow, zona: Zona, present: boolean): number {
  const pf = zona === "rural" ? row.p_fraude_rural : row.p_fraude_urbana;
  const pl = zona === "rural" ? row.p_legit_rural : row.p_legit_urbana;
  return present ? pf / pl : (1 - pf) / (1 - pl);
}

/** Lectura en lenguaje claro de una razón de verosimilitud. */
function lrMeaning(lr: number): { text: string; tone: string } {
  if (lr >= 10) return { text: "Sube mucho la sospecha", tone: "text-risk-high" };
  if (lr >= 1.3) return { text: "Sube un poco la sospecha", tone: "text-risk-medium" };
  if (lr > 0.77) return { text: "Casi no cambia nada", tone: "text-risk-low" };
  return { text: "Baja la sospecha", tone: "text-trust-blue" };
}

function FormulaStep({
  step,
  title,
  formula,
  children,
}: {
  step: number;
  title: string;
  formula: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6">
      <span className="flex items-center gap-2 font-label-md font-semibold text-brand-light">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-soft text-primary">
          {step}
        </span>
        {title}
      </span>
      <code className="block rounded-lg bg-brand-dark px-4 py-3 text-center font-metric-data text-[15px] text-primary-fixed">
        {formula}
      </code>
      <div className="font-body-sm text-body-sm leading-relaxed text-on-surface-variant">
        {children}
      </div>
    </li>
  );
}

/** Estructura del grafo dibujada con cajas (sin dependencias de gráficos). */
function GraphDiagram() {
  const box =
    "rounded-lg border px-3 py-2 text-center font-label-md text-[13px] font-semibold shadow-elevation-sm";
  return (
    <figure
      aria-label="Estructura de la red bayesiana"
      className="flex flex-col items-center gap-2 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6"
    >
      <div className="flex flex-wrap justify-center gap-3">
        <span className={`${box} border-trust-blue/30 bg-trust-blue/10 text-trust-blue`}>
          Zona (rural / urbana)
        </span>
        <span className={`${box} border-outline-variant bg-surface text-on-surface-variant`}>
          Tipo de negocio · Estacionalidad
        </span>
      </div>
      <MaterialIcon name="south" className="text-outline" />
      <span className={`${box} border-risk-high/40 bg-risk-high/10 px-6 text-risk-high`}>
        ¿Fraude? (lo que queremos saber)
      </span>
      <div className="flex w-full max-w-xl items-center justify-around text-outline">
        <MaterialIcon name="south_west" />
        <MaterialIcon name="south" />
        <MaterialIcon name="south_east" />
      </div>
      <div className="grid w-full gap-3 sm:grid-cols-3">
        <span className={`${box} border-primary-container/30 bg-brand-soft text-primary`}>
          6 indicios fuertes
        </span>
        <span className={`${box} border-earth-main/30 bg-earth-soft text-earth-dark`}>
          3 inconsistencias financieras
        </span>
        <span className={`${box} border-outline-variant bg-surface text-on-surface-variant`}>
          13 señales débiles
          <span className="block text-[11px] font-normal">(dependen también de la zona)</span>
        </span>
      </div>
      <figcaption className="mt-2 max-w-2xl text-center font-body-sm text-[13px] text-on-surface-variant">
        Las flechas indican de qué depende cada variable. El fraude no se observa: se deduce de las
        26 variables que sí se observan en la solicitud.
      </figcaption>
    </figure>
  );
}

/** Tabla de razones de verosimilitud reales, con su lectura en lenguaje claro. */
function LrTable() {
  const shown = [
    "factura_falsa",
    "cedula_alterada",
    "ingreso_atipico",
    "negocio_nuevo",
    "celular_prepago",
    "sin_cuenta_bancaria",
    "sin_historial",
    "direccion_sin_georreferenciar",
  ];
  const rows = shown
    .map((s) => ROWS.find((r) => r.signal === s))
    .filter((r): r is LrRow => r !== undefined);

  return (
    <div className="overflow-x-auto rounded-xl border border-outline-variant/40 bg-surface-container-lowest">
      <table className="w-full text-left font-body-sm text-[14px]">
        <caption className="px-5 pt-4 text-left font-label-lg font-semibold text-on-surface">
          Cuánto pesa cada evidencia (valores reales de la red)
        </caption>
        <thead className="text-[12px] uppercase tracking-wide text-on-surface-variant">
          <tr className="border-b border-outline-variant/40">
            <th className="px-5 py-3 font-semibold">Evidencia</th>
            <th className="px-5 py-3 text-right font-semibold">LR rural</th>
            <th className="px-5 py-3 text-right font-semibold">LR urbana</th>
            <th className="px-5 py-3 font-semibold">Qué significa (rural)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant/30">
          {rows.map((r) => {
            const meaning = lrMeaning(r.lr_rural);
            return (
              <tr key={r.signal}>
                <td className="px-5 py-2.5 text-on-surface">{r.label}</td>
                <td className="px-5 py-2.5 text-right font-metric-data tabular-nums">
                  {num(r.lr_rural, r.lr_rural >= 10 ? 0 : 2)}
                </td>
                <td className="px-5 py-2.5 text-right font-metric-data tabular-nums">
                  {num(r.lr_urbana, r.lr_urbana >= 10 ? 0 : 2)}
                </td>
                <td className={`px-5 py-2.5 font-semibold ${meaning.tone}`}>{meaning.text}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Calculadora didáctica: odds previos × LR de cada evidencia = probabilidad final. */
function Calculator() {
  const [zona, setZona] = useState<Zona>("rural");
  const [present, setPresent] = useState<Set<string>>(
    new Set(["celular_prepago", "sin_cuenta_bancaria", "sin_historial"]),
  );

  const toggle = (signal: string): void => {
    setPresent((prev) => {
      const next = new Set(prev);
      if (next.has(signal)) next.delete(signal);
      else next.add(signal);
      return next;
    });
  };

  const result = useMemo(() => {
    const prior = PRIOR[zona];
    const priorOdds = odds(prior);
    let presentFactor = 1;
    let absentFactor = 1;
    for (const row of ROWS) {
      if (present.has(row.signal)) presentFactor *= lrFor(row, zona, true);
      else absentFactor *= lrFor(row, zona, false);
    }
    const finalOdds = priorOdds * presentFactor * absentFactor;
    return {
      prior,
      priorOdds,
      presentFactor,
      absentFactor,
      finalOdds,
      posterior: finalOdds / (1 + finalOdds),
    };
  }, [zona, present]);

  const presentRows = ROWS.filter((r) => present.has(r.signal));

  return (
    <div className="grid gap-6 rounded-2xl bg-brand-soft p-6 lg:grid-cols-5 lg:p-8">
      <div className="flex flex-col gap-4 lg:col-span-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-label-lg text-[18px] font-semibold text-primary">
            Pruébalo: marca lo que se observó en la solicitud
          </h3>
          <div
            role="radiogroup"
            aria-label="Zona del solicitante"
            className="inline-flex rounded-lg border border-primary-container/30 bg-surface-container-lowest p-1"
          >
            {(["rural", "urbana"] as const).map((z) => (
              <button
                key={z}
                type="button"
                role="radio"
                aria-checked={zona === z}
                onClick={() => setZona(z)}
                className={`rounded-md px-4 py-1.5 font-label-md text-[13px] font-semibold capitalize transition-colors ${
                  zona === z
                    ? "bg-primary-container text-on-primary"
                    : "text-on-surface-variant hover:text-primary"
                }`}
              >
                {z}
              </button>
            ))}
          </div>
        </div>

        {GROUPS.map((group) => (
          <fieldset key={group.kind}>
            <legend className="mb-2 font-label-md text-[13px] font-semibold text-on-surface">
              {group.title}{" "}
              <span className="font-normal text-on-surface-variant">· {group.hint}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {ROWS.filter((r) => r.kind === group.kind).map((r) => {
                const on = present.has(r.signal);
                return (
                  <button
                    key={r.signal}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(r.signal)}
                    className={`rounded-full border px-3 py-1 font-body-sm text-[13px] transition-colors ${
                      on
                        ? "border-primary-container bg-primary-container text-on-primary"
                        : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary-container"
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>

      <div
        aria-live="polite"
        className="flex flex-col gap-3 rounded-xl bg-surface-container-lowest p-5 lg:col-span-2"
      >
        <h4 className="font-label-lg text-[16px] font-semibold text-on-surface">Paso a paso</h4>
        <ol className="flex flex-col gap-2 font-body-sm text-[14px] text-on-surface-variant">
          <li>
            <strong className="text-on-surface">① Odds previos ({zona}):</strong>{" "}
            {pct(result.prior, 2)} de fraude → odds {num(result.priorOdds, 3)}
          </li>
          <li>
            <strong className="text-on-surface">② × evidencia observada:</strong>{" "}
            {presentRows.length === 0
              ? "ninguna marcada (× 1)"
              : `${presentRows.map((r) => num(lrFor(r, zona, true), 2)).join(" × ")} = × ${num(result.presentFactor, 2)}`}
          </li>
          <li>
            <strong className="text-on-surface">② × evidencia ausente:</strong> ×{" "}
            {num(result.absentFactor, 3)}{" "}
            <span className="block text-[12px]">
              No observar un indicio también informa: lo que no aparece baja un poco la sospecha.
            </span>
          </li>
          <li>
            <strong className="text-on-surface">③ Odds finales:</strong> {num(result.finalOdds, 4)}{" "}
            → P = odds / (1 + odds)
          </li>
        </ol>
        <div className="mt-1 rounded-lg border border-outline-variant/40 p-4">
          <p className="font-label-md text-[13px] text-on-surface-variant">
            Probabilidad de fraude
          </p>
          <p className="font-display text-[32px] font-bold leading-tight text-primary">
            {pct(result.posterior, result.posterior < 0.1 ? 2 : 1)}
          </p>
          <p className="font-body-sm text-[13px] text-on-surface-variant">
            Antes de mirar la solicitud: {pct(result.prior, 2)}
          </p>
        </div>
        <p className="text-[12px] leading-relaxed text-on-surface-variant">
          Cálculo didáctico con las probabilidades reales de la red. El sistema hace la inferencia
          exacta con pgmpy, que además tiene en cuenta el tipo de negocio; el resultado es muy
          cercano.
        </p>
      </div>
    </div>
  );
}

/**
 * Explicación de la red bayesiana para la vista de arquitectura.
 *
 * Presenta la formulación (odds previos, razón de verosimilitud, odds
 * posteriores) en lenguaje claro, la estructura del grafo, los LR reales y una
 * calculadora didáctica. Todas las cifras salen de `metricsSnapshot.json`.
 */
export function BayesExplainer(): JSX.Element {
  const ruralOdds = odds(PRIOR.rural);
  const urbanOdds = odds(PRIOR.urbana);
  const prepago = ROWS.find((r) => r.signal === "celular_prepago");
  const factura = ROWS.find((r) => r.signal === "factura_falsa");

  return (
    <section
      id="red-bayesiana"
      aria-labelledby="red-bayesiana-titulo"
      className="flex scroll-mt-28 flex-col gap-8"
    >
      <header className="max-w-3xl">
        <p className="mb-2 font-label-md font-semibold uppercase tracking-wider text-brand-light">
          Formulación bayesiana
        </p>
        <h2
          id="red-bayesiana-titulo"
          className="font-display text-headline-lg-mobile font-bold tracking-tight text-on-surface lg:text-[32px] lg:leading-[40px]"
        >
          Cómo razona la red bayesiana
        </h2>
        <p className="mt-3 font-body-lg text-body-lg leading-relaxed text-on-surface-variant">
          Funciona como un médico con experiencia: parte de qué tan común es el fraude y ajusta su
          sospecha con cada cosa que observa. Si una señal aparece casi solo en los fraudes, la
          sospecha sube mucho; si aparece igual en personas honestas y en defraudadores, no cambia
          nada.
        </p>
      </header>

      <ol className="grid gap-4 lg:grid-cols-3">
        <FormulaStep
          step={1}
          title="Sospecha inicial (odds previos)"
          formula="odds = P(F) / (1 − P(F))"
        >
          <p>
            Qué tan común es el fraude <strong>antes</strong> de mirar la solicitud, expresado como
            «fraudes por cada caso legítimo».
          </p>
          <p className="mt-2">
            En los datos: {pct(PRIOR.rural, 2)} rural (odds {num(ruralOdds, 3)}) y{" "}
            {pct(PRIOR.urbana, 2)} urbana (odds {num(urbanOdds, 3)}). Son casi iguales a propósito:
            vivir en el campo no hace a nadie más sospechoso.
          </p>
        </FormulaStep>
        <FormulaStep
          step={2}
          title="Peso de cada evidencia (LR)"
          formula="LR = P(s | F, zona) / P(s | ¬F, zona)"
        >
          <p>
            Compara con qué frecuencia aparece la señal <em>s</em> en los fraudes (F) frente a los
            legítimos (¬F), en la misma zona. Mayor que 1 sube la sospecha; cercano a 1 no dice
            nada; menor que 1 la baja.
          </p>
          {factura && prepago ? (
            <p className="mt-2">
              Factura falsa: LR {num(factura.lr_rural, 0)}. Celular prepago en el campo: LR{" "}
              {num(prepago.lr_rural, 2)}.
            </p>
          ) : null}
        </FormulaStep>
        <FormulaStep
          step={3}
          title="Sospecha final (odds posteriores)"
          formula="odds final = odds previos × LR₁ × … × LRₙ"
        >
          <p>
            Se multiplican los odds iniciales por el LR de cada evidencia, presente o ausente, y se
            vuelven a convertir en probabilidad:
          </p>
          <code className="mt-2 block font-metric-data text-[14px] text-primary">
            P(F | evidencia) = odds / (1 + odds)
          </code>
        </FormulaStep>
      </ol>

      <div className="grid gap-6 lg:grid-cols-2">
        <GraphDiagram />
        <LrTable />
      </div>

      <div className="flex gap-3 rounded-xl border-l-4 border-primary-container bg-surface-container-lowest p-5">
        <MaterialIcon name="lightbulb" className="text-primary" />
        <p className="font-body-sm text-[15px] leading-relaxed text-on-surface-variant">
          <strong className="text-on-surface">Por qué no castiga lo rural:</strong> las
          probabilidades se estiman por separado en cada zona. En el campo, el celular prepago o no
          tener cuenta bancaria aparecen igual en honestos y defraudadores, así que su LR es cercano
          a 1 y no mueven el resultado. Una lista de chequeo, en cambio, los cuenta como sospecha.
        </p>
      </div>

      <Calculator />

      <p className="font-body-sm text-[13px] text-on-surface-variant">
        De dónde salen los números: se cuentan en los datos de entrenamiento con suavizado de
        Laplace (ninguna probabilidad queda en cero) y quedan en{" "}
        <code className="font-metric-data">knowledge/red_bayesiana_cpds.json</code>. La inferencia
        exacta usa pgmpy con eliminación de variables.
      </p>
    </section>
  );
}
