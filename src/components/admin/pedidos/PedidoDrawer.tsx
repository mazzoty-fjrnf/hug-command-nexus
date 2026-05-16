import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, AlertTriangle, Loader2 } from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { useAdmin } from "@/contexts/AdminContext";
import { registrarAuditoria } from "@/lib/auditoria";
import { formatBRL } from "@/lib/format";
import { modoLabel, nextStatus, pagamentoStyle, STATUS_FLOW, STATUS_LABEL, STATUS_STYLE } from "@/lib/pedidos";
import { avancarStatus, cancelarPedido } from "@/modules/pedidos";
import type { ApplyOptimistic } from "@/modules/pedidos/hooks/usePedidos";
import { StatusBadge } from "@/components/admin/StatusBadge";
import type { PedidoRow } from "@/components/admin/PedidoModal";
import { PedidoTimer } from "./PedidoTimer";

type Item = {
  id: string;
  nome: string;
  quantidade: number;
  preco_unitario: number;
  subtotal: number;
  observacao: string | null;
};

export function PedidoDrawer({
  pedido,
  onClose,
  applyOptimistic,
}: {
  pedido: PedidoRow | null;
  onClose: () => void;
  applyOptimistic: ApplyOptimistic;
}) {
  const [itens, setItens] = useState<Item[] | null>(null);
  const { tenant } = useAdmin();

  useEffect(() => {
    if (!pedido) {
      setItens(null);
      return;
    }
    let cancelled = false;
    supabase
      .from("itens_pedido")
      .select("id,nome,quantidade,preco_unitario,subtotal,observacao")
      .eq("pedido_id", pedido.id)
      .then(({ data }) => {
        if (!cancelled) setItens((data as Item[]) ?? []);
      });
    return () => { cancelled = true; };
  }, [pedido?.id]);

  if (!pedido) return null;

  const proximo = nextStatus(pedido.status);
  const pag = pagamentoStyle(pedido.forma_pagamento);
  const paused = pedido.status === "finalizado" || pedido.status === "cancelado";
  const minutos = Math.floor((Date.now() - new Date(pedido.criado_em).getTime()) / 60_000);
  const atrasado = !paused && minutos > 15;
  const currentStatusIdx = STATUS_FLOW.indexOf(pedido.status as typeof STATUS_FLOW[number]);

  async function avancar() {
    if (!proximo) return;
    const p = pedido!;
    const rollback = applyOptimistic(p.id, { status: proximo });
    toast.success(`#${p.numero} → ${STATUS_LABEL[proximo]}`);
    onClose();

    const r = await avancarStatus(p.id, p.status);
    if (!r.ok) {
      rollback();
      toast.error("Não foi possível avançar");
    }
  }

  async function cancelar() {
    const p = pedido!;
    const statusAnterior = p.status;
    const rollback = applyOptimistic(p.id, { status: "cancelado" });
    toast(`#${p.numero} cancelado`);
    onClose();

    const r = await cancelarPedido(p.id);
    if (!r.ok) {
      rollback();
      toast.error("Não foi possível cancelar");
      return;
    }
    if (tenant?.id) {
      await registrarAuditoria({
        tenantId: tenant.id,
        acao: "pedido.cancelar",
        alvoTipo: "pedido",
        alvoId: p.id,
        detalhes: { numero: p.numero, total: p.total, status_anterior: statusAnterior },
      });
    }
  }

  return (
    <Sheet open={!!pedido} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        className="!w-full sm:!max-w-[480px] p-0 flex flex-col gap-0 bg-canvas"
      >
        {/* Header */}
        <header className="px-5 pt-5 pb-4 bg-surface border-b border-border-subtle">
          <div className="flex items-start gap-3">
            <div>
              <span className="eyebrow">Pedido</span>
              <p className="font-mono tabular text-xl mt-0.5">#{pedido.numero}</p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <PedidoTimer criadoEm={pedido.criado_em} paused={paused} />
              <StatusBadge status={pedido.status} />
            </div>
          </div>

          {atrasado && (
            <div role="alert" className="mt-3 flex items-center gap-2 bg-danger-50 text-danger-700 px-3 py-2 rounded-xl text-sm font-medium">
              <AlertTriangle className="w-4 h-4" strokeWidth={2.5} />
              Atrasado há {minutos - 15} min
            </div>
          )}
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* meta */}
          <div className="grid grid-cols-2 gap-3 text-sm">
            <Field label="Modo" value={modoLabel(pedido.modo)} />
            <Field
              label="Mesa / Cliente"
              value={pedido.mesa_numero ? `Mesa ${pedido.mesa_numero}` : pedido.cliente_nome ?? "—"}
            />
            <Field label="Telefone" value={pedido.cliente_telefone ?? "—"} />
            <Field
              label="Pagamento"
              value={
                <span className={`${pag.bg} ${pag.fg} px-2 h-5 inline-flex items-center rounded-full text-[11px] font-semibold uppercase tracking-wider`}>
                  {pag.label}
                </span>
              }
            />
            {pedido.cliente_endereco && (
              <div className="col-span-2">
                <span className="eyebrow">Endereço</span>
                <p className="mt-0.5 text-sm">{pedido.cliente_endereco}</p>
              </div>
            )}
            {pedido.observacoes && (
              <div className="col-span-2">
                <span className="eyebrow">Observações</span>
                <p className="mt-0.5 text-sm">{pedido.observacoes}</p>
              </div>
            )}
          </div>

          {/* itens */}
          <div>
            <span className="eyebrow">Itens</span>
            <div className="mt-2 bg-surface rounded-xl divide-y divide-border-subtle overflow-hidden">
              {itens === null ? (
                <div className="p-4 text-sm text-fg-3 flex items-center">
                  <Loader2 className="w-4 h-4 animate-spin mr-2" /> Carregando…
                </div>
              ) : itens.length === 0 ? (
                <div className="p-4 text-sm text-fg-3">Sem itens</div>
              ) : (
                itens.map((it) => (
                  <div key={it.id} className="px-3 py-2.5 flex items-start gap-3">
                    <span className="font-mono tabular text-sm w-8 text-fg-2 pt-0.5">{it.quantidade}×</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-tight">{it.nome}</p>
                      {it.observacao && <p className="text-xs text-fg-3 mt-0.5">{it.observacao}</p>}
                    </div>
                    <span className="font-mono tabular text-sm pt-0.5">{formatBRL(it.subtotal)}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* timeline */}
          <div>
            <span className="eyebrow">Fluxo</span>
            <ol className="mt-2 flex items-center gap-1.5">
              {STATUS_FLOW.map((st, idx) => {
                const done = currentStatusIdx >= idx;
                const current = currentStatusIdx === idx;
                return (
                  <li key={st} className="flex items-center gap-1.5 flex-1">
                    <div className="flex flex-col items-center gap-1 flex-1">
                      <div
                        className={[
                          "h-2 w-full rounded-full transition-colors",
                          done ? STATUS_STYLE[st].strip : "bg-tinta-100",
                          current ? "ring-2 ring-offset-2 ring-brasa/40 ring-offset-canvas" : "",
                        ].join(" ")}
                      />
                      <span className={`text-[10px] uppercase tracking-wider font-semibold ${done ? "text-fg-1" : "text-fg-3"}`}>
                        {STATUS_LABEL[st]}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>

        {/* Footer */}
        <footer className="px-5 py-4 border-t border-border-subtle bg-surface flex items-center gap-3">
          <div>
            <span className="eyebrow">Total</span>
            <p className="num-m mt-0.5">{formatBRL(pedido.total)}</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {pedido.status !== "cancelado" && pedido.status !== "finalizado" && (
              <button
                type="button"
                onClick={cancelar}
                className="h-11 px-4 rounded-xl text-sm font-medium border border-border-default text-fg-2 hover:text-danger-700 hover:border-danger-500/40 transition-colors"
              >
                Cancelar
              </button>
            )}
            {proximo && (
              <button
                type="button"
                onClick={avancar}
                className="h-11 px-4 rounded-xl text-sm font-semibold bg-brasa text-brasa-foreground inline-flex items-center gap-2 hover:bg-brasa-600 transition-colors"
              >
                <ArrowRight className="w-4 h-4" strokeWidth={2.5} />
                Avançar para {STATUS_LABEL[proximo]}
              </button>
            )}
          </div>
        </footer>
      </SheetContent>
    </Sheet>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <span className="eyebrow">{label}</span>
      <p className="mt-0.5 text-sm text-fg-1">{value}</p>
    </div>
  );
}
