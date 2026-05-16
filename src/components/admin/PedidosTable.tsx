import { useState } from "react";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";
import { formatBRL } from "@/lib/format";
import { modoLabel, nextStatus, pagamentoStyle, STATUS_LABEL, STATUS_STYLE } from "@/lib/pedidos";
import { avancarStatus } from "@/modules/pedidos";
import type { ApplyOptimistic } from "@/modules/pedidos/hooks/usePedidos";
import { StatusBadge } from "./StatusBadge";
import { PedidoTimer } from "./pedidos/PedidoTimer";
import { usePedidoTick } from "@/hooks/usePedidoTick";
import type { PedidoRow } from "./PedidoModal";

function horaCurta(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export function PedidosTable({
  pedidos,
  itensCount,
  applyOptimistic,
  onSelect,
  emptyLabel = "Nenhum pedido encontrado.",
}: {
  pedidos: PedidoRow[];
  itensCount?: Record<string, number>;
  applyOptimistic: ApplyOptimistic;
  /** Quando fornecido, click na linha delega a seleção (Drawer). */
  onSelect?: (p: PedidoRow) => void;
  emptyLabel?: string;
}) {
  const now = usePedidoTick();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_, setTick] = useState(0);

  if (pedidos.length === 0) {
    return <div className="text-sm text-fg-3 py-8 text-center">{emptyLabel}</div>;
  }

  async function avancar(e: React.MouseEvent, p: PedidoRow) {
    e.stopPropagation();
    const proximo = nextStatus(p.status);
    if (!proximo) return;

    const rollback = applyOptimistic(p.id, { status: proximo });
    toast.success(`#${p.numero} → ${STATUS_LABEL[proximo]}`);

    const r = await avancarStatus(p.id, p.status);
    if (!r.ok) {
      rollback();
      setTick((t) => t + 1);
      toast.error("Não foi possível avançar");
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-surface shadow-warm-sm">
      <table className="w-full text-sm">
        <thead className="bg-tinta-25">
          <tr>
            <Th>Pedido</Th>
            <Th>Mesa / Origem</Th>
            <Th>Itens</Th>
            <Th right>Total</Th>
            <Th>Pagamento</Th>
            <Th>Status</Th>
            <Th>Tempo</Th>
            <Th right>Hora</Th>
            <th className="w-12" aria-hidden />
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {pedidos.map((p) => {
            const pag = pagamentoStyle(p.forma_pagamento);
            const s = STATUS_STYLE[p.status] ?? STATUS_STYLE.novo;
            const proximo = nextStatus(p.status);
            const paused = p.status === "finalizado" || p.status === "cancelado";
            const min = Math.floor((now - new Date(p.criado_em).getTime()) / 60_000);
            const atrasada = !paused && min > 15;
            return (
              <tr
                key={p.id}
                onClick={() => onSelect?.(p)}
                className={[
                  "group cursor-pointer transition-colors",
                  atrasada ? "bg-danger-50/40 hover:bg-danger-50/60" : "hover:bg-tinta-25",
                ].join(" ")}
              >
                <Td className="relative font-mono tabular pl-5">
                  <span className={`absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full ${s.strip}`} aria-hidden />
                  #{p.numero}
                </Td>
                <Td>{p.mesa_numero ? `Mesa ${p.mesa_numero}` : modoLabel(p.modo)}</Td>
                <Td className="text-fg-3">{itensCount?.[p.id] ?? "—"}</Td>
                <Td right className="font-display font-bold tabular">{formatBRL(p.total)}</Td>
                <Td>
                  <span className={`${pag.bg} ${pag.fg} px-2 h-5 inline-flex items-center rounded-full text-[10px] font-semibold uppercase tracking-wider`}>
                    {pag.label}
                  </span>
                </Td>
                <Td><StatusBadge status={p.status} /></Td>
                <Td><PedidoTimer criadoEm={p.criado_em} paused={paused} /></Td>
                <Td right className="font-mono tabular text-fg-3">{horaCurta(p.criado_em)}</Td>
                <Td>
                  {proximo && (
                    <button
                      type="button"
                      onClick={(e) => avancar(e, p)}
                      aria-label={`Avançar para ${STATUS_LABEL[proximo]}`}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-fg-3 opacity-0 group-hover:opacity-100 hover:bg-brasa hover:text-brasa-foreground transition-all"
                    >
                      <ArrowRight className="w-4 h-4" strokeWidth={2.5} />
                    </button>
                  )}
                </Td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Th({ children, right }: { children: React.ReactNode; right?: boolean }) {
  return (
    <th className={`px-4 py-3 text-[11px] uppercase tracking-wider text-fg-3 font-semibold ${right ? "text-right" : "text-left"}`}>{children}</th>
  );
}

function Td({ children, right, className = "" }: { children: React.ReactNode; right?: boolean; className?: string }) {
  return (
    <td className={`px-4 py-3.5 ${right ? "text-right" : "text-left"} ${className}`}>{children}</td>
  );
}
