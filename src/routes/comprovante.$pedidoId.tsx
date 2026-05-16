import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Printer, ArrowLeft } from "lucide-react";
import { formatBRL } from "@/lib/format";

export const Route = createFileRoute("/comprovante/$pedidoId")({
  component: ComprovantePage,
});

type Pedido = {
  id: string;
  numero: number;
  modo: string;
  status: string;
  criado_em: string;
  cliente_nome: string | null;
  mesa_numero: string | null;
  cliente_endereco: string | null;
  total: number;
  desconto: number;
  forma_pagamento: string | null;
  observacoes: string | null;
  tenant_id: string;
};

type Item = {
  id: string;
  nome: string;
  quantidade: number;
  preco_unitario: number;
  subtotal: number;
  observacao: string | null;
};

type TenantInfo = {
  nome: string;
  logo_url: string | null;
  endereco: string | null;
  telefone: string | null;
};

function ComprovantePage() {
  const { pedidoId } = Route.useParams();
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [itens, setItens] = useState<Item[]>([]);
  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [troco, setTroco] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      const { data: p } = await supabase
        .from("pedidos")
        .select("*")
        .eq("id", pedidoId)
        .maybeSingle();
      if (!p) return;
      setPedido(p as Pedido);
      const [{ data: its }, { data: t }] = await Promise.all([
        supabase
          .from("itens_pedido")
          .select("id,nome,quantidade,preco_unitario,subtotal,observacao")
          .eq("pedido_id", pedidoId)
          .order("nome"),
        supabase
          .from("tenants")
          .select("nome,logo_url,endereco,telefone")
          .eq("id", (p as Pedido).tenant_id)
          .maybeSingle(),
      ]);
      setItens((its as Item[]) ?? []);
      setTenant((t as TenantInfo) ?? null);

      if ((p as Pedido).forma_pagamento?.toLowerCase().includes("dinheiro")) {
        const { data: t } = await supabase.rpc("get_troco_pedido_publico", { _id: pedidoId });
        if (typeof t === "number" && t > 0) setTroco(t);
      }
    })();
  }, [pedidoId]);

  if (!pedido) {
    return (
      <div className="min-h-screen flex items-center justify-center text-stone-400">
        Carregando…
      </div>
    );
  }

  const subtotal = pedido.total + pedido.desconto;
  const data = new Date(pedido.criado_em);

  return (
    <div className="min-h-screen bg-canvas font-sans">
      {/* Toolbar — escondida na impressão */}
      <div className="print:hidden bg-surface border-b border-tinta-100 px-6 py-4 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 text-sm text-tinta-600 hover:text-brasa">
          <ArrowLeft size={16} /> Voltar ao PDV
        </Link>
        <button
          onClick={() => window.print()}
          className="h-11 px-5 rounded-xl bg-inverse text-inverse-foreground font-bold flex items-center gap-2 active:scale-[0.98]"
        >
          <Printer size={16} /> Imprimir
        </button>
      </div>

      {/* Comprovante (estilo recibo) */}
      <div className="max-w-md mx-auto my-8 bg-surface rounded-2xl shadow-warm-sm p-8 print:shadow-none print:my-0 print:rounded-none">
        <div className="text-center pb-4 border-b border-dashed border-stone-300">
          {tenant?.logo_url ? (
            <img src={tenant.logo_url} alt={tenant.nome} className="h-14 mx-auto mb-2" />
          ) : (
            <div
              className="text-2xl"
              style={{ fontFamily: "var(--font-display)", fontWeight: 800 }}
            >
              {tenant?.nome ?? "Comanda"}
            </div>
          )}
          {tenant?.endereco && <div className="text-xs text-stone-500 mt-1">{tenant.endereco}</div>}
          {tenant?.telefone && <div className="text-xs text-stone-500">{tenant.telefone}</div>}
        </div>

        <div className="py-4 border-b border-dashed border-stone-300 space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-stone-500">Pedido</span>
            <span className="font-bold" style={{ fontFamily: "var(--font-mono)" }}>
              #{String(pedido.numero).padStart(4, "0")}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">Data</span>
            <span style={{ fontFamily: "var(--font-mono)" }}>
              {data.toLocaleDateString("pt-BR")}{" "}
              {data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">Modo</span>
            <span className="capitalize">{pedido.modo}</span>
          </div>
          {pedido.cliente_nome && (
            <div className="flex justify-between">
              <span className="text-stone-500">Cliente</span>
              <span>{pedido.cliente_nome}</span>
            </div>
          )}
          {pedido.mesa_numero && (
            <div className="flex justify-between">
              <span className="text-stone-500">Mesa</span>
              <span>{pedido.mesa_numero}</span>
            </div>
          )}
          {pedido.cliente_endereco && (
            <div className="flex justify-between gap-3">
              <span className="text-stone-500 shrink-0">Endereço</span>
              <span className="text-right">{pedido.cliente_endereco}</span>
            </div>
          )}
        </div>

        <div className="py-4 border-b border-dashed border-stone-300">
          <div className="text-xs uppercase tracking-widest text-stone-500 mb-2">Itens</div>
          <ul className="space-y-2 text-sm">
            {itens.map((i) => (
              <li key={i.id}>
                <div className="flex justify-between gap-2">
                  <span>
                    <span style={{ fontFamily: "var(--font-mono)" }}>{i.quantidade}x</span> {i.nome}
                  </span>
                  <span className="tabular" style={{ fontFamily: "var(--font-mono)" }}>
                    {formatBRL(i.subtotal)}
                  </span>
                </div>
                {i.observacao && (
                  <div className="text-xs italic text-stone-500 ml-6">› {i.observacao}</div>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="py-4 space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-stone-500">Subtotal</span>
            <span className="tabular" style={{ fontFamily: "var(--font-mono)" }}>
              {formatBRL(subtotal)}
            </span>
          </div>
          {pedido.desconto > 0 && (
            <div className="flex justify-between" style={{ color: "#E5304A" }}>
              <span>Desconto</span>
              <span className="tabular" style={{ fontFamily: "var(--font-mono)" }}>
                − {formatBRL(pedido.desconto)}
              </span>
            </div>
          )}
          <div className="flex justify-between pt-2 border-t border-stone-200 mt-2">
            <span
              className="font-bold uppercase tracking-widest text-xs"
              style={{ alignSelf: "center" }}
            >
              Total
            </span>
            <span
              className="tabular"
              style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 22 }}
            >
              {formatBRL(pedido.total)}
            </span>
          </div>
          {pedido.forma_pagamento && (
            <div className="flex justify-between pt-2">
              <span className="text-stone-500">Pagamento</span>
              <span>{pedido.forma_pagamento}</span>
            </div>
          )}
          {troco !== null && troco > 0 && (
            <div className="flex justify-between" style={{ color: "#00A656" }}>
              <span>Troco</span>
              <span className="tabular font-bold" style={{ fontFamily: "var(--font-mono)" }}>
                {formatBRL(troco)}
              </span>
            </div>
          )}
        </div>

        {pedido.observacoes && (
          <div className="pt-4 border-t border-dashed border-stone-300 text-sm">
            <div className="text-xs uppercase tracking-widest text-stone-500 mb-1">Observações</div>
            <div className="italic">{pedido.observacoes}</div>
          </div>
        )}

        <div
          className="mt-6 text-center text-xs text-stone-400"
          style={{ fontFamily: "var(--font-mono)" }}
        >
          {pedido.id}
        </div>
      </div>

      <style>{`
        @media print {
          body { background: white !important; }
          .tabular { font-variant-numeric: tabular-nums; }
        }
      `}</style>
    </div>
  );
}
