import { useState } from "react";
import { MaterialIcon } from "../../components/MaterialIcon";
import { BayesExplainer } from "./components/BayesExplainer";
import { InspectorPanel } from "./components/InspectorPanel";
import { ZoneConnector, ZoneSection } from "./components/ZoneSection";
import { architectureNodes, connectors, zones } from "./data/architecture";
import { ZONE_STYLES } from "./zoneStyles";

/**
 * Vista «Arquitectura del sistema» (ruta `/arquitectura`).
 *
 * Mapa con tres zonas y nueve nodos (8/12) e inspector sticky (4/12), seguido
 * de la explicación de la red bayesiana. Sigue el lenguaje visual de la
 * portada: encabezado con antetítulo, tarjetas redondeadas y paleta
 * institucional (verde, tierra y azul de confianza).
 *
 * Interacciones: clic en un nodo lo selecciona; clic en el mismo nodo vuelve
 * al estado vacío.
 */
export function ArchitectureMapView(): JSX.Element {
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);

  const activeNode = architectureNodes.find((node) => node.id === activeNodeId) ?? null;

  const handleSelect = (nodeId: string): void => {
    setActiveNodeId((previous) => (previous === nodeId ? null : nodeId));
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-6 py-12 lg:px-12">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <p className="mb-2 font-label-md font-semibold uppercase tracking-wider text-brand-light">
            Arquitectura del sistema
          </p>
          <h1 className="font-display text-headline-lg-mobile font-bold tracking-tight text-on-surface lg:text-[36px] lg:leading-[44px]">
            Cómo está construido el analizador
          </h1>
          <p className="mt-3 font-body-lg text-body-lg leading-relaxed text-on-surface-variant">
            Nueve componentes en tres zonas: lo que usa el analista, el núcleo que razona y la base
            de conocimiento y ética que lo gobierna. Selecciona un componente para ver qué hace y
            cómo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          {zones.map((zone) => {
            const styles = ZONE_STYLES[zone.key];

            return (
              <span
                key={zone.key}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium ${styles.legend}`}
              >
                <span className={`h-2 w-2 rounded-full ${styles.legendDot}`} />
                {zone.legendLabel}
              </span>
            );
          })}
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-8">
          <ZoneSection
            zone={zones[0]}
            nodes={architectureNodes.filter((node) => node.zone === zones[0].key)}
            activeNodeId={activeNodeId}
            onSelect={handleSelect}
          />
          <ZoneConnector
            startLabel={connectors[0].startLabel}
            middleLabel={connectors[0].middleLabel}
            fromZone={connectors[0].from}
            toZone={connectors[0].to}
          />
          <ZoneSection
            zone={zones[1]}
            nodes={architectureNodes.filter((node) => node.zone === zones[1].key)}
            activeNodeId={activeNodeId}
            onSelect={handleSelect}
          />
          <ZoneConnector
            startLabel={connectors[1].startLabel}
            middleLabel={connectors[1].middleLabel}
            fromZone={connectors[1].from}
            toZone={connectors[1].to}
            startIcon="arrow_back"
          />
          <ZoneSection
            zone={zones[2]}
            nodes={architectureNodes.filter((node) => node.zone === zones[2].key)}
            activeNodeId={activeNodeId}
            onSelect={handleSelect}
          />
        </div>

        <div className="lg:sticky lg:top-24 lg:col-span-4">
          <InspectorPanel node={activeNode} />
        </div>
      </div>

      <a
        href="#red-bayesiana"
        className="inline-flex items-center gap-2 self-start font-label-lg text-[15px] font-semibold text-primary hover:underline"
      >
        <MaterialIcon name="south" className="text-[20px]!" />
        Cómo razona la red bayesiana, paso a paso
      </a>

      <BayesExplainer />
    </div>
  );
}
