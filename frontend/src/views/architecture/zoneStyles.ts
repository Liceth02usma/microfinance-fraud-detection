/**
 * Estilos por zona del mapa de arquitectura.
 *
 * Usan la misma paleta que el resto del sitio: Zona A en azul de confianza
 * (`trust-blue`, el color de auditoría y explicabilidad), Zona B en el verde
 * institucional (`primary-container`, el núcleo del sistema) y Zona C en los
 * tonos tierra (`earth-*`, conocimiento y ética, como en la portada).
 */
export type ZoneKey = "A" | "B" | "C";

export interface ZoneStyles {
  /** Borde de la tarjeta contenedora de la zona. */
  border: string;
  /** Badge con la letra de la zona. */
  badge: string;
  /** Color del título de la zona. */
  title: string;
  /** Pastilla de la leyenda del encabezado. */
  legend: string;
  /** Punto de color de la leyenda. */
  legendDot: string;
  /** Borde al pasar el cursor sobre un nodo. */
  hoverBorder: string;
  /** Borde + anillo del nodo seleccionado. */
  active: string;
  /** Caja de icono del nodo. */
  iconBox: string;
  /** Texto del enlace/etiqueta del pie del nodo. */
  footer: string;
}

export const ZONE_STYLES: Record<ZoneKey, ZoneStyles> = {
  A: {
    border: "border-trust-blue/25",
    badge: "bg-trust-blue/10 text-trust-blue",
    title: "text-trust-blue",
    legend: "border-trust-blue/20 bg-trust-blue/10 text-trust-blue",
    legendDot: "bg-trust-blue",
    hoverBorder: "hover:border-trust-blue",
    active: "border-trust-blue shadow-[0_0_0_2px_#0284c7,0_8px_20px_-4px_rgba(2,132,199,0.2)]",
    iconBox: "bg-trust-blue/10 text-trust-blue",
    footer: "text-trust-blue",
  },
  B: {
    border: "border-primary-container/25",
    badge: "bg-brand-soft text-primary-container",
    title: "text-primary-container",
    legend: "border-primary-container/20 bg-brand-soft text-primary-container",
    legendDot: "bg-primary-container",
    hoverBorder: "hover:border-primary-container",
    active:
      "border-primary-container shadow-[0_0_0_2px_#15573f,0_8px_20px_-4px_rgba(21,87,63,0.22)]",
    iconBox: "bg-brand-soft text-primary-container",
    footer: "text-primary-container",
  },
  C: {
    border: "border-earth-main/25",
    badge: "bg-earth-soft text-earth-dark",
    title: "text-earth-dark",
    legend: "border-earth-main/20 bg-earth-soft text-earth-dark",
    legendDot: "bg-earth-main",
    hoverBorder: "hover:border-earth-main",
    active: "border-earth-main shadow-[0_0_0_2px_#8c5a3c,0_8px_20px_-4px_rgba(140,90,60,0.22)]",
    iconBox: "bg-earth-soft text-earth-dark",
    footer: "text-earth-dark",
  },
};
