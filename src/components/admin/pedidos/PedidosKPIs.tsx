import { useMemo } from "react";
import { formatBRL } from "@/lib/format";
import { usePedidoTick } from "@/hooks/usePedidoTick";
import type { PedidoRow } from "@/components/admin/PedidoModal";

const ATRASO_MIN = 15;
const EM_ANDAMENTO = new Set(["novo", "preparo"]);

export function PedidosKPIs({ pedidos }: { pedidos: PedidoRow[] }) {
  const now = usePedidoTick();

  const stats = useMemo(() => {
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const t0 = hoje.getTime();

    let emAndamento = 0;
    let atrasados = 0;
    let faturamentoDia = 0;
    let ticketCount = 0;
    let ticketSum = 0;

    for (const p of pedidos) {
      const ts = new Date(p.criado_em).getTime();
      const min = Math.floor((now - ts) / 60_000);

      if (EM_ANDAMENTO.has(p.status)) {
        emAndamento++;
        if (min > ATRASO_MIN) atrasados++;
      }
      if (ts >= t0 && p.status !== "cancelado") {
        faturamentoDia += Number(p.total) || 0;
        ticketSum += Number(p.total) || 0;
        ticketCount++;
      }
    }

    return {
      emAndamento,
      atrasados,
      faturamentoDia,
      ticketMedio: ticketCount > 0 ? ticketSum / ticketCount : 0,
    };
  }, [pedidos, now]);

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <Kpi label="Em andamento" value={String(stats.emAndamento)} />
      <Kpi
        label="Atrasados"
        value={String(stats.atrasados)}
        tone={stats.atrasados > 0 ? "danger" : "default"}
        alert={stats.atrasados > 0}
        live
      />
      <Kpi label="Ticket médio" value={formatBRL(stats.ticketMedio)} />
      <Kpi label="Faturamento hoje" value={formatBRL(stats.faturamentoDia)} />
    </div>
  );
}

function Kpi({
  label,
  value,
  tone = "default",
  alert = false,
  live = false,
}: {
  label: string;
  value: string;
  tone?: "default" | "danger";
  alert?: boolean;
  live?: boolean;
}) {
  return (
    <div
      className="relative bg-surface rounded-2xl px-6 py-5 shadow-warm-sm flex flex-col gap-4 min-h-[128px]"
      aria-live={live ? "polite" : undefined}
    >
      <div className="flex items-start justify-between">
        <span className="eyebrow">{label}</span>
        {alert && (
          <span
            aria-hidden
            className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-danger-50 text-danger-600"
          >
            <span className="block w-1.5 h-1.5 rounded-full bg-danger-600" />
          </span>
        )}
      </div>
      <span
        className={[
          "font-display font-bold leading-none tracking-tight tabular",
          "text-[clamp(40px,4.4vw,64px)]",
          tone === "danger" ? "text-danger-600" : "text-fg-1",
        ].join(" ")}
      >
        {value}
      </span>
    </div>
  );
}
