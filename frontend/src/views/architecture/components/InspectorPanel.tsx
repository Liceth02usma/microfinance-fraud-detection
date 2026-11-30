import { useState } from "react";
import { MaterialIcon } from "../../../components/MaterialIcon";
import type { ArchitectureNode } from "../data/architecture";
import { architectureNodes, zones } from "../data/architecture";
import { ZONE_STYLES } from "../zoneStyles";

export interface InspectorPanelProps {
  /** Nodo seleccionado; `null` muestra el estado vacío (contrato 01 §3.2). */
  node: ArchitectureNode | null;
}

/**
 * Panel inspector lateral (sticky) del mapa de arquitectura.
 *
 * Estado inicial: «Haz clic en cualquier módulo…». Al seleccionar un nodo
 * muestra badge de zona, descripción, características, fragmento representativo
 * con botón de copiar y la referencia del nodo.
 */
export function InspectorPanel({ node }: InspectorPanelProps): JSX.Element {
  return (
    <aside
      aria-label="Panel de inspección contextual"
      className="flex flex-col rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-5 shadow-elevation-sm"
    >
      <div className="flex items-center justify-between border-b border-outline-variant/40 pb-3">
        <div className="flex items-center gap-2">
          <MaterialIcon name="memory" className="text-[18px]! text-primary-container" />
          <span className="font-label-lg text-[15px] font-semibold text-on-surface">
            Detalle del componente
          </span>
        </div>
        <InspectorHeaderBadge node={node} />
      </div>

      {node ? <NodeDetail node={node} /> : <EmptyState />}
    </aside>
  );
}

function InspectorHeaderBadge({ node }: { node: ArchitectureNode | null }): JSX.Element {
  if (!node) {
    return (
      <span className="rounded-full bg-surface-container-low px-2.5 py-0.5 font-label-md text-[12px] font-medium text-on-surface-variant">
        Sin selección
      </span>
    );
  }

  const zone = zones.find((item) => item.key === node.zone);
  const styles = ZONE_STYLES[node.zone];

  return (
    <span
      className={`rounded px-2 py-0.5 font-metric-data text-[10px] font-bold uppercase ${styles.badge}`}
    >
      {zone?.letter ?? ""}
    </span>
  );
}

function EmptyState(): JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-primary-container">
        <MaterialIcon name="touch_app" className="text-lg!" />
      </span>
      <h4 className="font-label-lg text-[16px] font-semibold text-on-surface">
        Ningún módulo seleccionado
      </h4>
      <p className="mt-1 max-w-xs font-body-sm text-[14px] leading-relaxed text-on-surface-variant">
        Haz clic en cualquier módulo del diagrama para explorar sus especificaciones.
      </p>
      <div className="mt-4 flex w-full flex-col gap-1.5 border-t border-outline-variant/30 pt-4 text-left font-label-md text-[13px] text-on-surface-variant">
        {zones.map((zone) => {
          const count = architectureNodes.filter((item) => item.zone === zone.key).length;

          return (
            <div key={zone.key} className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${ZONE_STYLES[zone.key].legendDot}`} />
              <span>
                {count} módulos en Zona {zone.letter}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function NodeDetail({ node }: { node: ArchitectureNode }): JSX.Element {
  const [copied, setCopied] = useState(false);
  const styles = ZONE_STYLES[node.zone];
  const zone = zones.find((item) => item.key === node.zone);

  const handleCopy = (): void => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(node.fragment).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 font-label-md text-[12px] font-semibold ${styles.badge}`}
          >
            Zona {zone?.letter} · {zone?.shortName}
          </span>
          {node.engineStatus ? (
            <span
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-metric-data text-[10px] font-semibold ${
                node.engineStatus === "ok"
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border border-amber-200 bg-amber-50 text-amber-700"
              }`}
            >
              <MaterialIcon
                name={node.engineStatus === "ok" ? "check_circle" : "warning"}
                className="text-[9px]!"
              />
              Motor: {node.engineStatus}
            </span>
          ) : null}
        </div>
        <h3 className="mt-2 font-display text-[20px] font-bold tracking-tight text-on-surface">
          {node.title}
        </h3>
        <p className="mt-1.5 font-body-sm text-[14px] leading-relaxed text-on-surface-variant">
          {node.description}
        </p>
      </div>

      <div className="rounded-xl bg-brand-soft p-4">
        <h4 className="mb-2 flex items-center gap-1.5 font-label-lg text-[14px] font-semibold text-primary">
          <MaterialIcon name="checklist" className="text-[16px]! text-primary-container" />
          Características clave
        </h4>
        <ul className="space-y-2 font-body-sm text-[14px] text-on-surface-variant">
          {node.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2">
              <MaterialIcon
                name="check"
                className="mt-0.5 shrink-0 text-[14px]! text-primary-container"
              />
              <span className="leading-snug">{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      {node.id === "nodo-bayesiano" ? (
        <a
          href="#red-bayesiana"
          className="inline-flex items-center gap-1.5 self-start rounded-lg bg-primary-container px-4 py-2 font-label-lg text-[14px] font-semibold text-on-primary hover:bg-brand-light"
        >
          <MaterialIcon name="school" className="text-[18px]!" />
          Ver la explicación paso a paso
        </a>
      ) : null}

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <h4 className="flex items-center gap-1.5 font-label-lg text-[14px] font-semibold text-on-surface">
            <MaterialIcon name="code" className="text-[16px]! text-on-surface-variant" />
            {node.fragmentLabel}
          </h4>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 font-label-md text-[12px] text-on-surface-variant transition-colors hover:text-primary"
          >
            <MaterialIcon name={copied ? "check" : "content_copy"} className="text-[12px]!" />
            {copied ? "Copiado" : "Copiar"}
          </button>
        </div>
        <pre className="max-h-72 overflow-x-auto rounded-lg bg-brand-dark p-4 font-metric-data text-[12px] leading-relaxed whitespace-pre text-primary-fixed">
          {node.fragment}
        </pre>
      </div>

      <div className="flex items-center justify-between border-t border-outline-variant/30 pt-2 font-metric-data text-[12px] text-outline">
        <span>ID: {node.id}</span>
        <span>{node.reference}</span>
      </div>
    </div>
  );
}
