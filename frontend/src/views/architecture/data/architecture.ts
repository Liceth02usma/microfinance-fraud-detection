import { metrics, num, pct } from "../../../data/metrics";
import type { ZoneKey } from "../zoneStyles";

const W = metrics.fusion.weights;
const VERDE = metrics.fusion.verde_max;
const ROJO = metrics.fusion.amarillo_max;

/**
 * Datos estáticos del Mapa Interactivo de Arquitectura (contrato 01).
 *
 * Fuente: `docs/contracts/frontend/01-mapa-interactivo.md` y el código del
 * backend. No consume la API: los textos viven junto al código, pero los
 * pesos, umbrales y probabilidades salen de `metricsSnapshot.json` para no
 * desalinearse de lo que ejecuta el sistema.
 *
 * Los IDs de nodo (`nodo-*`) se conservan tal cual el contrato para trazabilidad.
 */

export interface ZoneDefinition {
  key: ZoneKey;
  /** Letra distintiva de la zona (badge y leyenda). */
  letter: string;
  /** Título completo de la zona (banner). */
  title: string;
  /** Metadato del banner derecho (p. ej. «2 Módulos Frontend»). */
  meta: string;
  /** Etiqueta corta de la leyenda del encabezado. */
  legendLabel: string;
  /** Nombre breve de la zona para el inspector (p. ej. «Núcleo Híbrido»). */
  shortName: string;
}

export interface ArchitectureNode {
  /** ID estable del nodo (contrato 01). */
  id: string;
  zone: ZoneKey;
  title: string;
  /** Descripción breve para la tarjeta del mapa. */
  cardDescription: string;
  /** Descripción detallada para el inspector (2–4 oraciones). */
  description: string;
  /** Características clave (3–5 items) del inspector. */
  features: string[];
  /** Rótulo del fragmento representativo. */
  fragmentLabel: string;
  /** Fragmento de código / fórmula representativo del nodo. */
  fragment: string;
  /** Ligadura del icono Material Symbols. */
  icon: string;
  /** Pastilla superior derecha de la tarjeta (HU, rol, etc.). */
  badge?: string;
  /** Etiqueta izquierda del pie de la tarjeta. */
  footerLeft: string;
  /** Etiqueta derecha del pie de la tarjeta (mono). */
  footerRight: string;
  /** Estado del motor cuando aplica (los motores muestran `ok`). */
  engineStatus?: "ok";
  /** Nodo destacado a ancho completo (Motor Híbrido). */
  featured?: boolean;
  /** Referencia mostrada en el pie del inspector. */
  reference: string;
}

export const zones: ZoneDefinition[] = [
  {
    key: "A",
    letter: "A",
    title: "Zona A · Entorno de Usuario (Canal Operativo & Explicabilidad)",
    meta: "2 Módulos Frontend",
    legendLabel: "Zona A: Entorno Usuario",
    shortName: "Entorno de Usuario",
  },
  {
    key: "B",
    letter: "B",
    title: "Zona B · Núcleo Híbrido (Razonamiento Tripartito & Fusión)",
    meta: "Motor Central",
    legendLabel: "Zona B: Núcleo Híbrido",
    shortName: "Núcleo Híbrido",
  },
  {
    key: "C",
    letter: "C",
    title: "Zona C · Conocimiento y Ética (Gobernanza, Reglas & Equidad)",
    meta: "3 Módulos Base",
    legendLabel: "Zona C: Conocimiento y Ética",
    shortName: "Conocimiento y Ética",
  },
];

/** Conectores visuales entre zonas (etiqueta obligatoria, contrato 01 §3.1). */
export interface ZoneConnector {
  from: ZoneKey;
  to: ZoneKey;
  /** Etiqueta izquierda de la pastilla. */
  startLabel: string;
  /** Texto central de la pastilla. */
  middleLabel: string;
  /** Etiqueta derecha de la pastilla. */
  endLabel: string;
}

