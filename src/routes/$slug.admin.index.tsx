import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { TrendingUp, TrendingDown, Minus, type LucideIcon } from "lucide-react";
import { useAdmin } from "@/contexts/AdminContext";
import { usePedidos } from "@/hooks/usePedidos";
import { PedidosTable } from "@/components/admin/PedidosTable";
import { SectionSkeleton } from "@/components/admin/SectionSkeleton";
import { formatBRL } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/$slug/admin/")({
  component: VisaoGeral,
});

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function VisaoGeral() {
  const { tenant } = useAdmin();
  const { pedidos, itensCount, applyOptimistic } = usePedidos(tenant?.id, { subscribe: true });

  // Pedidos de ontem para comparar deltas
  const [pedidosOntem, setPedidosOntem] = useState<Array<{ total: number; criado_em: string }> | null>(null);
  const [itensOntemTotal, setItensOntemTotal] = useState(0);

  useEffect(() => {
    if (!tenant?.id) return;
    const ontem = startOfDay(new Date(Date.now() - 86400000)).toISOString();
    const hoje = startOfDay(new Date()).toISOString();
    supabase
      .from("pedidos")
      .select("id,total,criado_em")
      .eq("tenant_id", tenant.id)
      .gte("criado_em", ontem)
      .lt("criado_em", hoje)
      .then(async ({ data }) => {
        const list = (data as Array<{ id: string; total: number; criado_em: string }>) ?? [];
        setPedidosOntem(list.map(({ total, criado_em }) => ({ total, criado_em })));
        if (list.length > 0) {
          const { data: itens } = await supabase
            .from("itens_pedido")
            .select("quantidade")
            .in("pedido_id", list.map((p) => p.id));
          setItensOntemTotal((itens ?? []).reduce((acc: number, it: { quantidade: number }) => acc + it.quantidade, 0));
        } else {
          setItensOntemTotal(0);
        }
      });
  }, [tenant?.id]);

  const { hojeList, faturamentoHoje, ticketMedio, itensHoje, porHora, topItens } = useMemo(() => {
    const list = pedidos ?? [];
    const inicio = startOfDay(new Date()).getTime();
    const hojeList = list.filter((p) => new Date(p.criado_em).getTime() >= inicio && p.status !== "cancelado");
    const faturamentoHoje = hojeList.reduce((a, p) => a + Number(p.total ?? 0), 0);
    const itensHoje = hojeList.reduce((a, p) => a + (itensCount[p.id] ?? 0), 0);
    const ticketMedio = hojeList.length > 0 ? faturamentoHoje / hojeList.length : 0;

    const porHora: Array<{ h: number; n: number }> = Array.from({ length: 24 }, (_, h) => ({ h, n: 0 }));
    hojeList.forEach((p) => {
      const h = new Date(p.criado_em).getHours();
      porHora[h].n += 1;
    });

    return { hojeList, faturamentoHoje, ticketMedio, itensHoje, porHora, topItens: [] };
  }, [pedidos, itensCount]);

  const [topItensState, setTopItens] = useState<Array<{ nome: string; q: number }>>([]);
  useEffect(() => {
    if (!tenant?.id || !pedidos || pedidos.length === 0) {
      setTopItens([]);
      return;
    }
    const inicio = startOfDay(new Date()).toISOString();
    const ids = (pedidos ?? [])
      .filter((p) => p.criado_em >= inicio && p.status !== "cancelado")
      .map((p) => p.id);
    if (ids.length === 0) {
      setTopItens([]);
      return;
    }
    supabase
      .from("itens_pedido")
      .select("nome,quantidade")
      .in("pedido_id", ids)
      .then(({ data }) => {
        const acc: Record<string, number> = {};
        (data ?? []).forEach((it: { nome: string; quantidade: number }) => {
          acc[it.nome] = (acc[it.nome] ?? 0) + it.quantidade;
        });
        const top = Object.entries(acc)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(([nome, q]) => ({ nome, q }));
        setTopItens(top);
      });
  }, [tenant?.id, pedidos]);

  if (!pedidos) return <SectionSkeleton />;

  // Ontem
  const fatOntem = (pedidosOntem ?? []).reduce((a, p) => a + Number(p.total ?? 0), 0);
  const pedOntem = (pedidosOntem ?? []).length;
  const tmOntem = pedOntem > 0 ? fatOntem / pedOntem : 0;

  const picoH = porHora.reduce((a, b) => (b.n > a.n ? b : a), { h: 0, n: 0 });
  const maxH = picoH.n || 1;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        <KpiCard label="Faturamento hoje" prefix="R$ " value={formatBRL(faturamentoHoje).replace("R$", "").trim()} delta={delta(faturamentoHoje, fatOntem)} />
        <KpiCard label="Pedidos" value={String(hojeList.length)} delta={delta(hojeList.length, pedOntem)} />
        <KpiCard label="Ticket médio" prefix="R$ " value={formatBRL(ticketMedio).replace("R$", "").trim()} delta={delta(ticketMedio, tmOntem)} />
        <KpiCard label="Itens vendidos" value={String(itensHoje)} delta={delta(itensHoje, itensOntemTotal)} valueClass="text-brasa" />
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2 bg-surface rounded-2xl shadow-warm-sm p-5">
          <div className="flex items-baseline justify-between mb-4">
            <h3 className="font-display text-lg">Pedidos por horário hoje</h3>
            <p className="text-xs text-muted-foreground">
              Pico: <span className="font-mono tabular text-brasa font-semibold">{String(picoH.h).padStart(2, "0")}h</span>
            </p>
          </div>
          <div className="h-[180px] flex items-end gap-1.5">
            {porHora.map((b) => {
              const h = Math.max(2, Math.round((b.n / maxH) * 160));
              const isPeak = b.h === picoH.h && b.n > 0;
              return (
                <div key={b.h} className="flex-1 flex flex-col items-center gap-1.5">
                  <div
                    className="w-full rounded-t-md transition-all"
                    style={{
                      height: `${h}px`,
                      backgroundColor: isPeak ? "#FF5A1F" : "rgba(255,90,31,0.16)",
                    }}
                    title={`${b.n} pedidos às ${b.h}h`}
                  />
                  <span className="font-mono text-[10px] text-muted-foreground tabular">
                    {String(b.h).padStart(2, "0")}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-surface rounded-2xl shadow-warm-sm p-5">
          <h3 className="font-display text-lg mb-4">Top itens hoje</h3>
          {topItensState.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sem vendas hoje.</p>
          ) : (
            <div className="space-y-3">
              {topItensState.map((it, i) => {
                const max = topItensState[0]?.q || 1;
                const w = Math.round((it.q / max) * 100);
                return (
                  <div key={i}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium truncate">{it.nome}</span>
                      <span className="font-mono tabular text-sm">{it.q}</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-brasa rounded-full" style={{ width: `${w}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div>
        <h3 className="font-display text-lg mb-3">Pedidos recentes</h3>
        <PedidosTable
          pedidos={(pedidos ?? []).slice(0, 8)}
          itensCount={itensCount}
          applyOptimistic={applyOptimistic}
          emptyLabel="Nenhum pedido ainda."
        />
      </div>
    </div>
  );
}

function delta(now: number, prev: number): number {
  if (prev === 0) return now > 0 ? 100 : 0;
  return ((now - prev) / prev) * 100;
}

function KpiCard({
  label,
  value,
  prefix,
  delta,
  valueClass = "",
}: {
  label: string;
  value: string;
  prefix?: string;
  delta: number;
  valueClass?: string;
}) {
  let Icon: LucideIcon = Minus;
  let color = "text-muted-foreground";
  if (delta > 0.5) {
    Icon = TrendingUp;
    color = "text-success";
  } else if (delta < -0.5) {
    Icon = TrendingDown;
    color = "text-error";
  }

  return (
    <div className="bg-surface rounded-2xl shadow-warm-sm p-5">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">{label}</p>
      <p className={`mt-2 font-display font-bold tabular leading-none text-[44px] ${valueClass}`}>
        {prefix && <span className="text-2xl mr-1 align-baseline">{prefix.trim()}</span>}
        {value}
      </p>
      <div className={`mt-3 inline-flex items-center gap-1 text-xs ${color}`}>
        <Icon size={14} strokeWidth={2.5} />
        <span className="font-mono tabular font-semibold">
          {delta > 0 ? "+" : ""}
          {delta.toFixed(1)}%
        </span>
        <span className="text-muted-foreground ml-1">vs ontem</span>
      </div>
    </div>
  );
}
