import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAdmin } from "@/contexts/AdminContext";
import { SectionSkeleton } from "@/components/admin/SectionSkeleton";
import { formatBRL } from "@/lib/format";
import { Clock, ChevronRight, X } from "lucide-react";

export const Route = createFileRoute("/$slug/admin/mesas")({
  component: MesasPage,
});

type ComandaFechada = {
  id: string;
  mesa_numero: string;
  total: number;
  aberta_em: string;
  fechada_em: string | null;
  fechada_por: string | null;
};

type PedidoVinculado = {
  id: string;
  numero: number;
  status: string;
  total: number;
  forma_pagamento: string | null;
};

function inicioDoDia(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

function MesasPage() {
  const { tenant } = useAdmin();
  const [comandas, setComandas] = useState<ComandaFechada[] | null>(null);
  const [usuarios, setUsuarios] = useState<Record<string, string>>({});
  const [detalhe, setDetalhe] = useState<ComandaFechada | null>(null);
  const [pedidos, setPedidos] = useState<PedidoVinculado[]>([]);

  useEffect(() => {
    if (!tenant?.id) return;
    (async () => {
      const { data } = await supabase
        .from("comandas_mesa")
        .select("id,mesa_numero,total,aberta_em,fechada_em,fechada_por")
        .eq("tenant_id", tenant.id)
        .eq("status", "fechada")
        .gte("fechada_em", inicioDoDia())
        .order("fechada_em", { ascending: false });
      const lista = (data as ComandaFechada[]) ?? [];
      setComandas(lista);

      const ids = Array.from(
        new Set(lista.map((c) => c.fechada_por).filter(Boolean) as string[]),
      );
      if (ids.length) {
        const { data: us } = await supabase
          .from("usuarios")
          .select("id,nome,email")
          .in("id", ids);
        const map: Record<string, string> = {};
        (us ?? []).forEach((u) => {
          map[u.id] = u.nome ?? u.email ?? "—";
        });
        setUsuarios(map);
      }
    })();
  }, [tenant?.id]);

  const abrirDetalhe = async (c: ComandaFechada) => {
    setDetalhe(c);
    const { data } = await supabase
      .from("pedidos")
      .select("id,numero,status,total,forma_pagamento")
      .eq("comanda_id", c.id)
      .order("criado_em", { ascending: true });
    setPedidos((data as PedidoVinculado[]) ?? []);
  };

  const duracao = (a: string, f: string | null) => {
    if (!f) return "—";
    const min = Math.max(0, Math.floor((new Date(f).getTime() - new Date(a).getTime()) / 60000));
    return min < 60 ? `${min}min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
  };

  const fmtHora = (iso: string | null) =>
    iso
      ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
      : "—";

  if (!comandas) return <SectionSkeleton />;

  const totalDia = comandas.reduce((s, c) => s + Number(c.total), 0);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 22 }}>
          Mesas fechadas hoje
        </h2>
        <span className="ml-auto text-sm text-muted-foreground">
          <span className="font-mono tabular font-semibold text-foreground">{comandas.length}</span> mesa{comandas.length !== 1 ? "s" : ""}
          {" · "}
          <span className="font-mono tabular font-semibold text-foreground">{formatBRL(totalDia)}</span>
        </span>
      </div>

      {comandas.length === 0 ? (
        <div className="bg-surface rounded-2xl p-12 text-center text-muted-foreground">
          Nenhuma mesa fechada hoje
        </div>
      ) : (
        <div className="bg-surface rounded-2xl overflow-hidden shadow-warm-sm">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3">Mesa</th>
                <th className="text-left px-4 py-3">Aberta</th>
                <th className="text-left px-4 py-3">Fechada</th>
                <th className="text-left px-4 py-3">Duração</th>
                <th className="text-left px-4 py-3">Fechou</th>
                <th className="text-right px-4 py-3">Total</th>
                <th className="w-10"></th>
              </tr>
            </thead>
            <tbody>
              {comandas.map((c) => (
                <tr
                  key={c.id}
                  className="border-t border-border/50 hover:bg-muted/30 transition-colors cursor-pointer"
                  onClick={() => abrirDetalhe(c)}
                >
                  <td className="px-4 py-3 font-bold tabular" style={{ fontFamily: "var(--font-display)" }}>
                    {c.mesa_numero}
                  </td>
                  <td className="px-4 py-3 tabular text-muted-foreground" style={{ fontFamily: "var(--font-mono)" }}>
                    {fmtHora(c.aberta_em)}
                  </td>
                  <td className="px-4 py-3 tabular" style={{ fontFamily: "var(--font-mono)" }}>
                    {fmtHora(c.fechada_em)}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground inline-flex items-center gap-1">
                    <Clock size={12} /> {duracao(c.aberta_em, c.fechada_em)}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {c.fechada_por ? usuarios[c.fechada_por] ?? "—" : "—"}
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular" style={{ fontFamily: "var(--font-mono)" }}>
                    {formatBRL(Number(c.total))}
                  </td>
                  <td className="px-2 text-muted-foreground">
                    <ChevronRight size={16} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {detalhe && (
        <div
          className="fixed inset-0 z-40 bg-black/40 flex justify-end"
          onClick={() => setDetalhe(null)}
        >
          <div
            className="w-full max-w-md h-full bg-surface shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-border/50 flex items-center justify-between">
              <div>
                <h3 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 18 }}>
                  Mesa {detalhe.mesa_numero}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {pedidos.length} pedido(s) · {formatBRL(Number(detalhe.total))}
                </p>
              </div>
              <button
                onClick={() => setDetalhe(null)}
                className="h-10 w-10 rounded-xl hover:bg-muted flex items-center justify-center"
                aria-label="Fechar"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {pedidos.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground py-8">Sem pedidos</p>
              ) : (
                pedidos.map((p) => (
                  <div
                    key={p.id}
                    className="bg-muted/40 rounded-xl p-3 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-semibold" style={{ fontFamily: "var(--font-mono)" }}>
                        #{String(p.numero).padStart(4, "0")}
                      </div>
                      <div className="text-xs text-muted-foreground capitalize">
                        {p.status}
                        {p.forma_pagamento ? ` · ${p.forma_pagamento}` : ""}
                      </div>
                    </div>
                    <div className="font-bold tabular" style={{ fontFamily: "var(--font-mono)" }}>
                      {formatBRL(Number(p.total))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
