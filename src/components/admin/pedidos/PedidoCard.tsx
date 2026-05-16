import { toast } from "sonner";
import { ArrowRight } from "lucide-react";
import { formatBRL } from "@/lib/format";
import { modoLabel, nextStatus, pagamentoStyle, STATUS_LABEL } from "@/lib/pedidos";
import { avancarStatus } from "@/modules/pedidos";
import type { ApplyOptimistic } from "@/modules/pedidos/hooks/usePedidos";
import type { PedidoRow } from "@/components/admin/PedidoModal";
import { PedidoTimer } from "./PedidoTimer";

export function PedidoCard({
  pedido,
  itensCount,
  novoBadge,
  onSelect,
  applyOptimistic,
}: {
  pedido: PedidoRow;
  itensCount?: number;
  novoBadge?: boolean;
  onSelect: (p: PedidoRow) => void;
  applyOptimistic: ApplyOptimistic;
}) {
  const pag = pagamentoStyle(pedido.forma_pagamento);
  const proximo = nextStatus(pedido.status);
  const paused = pedido.status === "finalizado" || pedido.status === "cancelado";

  async function avancar(e: React.MouseEvent | React.KeyboardEvent) {
    e.stopPropagation();
    if (!proximo) return;

    // Optimistic: UI atualiza instantaneamente; Realtime reconcilia depois.
    const rollback = applyOptimistic(pedido.id, { status: proximo });
    toast.success(`#${pedido.numero} → ${STATUS_LABEL[proximo]}`);

    const r = await avancarStatus(pedido.id, pedido.status);
    if (!r.ok) {
      rollback();
      toast.error("Não foi possível avançar");
    }
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(pedido)}
      className="group w-full text-left bg-surface rounded-xl px-4 py-3 border border-border-subtle hover:border-tinta-900/15 hover:shadow-warm-sm hover:-translate-y-0.5 transition-all duration-200 ease-out"
    >
      {/* linha 1: numero + timer */}
      <div className="flex items-center gap-2">
        <span className="font-mono tabular text-base font-bold text-fg-1">#{pedido.numero}</span>
        <span className="ml-auto">
          <PedidoTimer criadoEm={pedido.criado_em} paused={paused} />
        </span>
      </div>

      {/* linha 2: mesa / canal */}
      <p className="mt-1 text-sm font-medium text-fg-1">
        {pedido.mesa_numero ? `Mesa ${String(pedido.mesa_numero).padStart(2, "0")}` : modoLabel(pedido.modo)}
        {pedido.cliente_nome && !pedido.mesa_numero ? ` · ${pedido.cliente_nome}` : ""}
      </p>

      {/* linha 3: itens resumo */}
      {itensCount !== undefined && itensCount > 0 && (
        <p className="text-xs text-fg-3 mt-1 truncate">
          {itensCount}× item{itensCount > 1 ? "s" : ""}
        </p>
      )}

      {/* linha 4: total + pagamento + avançar / novo badge */}
      <div className="mt-3 flex items-center gap-2">
        <span className="font-mono tabular text-sm font-semibold text-fg-1">{formatBRL(pedido.total)}</span>
        <span className={`${pag.bg} ${pag.fg} h-6 px-2 inline-flex items-center rounded-md text-[10px] font-bold uppercase tracking-wider`}>
          {pag.label}
        </span>

        {novoBadge && (
          <span className="brasa-pulse inline-flex items-center h-6 px-2 rounded-md bg-info-50 text-info-700 text-[10px] font-bold uppercase tracking-wider">
            • Novo
          </span>
        )}

        {proximo && (
          <span
            role="button"
            tabIndex={0}
            onClick={avancar}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") avancar(e); }}
            aria-label={`Avançar para ${STATUS_LABEL[proximo]}`}
            className="ml-auto h-8 w-8 inline-flex items-center justify-center rounded-lg border border-border-subtle text-fg-2 hover:text-brasa hover:border-brasa/40 transition-colors"
          >
            <ArrowRight className="w-4 h-4" strokeWidth={2.5} />
          </span>
        )}
      </div>
    </button>
  );
}
