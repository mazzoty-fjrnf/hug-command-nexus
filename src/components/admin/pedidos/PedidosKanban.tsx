import { MoreHorizontal } from "lucide-react";
import { STATUS_LABEL, STATUS_STYLE } from "@/lib/pedidos";
import type { PedidoRow } from "@/components/admin/PedidoModal";
import type { ApplyOptimistic } from "@/modules/pedidos/hooks/usePedidos";
import { PedidoCard } from "./PedidoCard";

const COLUMNS = ["novo", "preparo", "pronto", "finalizado"] as const;

export function PedidosKanban({
  pedidos,
  itensCount,
  novosIds,
  onSelect,
  applyOptimistic,
}: {
  pedidos: PedidoRow[];
  itensCount?: Record<string, number>;
  novosIds?: Set<string>;
  onSelect: (p: PedidoRow) => void;
  applyOptimistic: ApplyOptimistic;
}) {
  const grouped = COLUMNS.reduce<Record<string, PedidoRow[]>>((acc, st) => {
    acc[st] = pedidos.filter((p) => p.status === st);
    return acc;
  }, {});

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {COLUMNS.map((st) => {
        const list = grouped[st];
        const s = STATUS_STYLE[st];
        return (
          <section
            key={st}
            className="bg-surface rounded-2xl p-3 min-h-[180px] flex flex-col gap-2 shadow-warm-sm"
            aria-label={`Coluna ${STATUS_LABEL[st]}`}
          >
            <header className="flex items-center justify-between px-2 py-1.5">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${s.dot}`} aria-hidden />
                <span className="eyebrow">{STATUS_LABEL[st]}</span>
                <span className="text-fg-3 text-xs">·</span>
                <span className="font-mono tabular text-xs text-fg-2 font-semibold">{list.length}</span>
              </div>
              <button
                type="button"
                aria-label="Mais opções"
                className="w-7 h-7 inline-flex items-center justify-center rounded-md text-fg-3 hover:text-fg-1 hover:bg-tinta-50"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </header>
            <div className="flex flex-col gap-2 max-h-[calc(100vh-360px)] overflow-y-auto pr-0.5">
              {list.length === 0 ? (
                <div className="text-xs text-fg-3 py-6 text-center">Sem pedidos</div>
              ) : (
                list.map((p) => (
                  <PedidoCard
                    key={p.id}
                    pedido={p}
                    itensCount={itensCount?.[p.id]}
                    novoBadge={novosIds?.has(p.id)}
                    onSelect={onSelect}
                    applyOptimistic={applyOptimistic}
                  />
                ))
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
