import { MaterialIcon } from "../../../components/MaterialIcon";
import type { ArchitectureNode } from "../data/architecture";
import { ZONE_STYLES } from "../zoneStyles";

export interface NodeCardProps {
  node: ArchitectureNode;
  isActive: boolean;
  onSelect: (nodeId: string) => void;
}

/**
 * Tarjeta de nodo del mapa conceptual.
 *
 * Es un `<button>` nativo: obtiene foco, Enter/Espacio y el anillo de foco del
 * sistema sin código adicional (contrato 01 §6: `role="button"` implícito +
 * `aria-label` descriptivo + `aria-pressed` para el estado de selección).
 */
export function NodeCard({ node, isActive, onSelect }: NodeCardProps): JSX.Element {
  const styles = ZONE_STYLES[node.zone];

  const handleSelect = (): void => onSelect(node.id);

  if (node.featured) {
    return (
      <button
        type="button"
        onClick={handleSelect}
        aria-label={`Seleccionar ${node.title}`}
        aria-pressed={isActive}
        className={`node-interactive w-full cursor-pointer rounded-xl border p-5 text-left transition-all duration-200 hover:-translate-y-[2px] hover:shadow-elevation-md ${
          isActive
            ? styles.active
            : `border-primary-container/30 bg-brand-soft ${styles.hoverBorder}`
        }`}
      >
        <div className="mb-2 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary-container text-base text-on-primary shadow-elevation-sm">
              <MaterialIcon name={node.icon} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-label-lg text-[16px] font-semibold text-on-surface">
                  {node.title}
                </h3>
                {node.badge ? (
                  <span className="rounded bg-primary-container px-2 py-0.5 font-metric-data text-[11px] font-semibold text-on-primary">
                    {node.badge}
                  </span>
                ) : null}
              </div>
              <span className="font-label-md text-[13px] text-primary-container">
                Puntaje 0–100 · verde / amarillo / rojo
              </span>
            </div>
          </div>
          {node.engineStatus ? <EngineStatusBadge status={node.engineStatus} /> : null}
        </div>
        <p className="font-body-sm text-[14px] leading-relaxed text-on-surface-variant">
          {node.cardDescription}
        </p>
        <div className="mt-3 flex items-center justify-between border-t border-primary-container/20 pt-2 text-[12px]">
          <span className={`font-semibold ${styles.footer}`}>{node.footerLeft}</span>
          <span className="font-metric-data text-[11px] text-on-surface-variant">
            {node.footerRight}
          </span>
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleSelect}
      aria-label={`Seleccionar ${node.title}`}
      aria-pressed={isActive}
      className={`node-interactive relative flex h-full w-full cursor-pointer flex-col rounded-xl border bg-surface-container-lowest p-4 text-left transition-all duration-200 hover:-translate-y-[2px] hover:shadow-elevation-md ${
        isActive ? styles.active : `border-outline-variant/50 ${styles.hoverBorder}`
      }`}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-lg text-sm ${styles.iconBox}`}
        >
          <MaterialIcon name={node.icon} />
        </span>
        <div className="flex items-center gap-1.5">
          {node.badge ? (
            <span className="rounded bg-surface-container-low px-1.5 py-0.5 font-metric-data text-[11px] font-medium text-on-surface-variant">
              {node.badge}
            </span>
          ) : null}
          {node.engineStatus ? <EngineStatusBadge status={node.engineStatus} /> : null}
        </div>
      </div>
      <h3 className="font-label-lg text-[15px] font-semibold leading-tight text-on-surface">
        {node.title}
      </h3>
      <p className="mt-1.5 line-clamp-3 font-body-sm text-[13px] leading-relaxed text-on-surface-variant">
        {node.cardDescription}
      </p>
      <div className="mt-auto pt-3" />
      <div className="flex items-center justify-between border-t border-outline-variant/30 pt-2 text-[12px]">
        <span className={`font-medium ${styles.footer}`}>{node.footerLeft}</span>
        <span className="font-metric-data text-[11px] text-outline">{node.footerRight}</span>
      </div>
    </button>
  );
}

function EngineStatusBadge({ status }: { status: "ok" | "missing" }): JSX.Element {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-metric-data text-[10px] font-medium ${
        status === "ok"
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-amber-200 bg-amber-50 text-amber-700"
      }`}
    >
      <MaterialIcon name={status === "ok" ? "check_circle" : "warning"} className="text-[11px]!" />
      {status}
    </span>
  );
}
