import type { EvaluationResponse } from "../../api/types/evaluation.types";
import { MaterialIcon } from "../../components/MaterialIcon";

const NIVEL = {
  adecuada: {
    label: "Adecuada",
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    bar: "bg-emerald-600",
  },
  ajustada: {
    label: "Ajustada",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    bar: "bg-amber-500",
  },
  insuficiente: {
    label: "Insuficiente",
    badge: "bg-rose-50 text-rose-800 border-rose-200",
    bar: "bg-rose-600",
  },
} as const;

function money(value: number): string {
  return "$ " + Math.round(value).toLocaleString("es-CO");
}

/**
 * Capacidad de pago: dimensión aparte del fraude. Muestra la cuota estimada,
 * qué parte del ingreso se lleva y, si no alcanza, un monto o plazo viable.
 */
export default function CapacityCard({ result }: { result: EvaluationResponse }) {
  const cap = result.capacidad_pago;
  const cfg = NIVEL[cap.nivel];
  // Escala visual hasta 60 % de carga (por encima ya es claramente inviable).
  const ratio = Math.min(1, cap.carga_financiera / 0.6);

  return (
    <div className="rounded-lg border border-slate-200 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
          <MaterialIcon name="account_balance_wallet" className="text-[18px] text-coop-forest" />
          Capacidad de pago
        </span>
        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.badge}`}>
          {cfg.label}
        </span>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-slate-500">Cuota mensual estimada</dt>
          <dd className="font-semibold tabular-nums text-slate-900">{money(cap.cuota_estimada)}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Parte del ingreso</dt>
          <dd className="font-semibold tabular-nums text-slate-900">
            {(cap.carga_financiera * 100).toFixed(0)} %
          </dd>
        </div>
      </dl>
      <div
        className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
        role="meter"
        aria-label="Carga financiera"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(cap.carga_financiera * 100)}
      >
        <div className={`h-1.5 rounded-full ${cfg.bar}`} style={{ width: `${ratio * 100}%` }} />
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-600">{cap.mensaje}</p>
      <p className="mt-1 text-[11px] text-slate-500">
        Tasa supuesta {(cap.tasa_mensual * 100).toFixed(2)} % mensual · cuota fija.
      </p>
    </div>
  );
}
