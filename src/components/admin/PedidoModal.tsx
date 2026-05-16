import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { formatBRL } from "@/lib/format";
import { modoLabel, nextStatus, pagamentoStyle, STATUS_LABEL } from "@/lib/pedidos";
import { StatusBadge } from "./StatusBadge";
import { X, ArrowRight, Loader2 } from "lucide-react";
import { useAdmin } from "@/contexts/AdminContext";
import { registrarAuditoria } from "@/lib/auditoria";

export type PedidoRow = {
  id: string;
  numero: number;
  modo: string;
  status: string;
  cliente_nome: string | null;
  cliente_telefone: string | null;
  cliente_endereco: string | null;
  mesa_numero: string | null;
  origem: string | null;
  total: number;
  desconto: number;
  forma_pagamento: string | null;
  observacoes: string | null;
  criado_em: string;
};

type Item = {
  id: string;
  nome: string;
  quantidade: number;
  preco_unitario: number;
  subtotal: number;
  observacao: string | null;
};

export function PedidoModal({
  pedido,
  onClose,
  onChanged,
}: {
  pedido: PedidoRow;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [itens, setItens] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState(false);
  const { tenant } = useAdmin();

  useEffect(() => {
    let cancelled = false;
    supabase
      .from("itens_pedido")
      .select("id,nome,quantidade,preco_unitario,subtotal,observacao")
      .eq("pedido_id", pedido.id)
      .then(({ data }) => {
        if (!cancelled) setItens((data as Item[]) ?? []);
      });
    return () => {
      cancelled = true;
    };
  }, [pedido.id]);

  const proximo = nextStatus(pedido.status);
  const pag = pagamentoStyle(pedido.forma_pagamento);

  async function avancar() {
    if (!proximo) return;
    setBusy(true);
    await supabase.from("pedidos").update({ status: proximo, atualizado_em: new Date().toISOString() }).eq("id", pedido.id);
    setBusy(false);
    onChanged();
    onClose();
  }

  async function cancelar() {
    setBusy(true);
    await supabase.from("pedidos").update({ status: "cancelado", atualizado_em: new Date().toISOString() }).eq("id", pedido.id);
    if (tenant?.id) {
      await registrarAuditoria({
        tenantId: tenant.id,
        acao: "pedido.cancelar",
        alvoTipo: "pedido",
        alvoId: pedido.id,
        detalhes: { numero: pedido.numero, total: pedido.total, status_anterior: pedido.status },
      });
    }
    setBusy(false);
    onChanged();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-40 bg-inverse/60 backdrop-blur-sm flex items-center justify-center px-4" onClick={onClose}>
      <div
        className="w-full max-w-xl bg-surface rounded-2xl shadow-warm-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-5 pb-4 border-b border-border flex items-start gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Pedido</p>
            <p className="font-mono text-xl tabular">#{pedido.numero}</p>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <StatusBadge status={pedido.status} />
            <button onClick={onClose} className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-muted text-muted-foreground">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="px-6 py-4 grid grid-cols-2 gap-4 text-sm">
          <Field label="Modo" value={modoLabel(pedido.modo)} />
          <Field
            label="Mesa / Cliente"
            value={pedido.mesa_numero ? `Mesa ${pedido.mesa_numero}` : pedido.cliente_nome ?? "—"}
          />
          <Field label="Telefone" value={pedido.cliente_telefone ?? "—"} />
          <Field label="Pagamento" value={<span className={`${pag.bg} ${pag.fg} px-2 h-5 inline-flex items-center rounded-full text-[11px] font-semibold uppercase`}>{pag.label}</span>} />
          {pedido.cliente_endereco && (
            <div className="col-span-2">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Endereço</p>
              <p className="mt-0.5">{pedido.cliente_endereco}</p>
            </div>
          )}
          {pedido.observacoes && (
            <div className="col-span-2">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Observações</p>
              <p className="mt-0.5">{pedido.observacoes}</p>
            </div>
          )}
        </div>

        <div className="px-6 pb-4">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Itens</p>
          <div className="rounded-xl border border-border divide-y divide-border max-h-56 overflow-y-auto">
            {itens === null ? (
              <div className="p-4 text-sm text-muted-foreground flex items-center"><Loader2 className="w-4 h-4 animate-spin mr-2" /> Carregando…</div>
            ) : itens.length === 0 ? (
              <div className="p-4 text-sm text-muted-foreground">Sem itens</div>
            ) : (
              itens.map((it) => (
                <div key={it.id} className="px-4 py-2.5 flex items-center gap-3">
                  <span className="font-mono tabular text-sm w-8">{it.quantidade}×</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{it.nome}</p>
                    {it.observacao && <p className="text-xs text-muted-foreground">{it.observacao}</p>}
                  </div>
                  <span className="font-mono tabular text-sm">{formatBRL(it.subtotal)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-border flex items-center justify-between bg-canvas/40">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Total</p>
            <p className="font-display text-2xl tabular">{formatBRL(pedido.total)}</p>
          </div>
          <div className="flex items-center gap-2">
            {pedido.status !== "cancelado" && pedido.status !== "finalizado" && (
              <button
                onClick={cancelar}
                disabled={busy}
                className="h-11 px-4 rounded-xl text-sm font-medium border border-border text-muted-foreground hover:text-error hover:border-error/40"
              >
                Cancelar
              </button>
            )}
            {proximo && (
              <button
                onClick={avancar}
                disabled={busy}
                className="h-11 px-4 rounded-xl text-sm font-semibold bg-brasa text-brasa-foreground inline-flex items-center gap-2 hover:bg-brasa/90 active:scale-[0.97] transition-all"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight size={16} />}
                Avançar para {STATUS_LABEL[proximo]}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-0.5">{value}</p>
    </div>
  );
}
