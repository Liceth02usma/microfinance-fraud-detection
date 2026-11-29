/**
 * Contenido de la portada: historia de CrediConfianza y el problema.
 *
 * Los hechos del caso salen del enunciado del proyecto (cooperativa ficticia).
 * Las cifras del sistema salen de `metricsSnapshot.json` (script de métricas):
 * nada se escribe a mano.
 */
import { checklist, hybrid, metrics, num, pct } from "../../../data/metrics";

export interface Milestone {
  year: string;
  title: string;
  body: string;
}

/** Línea de tiempo de la cooperativa (enunciado del caso). */
export const milestones: Milestone[] = [
  {
    year: "1989",
    title: "Fondo de crédito parroquial",
    body: "Nace para prestar a pequeños caficultores de San Juan de la Vega.",
  },
  {
    year: "1996",
    title: "Cooperativa de ahorro y crédito",
    body: "Se constituye formalmente con 420 asociados.",
  },
  {
    year: "2005",
    title: "Primera oficina rural",
    body: "Abre en el campo y suma el microcrédito agropecuario.",
  },
  {
    year: "2013",
    title: "Originación digital",
    body: "Digitaliza la solicitud y el desembolso de los créditos.",
  },
  {
    year: "2018",
    title: "Primer modelo de scoring",
    body: "Implementa una calificación básica de riesgo.",
  },
  {
    year: "2022",
    title: "Piloto de analítica de fraude",
    body: "Empieza a explorar la detección de fraude con datos.",
  },
  {
    year: "2024",
    title: "38.000 asociados",
    body: "14 oficinas (7 urbanas y 7 rurales) y una cartera cercana a $42.000 millones.",
  },
];

export interface Fact {
  value: string;
  label: string;
}

/** Datos del territorio y de la cooperativa hoy. */
export const facts: Fact[] = [
  { value: "38.000", label: "asociados" },
  { value: "14", label: "oficinas, la mitad rurales" },
  { value: "$42.000 M", label: "de cartera aproximada" },
  { value: "1.450 m", label: "sobre el nivel del mar" },
];

export interface Problem {
  icon: string;
  title: string;
  value: string;
  body: string;
}

/** Las tres caras del problema (enunciado del caso). */
export const problems: Problem[] = [
  {
    icon: "schedule",
    title: "Demoras",
    value: "10 a 15 días hábiles",
    body: "Es lo que tarda el estudio manual en zona rural, frente a 5 a 8 en la ciudad. En cosecha o renovación de cartera, la cola supera las tres semanas.",
  },
  {
    icon: "report",
    title: "Falsos positivos",
    value: "Señales débiles",
    body: "Solicitantes legítimos quedan marcados como sospechosos por detalles que, sin contexto, parecen alertas.",
  },
  {
    icon: "balance",
    title: "Sesgo contra lo rural",
    value: "Exclusión de hecho",
    body: "Esas señales son normales en la economía campesina, así que el campo recibe más alertas, más exigencias de papeles y más demoras.",
  },
];

export interface WeakSignal {
  signal: string;
  reality: string;
}

/** Señales débiles del enunciado y su explicación rural legítima. */
export const weakSignals: WeakSignal[] = [
  { signal: "No tiene historial", reality: "Nunca accedió al sistema financiero formal." },
  { signal: "El celular es prepago", reality: "Es la conectividad habitual en las veredas." },
  { signal: "No tiene cuenta bancaria", reality: "Vende en efectivo en plazas y ferias." },
  { signal: "Negocio sin local fijo", reality: "Trabaja una parcela o un puesto de mercado." },
  {
    signal: "Dirección sin georreferenciar",
    reality: "La vereda no tiene nomenclatura urbana.",
  },
  { signal: "La factura parece manual", reality: "El almacén veredal no factura en línea." },
];

/** Grupos más afectados por las señales aplicadas sin contexto (enunciado). */
export const affectedGroups: string[] = [
  "Productores que manejan efectivo",
  "Comerciantes de plazas y ferias",
  "Familias con ingresos de cosecha",
  "Comunidades campesinas, indígenas y afrodescendientes",
  "Mujeres con menor titularidad formal",
];

export interface Step {
  icon: string;
  title: string;
  body: string;
}

/** Cómo trabaja el analizador de fraude, en cuatro pasos. */
export const steps: Step[] = [
  {
    icon: "edit_note",
    title: "Datos de la solicitud",
    body: "Monto, plazo, ingreso, antigüedad del negocio, producto y lo que encontró la verificación.",
  },
  {
    icon: "policy",
    title: "Riesgo de fraude",
    body: "Reglas expertas, una red bayesiana y un modelo de aprendizaje automático. Las señales rurales no cuentan como sospecha.",
  },
  {
    icon: "account_balance_wallet",
    title: "Capacidad de pago",
    body: "Calcula la cuota y qué parte del ingreso se lleva. Si no alcanza, propone un monto o un plazo viable.",
  },
  {
    icon: "how_to_reg",
    title: "El analista decide",
    body: "Recibe una recomendación explicada y registra su decisión con el motivo.",
  },
];

const rr = metrics.review_rates_legit;

/** Resultados reales del analizador (datos sintéticos de prueba). */
export const results: Fact[] = [
  {
    value: `${pct(rr.checklist_rural, 0)} → ${pct(rr.hybrid_rural)}`,
    label: "de solicitantes rurales legítimos enviados a revisión (lista de chequeo → analizador)",
  },
  {
    value: `${metrics.headline.false_positives_checklist.toLocaleString("es-CO")} → ${metrics.headline.false_positives_hybrid}`,
    label: `falsos positivos en ${metrics.test_split.n.toLocaleString("es-CO")} solicitudes de prueba`,
  },
  {
    value: num(hybrid.f1, 2),
    label: `F1 del analizador (precisión ${num(hybrid.precision, 2)}, recall ${num(hybrid.recall, 2)})`,
  },
];

/** Aclaración obligatoria sobre el origen de las cifras. */
export const resultsNote = `Resultados sobre datos sintéticos. La lista de chequeo es una simulación del proceso manual (marca a quien tenga 3 o más señales débiles): ${pct(checklist.fpr_rural, 0)} de falsos positivos en zona rural y ${pct(checklist.fpr_urbana, 0)} en zona urbana.`;