export const connectors: ZoneConnector[] = [
  {
    from: "A",
    to: "B",
    startLabel: "Solicitud",
    middleLabel: "Evaluación / Score + Factores",
    endLabel: "",
  },
  {
    from: "B",
    to: "C",
    startLabel: "Reglas",
    middleLabel: "Actualización / Auditoría",
    endLabel: "",
  },
];

export const architectureNodes: ArchitectureNode[] = [
  /* ------------------------------------------------------------------ */
  /* Zona A · Entorno de Usuario                                         */
  /* ------------------------------------------------------------------ */
  {
    id: "nodo-originacion",
    zone: "A",
    title: "Analizador de fraude",
    cardDescription:
      "Formulario urbano y rural: datos del solicitante, monto, plazo, ingreso, antigüedad y señales de la verificación. Llama a POST /api/v1/evaluate.",
    description:
      "Pantalla donde el analista ingresa la solicitud: perfil, producto, monto, plazo, ingreso declarado, antigüedad del negocio y lo que encontró la verificación (13 señales débiles y 6 indicios fuertes). Envía todo a POST /api/v1/evaluate y muestra la recomendación, la capacidad de pago y la explicación.",
    features: [
      "Casos de referencia: rural legítimo, urbano con fraude y caso ambiguo.",
      "Muestra por separado el riesgo de fraude y la capacidad de pago.",
      "Registra la decisión del analista con su motivo y la descarga en PDF.",
      "Errores de validación del backend traducidos a mensajes claros.",
    ],
    fragmentLabel: "Solicitud de ejemplo · POST /api/v1/evaluate",
    fragment: `{
  "tipo_zona": "rural",
  "producto_credito": "agropecuario",
  "tipo_negocio": "parcela_finca",
  "monto_solicitado": 8500000,
  "plazo_meses": 24,
  "ingresos_declarados": 2800000,
  "antiguedad_negocio_meses": 96,
  "es_estacional": true,
  "celular_prepago": true,
  "sin_cuenta_bancaria": true,
  "factura_falsa": false
}`,
    icon: "request_quote",
    badge: "Analista",
    footerLeft: "Inspeccionar",
    footerRight: "REST API",
    reference: "Contrato 01",
  },
  {
    id: "nodo-explicabilidad",
    zone: "A",
    title: "Subsistema de Explicabilidad",
    cardDescription:
      "Al menos 3 factores por alerta en lenguaje claro: reglas activadas, razones de verosimilitud bayesianas y contribuciones SHAP.",
    description:
      "Traduce el razonamiento de los tres motores a frases que el analista entiende. Cada evaluación trae al menos tres factores ordenados por peso, con el contexto rural cuando aplica, y el detalle de cada motor en la pestaña de razonamiento.",
    features: [
      "Mínimo 3 factores explicativos por evaluación, ordenados por peso.",
      "Reglas activadas con su justificación y fuente.",
      "Razón de verosimilitud de cada evidencia en la red bayesiana.",
      "Contribución SHAP de cada variable en el modelo ML, con su valor real.",
    ],
    fragmentLabel: "Respuesta · explanatory_factors",
    fragment: `"explanatory_factors": [
  "R-FIN-01 · Ingreso atípico para la actividad: supera
   lo habitual para este tipo de negocio.",
  "Red bayesiana: P(fraude) = 87,4 %; la evidencia más
   fuerte es «negocio con menos de 6 meses» (LR 13).",
  "Modelo ML (SHAP): Ingreso declarado $ 14.000.000
   aumenta el riesgo estimado."
]`,
    icon: "search_insights",
    badge: "≥ 3 factores",
    footerLeft: "Inspeccionar",
    footerRight: "XAI",
    reference: "Contrato 01",
  },

  /* ------------------------------------------------------------------ */
  /* Zona B · Núcleo Híbrido                                             */
  /* ------------------------------------------------------------------ */
  {
    id: "nodo-hibrido",
    zone: "B",
    title: "Motor Híbrido (Fusión)",
    cardDescription: `Combina los tres motores en un puntaje de fraude de 0 a 100 (reglas ${W.rules}, bayes ${W.bayesian}, ML ${W.ml}) y luego considera la capacidad de pago.`,
    description:
      "Núcleo de decisión. Pondera el subpuntaje de reglas y las probabilidades de la red bayesiana y del modelo ML, clasifica el riesgo de fraude con umbrales y pisos, y después combina el resultado con la capacidad de pago. Si un motor falla, reparte su peso entre los demás e informa cuál faltó.",
    features: [
      `Promedio ponderado: reglas ${W.rules} + bayes ${W.bayesian} + ML ${W.ml} = 1.`,
      `Semáforo de fraude: verde < ${VERDE}, amarillo ${VERDE}–${ROJO - 1}, rojo ≥ ${ROJO}.`,
      "Pisos: 1 indicio fuerte → al menos amarillo; 2 o más → rojo.",
      "Sin capacidad de pago, un verde pasa a amarillo (nunca a rojo).",
    ],
    fragmentLabel: "Fórmula de fusión y clasificación (fusion.yaml)",
    fragment: `S = 100 · (${W.rules}·R + ${W.bayesian}·P_bayes + ${W.ml}·P_ml)

Semáforo de fraude:
  S < ${VERDE}          → verde
  ${VERDE} ≤ S < ${ROJO}     → amarillo (revisión)
  S ≥ ${ROJO}          → rojo (alerta alta)

Recomendación final:
  capacidad insuficiente y fraude verde → amarillo`,
    icon: "merge_type",
    badge: "ORQUESTADOR",
    footerLeft: "Ver fórmula de fusión y pesos",
    footerRight: `fusion.yaml v${metrics.fusion.version}`,
    engineStatus: "ok",
    featured: true,
    reference: "Contrato 01",
  },
  {
    id: "nodo-reglas",
    zone: "B",
    title: "Motor de Reglas",
    cardDescription: `${metrics.rules.total} reglas en YAML: señales débiles con tope rural, indicios fuertes, inconsistencias financieras y salvaguardas.`,
    description:
      "Sistema experto basado en reglas «SI condición ENTONCES suma peso». Cada regla tiene identificador, condición, peso, justificación y fuente. Las señales débiles pesan poco y, en zona rural sin indicios fuertes, su suma se topa en 0,10. Las reglas se recargan del archivo sin reiniciar la API.",
    features: [
      "Señales débiles (+0,03), indicios fuertes (+0,40) e inconsistencias financieras (+0,10 a +0,25).",
      "Tope rural: las señales débiles aportan como máximo 0,10 sin indicios fuertes.",
      "Salvaguardas de equidad que descuentan riesgo en casos rurales y estacionales.",
      "Recarga en caliente (Hot-Reload) del YAML validado contra esquema.",
    ],
    fragmentLabel: "Regla de ejemplo · knowledge/reglas.yaml",
    fragment: `- id: R-WEAK-06
  categoria: debil
  senal: celular_prepago
  condicion: "SI celular_prepago == true"
  peso: 0.03
  tope_rural: 0.03
  justificacion: "Celular prepago: habitual en veredas
    sin cobertura pospago; no implica fraude."`,
    icon: "checklist",
    footerLeft: "Inspeccionar",
    footerRight: "YAML / Hot-reload",
    engineStatus: "ok",
    reference: "Contrato 01",
  },
  {
    id: "nodo-bayesiano",
    zone: "B",
    title: "Red Bayesiana (pgmpy)",
    cardDescription:
      "Calcula P(fraude | evidencia) partiendo de la tasa base y ajustándola con el peso (LR) de cada señal observada.",
    description:
      "Grafo de 26 variables: la zona, el tipo de negocio y la estacionalidad; el fraude (que no se observa) y sus 22 evidencias (indicios fuertes, inconsistencias financieras y señales débiles). Parte de la tasa de fraude de la zona y la ajusta con cada evidencia; las señales habituales del campo pesan casi 1 y no cambian el resultado.",
    features: [
      `Tasa base: ${pct(metrics.bayes.prior_rural, 2)} rural y ${pct(metrics.bayes.prior_urbana, 2)} urbana (casi iguales).`,
      "Probabilidades estimadas de los datos con suavizado de Laplace.",
      "Inferencia exacta con eliminación de variables, en menos de 1 segundo.",
      "Cada probabilidad es auditable en knowledge/red_bayesiana_cpds.json.",
    ],
    fragmentLabel: "Formulación bayesiana",
    fragment: `odds previos = P(F) / (1 − P(F))

LR(señal) = P(señal | F, zona) / P(señal | ¬F, zona)

odds final = odds previos × LR₁ × … × LRₙ
P(F | evidencia) = odds final / (1 + odds final)

Ejemplos (rural): factura falsa LR ≈ ${num(
      metrics.bayes.likelihood_ratios.find((r) => r.signal === "factura_falsa")?.lr_rural ?? 0,
      0,
    )} · celular prepago LR ≈ ${num(
      metrics.bayes.likelihood_ratios.find((r) => r.signal === "celular_prepago")?.lr_rural ?? 0,
      2,
    )}`,
    icon: "share",
    footerLeft: "Probabilístico",
    footerRight: "pgmpy",
    engineStatus: "ok",
    reference: "Contrato 01",
  },
  {
    id: "nodo-ml",
    zone: "B",
    title: "Modelo ML (XGBoost + SHAP)",
    cardDescription:
      "150 árboles de gradient boosting con probabilidades calibradas. SHAP explica cada predicción.",
    description:
      "Clasificador XGBoost entrenado con el dataset sintético (≈ 3,4 % de fraude). Cada árbol corrige los errores de los anteriores; la suma de sus hojas se convierte en probabilidad y se calibra para que sea confiable. No usa zona, género ni pertenencia étnica, ni la cuota o la carga financiera.",
    features: [
      "150 árboles, profundidad 4, tasa de aprendizaje 0,05; más peso a los fraudes (scale_pos_weight 10).",
      "Calibración sigmoide (Platt) con validación cruzada de 5 particiones.",
      "Excluye variables protegidas: solo se usan para auditar la equidad.",
      "SHAP TreeExplainer: contribución de cada variable a cada predicción.",
    ],
    fragmentLabel: "Pipeline de entrenamiento (ml_model.py)",
    fragment: `XGBClassifier(
    n_estimators=150, max_depth=4,
    learning_rate=0.05, subsample=0.8,
    colsample_bytree=0.8, scale_pos_weight=10,
)
CalibratedClassifierCV(method="sigmoid", cv=5)

explainer = shap.TreeExplainer(xgb)
contribuciones = explainer.shap_values(fila)`,
    icon: "psychology",
    footerLeft: "SHAP Values",
    footerRight: "XGBoost",
    engineStatus: "ok",
    reference: "Contrato 01",
  },

  /* ------------------------------------------------------------------ */
  /* Zona C · Conocimiento y Ética                                       */
  /* ------------------------------------------------------------------ */
  {
    id: "nodo-base-conocimiento",
    zone: "C",
    title: "Base de Conocimientos",
    cardDescription:
      "Matriz de adquisición, ontología del dominio, reglas YAML validadas y tablas de la red bayesiana en /knowledge.",
    description:
      "Todo el conocimiento del sistema separado del código que lo ejecuta: la matriz de adquisición (de dónde sale cada señal y su explicación rural), la ontología de conceptos, las reglas con su esquema y las probabilidades de la red bayesiana.",
    features: [
      "Matriz de adquisición con fuente, técnica y nivel de confianza de cada señal.",
      "Ontología en JSON: Solicitante, Negocio, Señal, Regla, Alerta y Decisión.",
      "Reglas validadas contra un esquema JSON antes de cargarse.",
      "Cada cambio queda versionado en Git y registrado en la bitácora.",
    ],
    fragmentLabel: "Ontología del dominio · knowledge/ontologia.json",
    fragment: `"Solicitante": {
  "atributos": ["edad_solicitante", "genero",
                "pertenencia_etnica", "tipo_zona"],
  "relaciones": [
    { "relacion": "solicita", "destino": "SolicitudCredito" },
    { "relacion": "reside_en", "destino": "Zona" }
  ]
},
"Negocio": {
  "atributos": ["tipo_negocio", "es_estacional",
                "antiguedad_negocio_meses"]
}`,
    icon: "menu_book",
    badge: "/knowledge",
    footerLeft: "Inspeccionar",
    footerRight: "YAML · JSON",
    reference: "Contrato 01",
  },
  {
    id: "nodo-etica",
    zone: "C",
    title: "Módulo de Ética y Equidad",
    cardDescription:
      "Falsos positivos por zona, género y etnia con intervalos de confianza; paridad demográfica y Equalized Odds con fairlearn.",
    description:
      "Audita si el sistema trata igual a los grupos protegidos. Calcula la tasa de falsos positivos por zona, género y pertenencia étnica con intervalos de confianza de Wilson, la paridad demográfica y Equalized Odds con fairlearn, y sugiere ajustes de umbral (que solo se aplican con registro en la bitácora).",
    features: [
      "Tasa de falsos positivos por grupo con intervalos de confianza de Wilson.",
      "Regla del 80 %: razón de tasas de alerta rural/urbana entre 0,80 y 1,25.",
      "Paridad demográfica y Equalized Odds con fairlearn.",
      "Reporte de auditoría exportado en fairness/reporte_auditoria.md.",
    ],
    fragmentLabel: "Clasificación de Variables Protegidas",
    fragment: `Variable            | Clasificación      | Uso modelo | Uso auditoría
────────────────────|────────────────────|────────────|──────────────
tipo_zona           | proxy potencial    | No (ML)    | Sí (FPR rural vs urbana)
genero              | sensible           | No         | Sí (FPR por género)
pertenencia_etnica  | sensible           | No         | Sí (FPR campesino/indígena)
es_estacional       | proxy potencial    | Sí (neutro)| Sí (auditoría estacional)`,
    icon: "balance",
    badge: "Equidad",
    footerLeft: "Inspeccionar",
    footerRight: "fairlearn",
    reference: "Contrato 01",
  },
  {
    id: "nodo-dataset",
    zone: "C",
    title: "Dataset Sintético",
    cardDescription: `${metrics.dataset.n_total.toLocaleString("es-CO")} solicitudes sintéticas con semilla fija (${pct(metrics.dataset.fraud_rate, 1)} de fraude). Split estratificado por fraude y zona.`,
    description:
      "Datos generados por programa, sin ningún dato de asociados reales (Ley 1581 de 2012). La semilla fija (42) hace que se puedan reproducir. Los legítimos piden montos acordes a su ingreso; el fraude sigue patrones conocidos (ingreso inflado, negocio recién creado, monto cercano al máximo). Incluye una versión de control sin el sesgo rural inyectado.",
    features: [
      "Tasa de fraude similar en zona rural y urbana (HU-07).",
      "Señales débiles más frecuentes en rurales legítimos, a propósito, para medir el sesgo.",
      "Partición 70/15/15 estratificada por fraude × zona.",
      "Se reconstruye con backend/scripts/bootstrap.py.",
    ],
    fragmentLabel: "Generación (backend/app/data/generator.py)",
    fragment: `GeneratorConfig(n_records=15000, fraud_rate=0.035, seed=42)

legítimo: monto = valor presente de una cuota
          del 8–38 % del ingreso (12 % sobreendeudado)
fraude:   ingreso inflado ×4–9 (55 %),
          negocio de 1–5 meses (45 %),
          monto cercano al máximo del producto (60 %)`,
    icon: "database",
    badge: "Sintético",
    footerLeft: "Inspeccionar",
    footerRight: "Seed 42",
    reference: "Contrato 01",
  },
];
