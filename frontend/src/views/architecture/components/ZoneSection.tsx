import { MaterialIcon } from "../../../components/MaterialIcon";
import type { ArchitectureNode, ZoneDefinition } from "../data/architecture";
import { ZONE_STYLES } from "../zoneStyles";
import { NodeCard } from "./NodeCard";

export interface ZoneSectionProps {
  zone: ZoneDefinition;
  nodes: ArchitectureNode[];
  activeNodeId: string | null;
  onSelect: (nodeId: string) => void;
}

/**
 * Contenedor de una zona del mapa (borde, banner y grilla de nodos).
 *
 * La zona B renderiza el nodo destacado (Motor Híbrido) a ancho completo y el
 * resto de los motores en tres columnas, como en el diseño original.
 */
export function ZoneSection({
  zone,
  nodes,
  activeNodeId,
  onSelect,
}: ZoneSectionProps): JSX.Element {
  const styles = ZONE_STYLES[zone.key];
  const featured = nodes.filter((node) => node.featured);
  const regular = nodes.filter((node) => !node.featured);

  return (
    <section
      aria-label={zone.title}
      className={`relative overflow-hidden rounded-2xl border bg-surface-container-lowest p-5 shadow-elevation-sm ${styles.border}`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/30 pb-3">
        <div className="flex items-center gap-2">
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-lg text-sm font-bold ${styles.badge}`}
          >
            {zone.letter}
          </span>
          <h2 className={`font-label-lg text-[15px] font-semibold ${styles.title}`}>
            {zone.title}
          </h2>
        </div>
        <span className="rounded-full border border-outline-variant/50 bg-surface px-2.5 py-0.5 font-label-md text-[12px] text-on-surface-variant">
          {zone.meta}
        </span>
      </div>

      {featured.length > 0 ? (
        <div className="mb-3.5">
          {featured.map((node) => (
            <NodeCard
              key={node.id}
              node={node}
              isActive={activeNodeId === node.id}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : null}

      <div
        className={`grid grid-cols-1 gap-3 ${
          regular.length > 2 ? "md:grid-cols-3" : "md:grid-cols-2"
        }`}
      >
        {regular.map((node) => (
          <NodeCard
            key={node.id}
            node={node}
            isActive={activeNodeId === node.id}
            onSelect={onSelect}
          />
        ))}
      </div>
    </section>
  );
}

export interface ZoneConnectorProps {
  startLabel: string;
  middleLabel: string;
  fromZone: ZoneDefinition["key"];
  toZone: ZoneDefinition["key"];
  /** Icono de la flecha de ida (diseño: `arrow_downward`, o `arrow_back`). */
  startIcon?: string;
}

/** Pastilla con flechas que enlaza dos zonas del mapa (etiqueta obligatoria). */
export function ZoneConnector({
  startLabel,
  middleLabel,
  fromZone,
  toZone,
  startIcon = "arrow_downward",
}: ZoneConnectorProps): JSX.Element {
  const fromStyles = ZONE_STYLES[fromZone];
  const toStyles = ZONE_STYLES[toZone];

  return (
    <div className="flex items-center justify-center">
      <div className="inline-flex items-center gap-2 rounded-full border border-outline-variant/50 bg-surface-container-lowest px-4 py-1.5 font-label-md text-[13px] text-on-surface-variant shadow-elevation-sm">
        <span className={`font-semibold ${fromStyles.title}`}>{startLabel}</span>
        <MaterialIcon name={startIcon} className="text-[14px]! text-outline" />
        <span>{middleLabel}</span>
        <MaterialIcon name="arrow_upward" className={`text-[14px]! ${toStyles.title}`} />
      </div>
    </div>
  );
}
