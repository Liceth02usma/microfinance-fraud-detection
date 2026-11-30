/**
 * Contenido estático compartido: navegación, barra flotante y pie de página.
 * El contenido de la portada vive en `home.ts`.
 *
 * Todo el copy está en español (documentación/contenido) y los identificadores
 * en inglés (código), según las convenciones del repositorio.
 */

import { metrics } from "../../../data/metrics";

/** Enlaces principales del encabezado (rutas propias del enrutador). */
export interface NavLink {
  label: string;
  href: string;
}

export const primaryNavLinks: NavLink[] = [
  { label: "Analizador de fraude", href: "/analizador" },
  { label: "Valoraciones", href: "/valoraciones" },
  { label: "Arquitectura", href: "/arquitectura" },
  { label: "Componentes y roles", href: "/roles" },
];

/** Ruta del artículo científico (informe del proyecto). */
export const ARTICLE_PATH = "/articulo";

/** Ruta del analizador de fraude (antes «simulador»). */
export const ANALYZER_PATH = "/analizador";

/** Barra flotante inferior (aparece al superar el umbral de scroll). */
export const stickyBar = {
  title: "Sistema Híbrido de Evaluación de Riesgo de Fraude — CrediConfianza",
  subtitle: "| Valles Templados & San Juan de la Vega",
  ctaLabel: "Ir al analizador de fraude",
  ctaHref: "/analizador",
  /** Píxels de desplazamiento tras los que se muestra (diseño original). */
  scrollThreshold: 450,
} as const;

/** Columnas informativas del pie de página. */
export interface FooterItem {
  label: string;
  /** Ruta interna (puede incluir ancla del artículo). */
  to?: string;
}

export const footerColumns: { title: string; items: FooterItem[] }[] = [
  {
    title: "Marco Regulatorio",
    items: [
      { label: "Hábeas Data financiero · Ley 1266 de 2008", to: "/articulo#articulo-marco-legal" },
      { label: "Ley 2157 de 2021", to: "/articulo#articulo-marco-legal" },
      { label: "Protección de datos · Ley 1581 de 2012", to: "/articulo#articulo-marco-legal" },
      { label: "Política Nacional de IA · CONPES 4144", to: "/articulo#articulo-marco-legal" },
    ],
  },
  {
    title: "Gobernanza y Ética",
    items: [
      { label: "Discusión ética y paridad", to: "/articulo#articulo-discusion" },
      { label: "Reglas y desarrollo del artefacto", to: "/articulo#articulo-desarrollo" },
      { label: "Componentes y roles humanos", to: "/roles" },
      { label: "Historial de valoraciones", to: "/valoraciones" },
    ],
  },
  {
    title: "El proyecto",
    items: [
      { label: "Artículo científico (informe)", to: "/articulo" },
      { label: "Resultados y ablación", to: "/articulo#articulo-resultados" },
      { label: "Arquitectura del sistema", to: "/arquitectura" },
    ],
  },
];

export const footer = {
  brand: "CrediConfianza",
  description:
    "Prototipo académico de detección de fraude con reglas expertas, red bayesiana y aprendizaje automático, con auditoría ética. Caso de estudio ficticio.",
  location: "Ingeniería del conocimiento · 2026-2",
  copyright: "Proyecto académico. CrediConfianza es una cooperativa ficticia del enunciado.",
  version: `Modelo: ${metrics.model_version}`,
} as const;
