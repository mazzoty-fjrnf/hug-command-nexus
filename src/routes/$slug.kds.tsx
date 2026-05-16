import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/hooks/use-tenant";
import { requireTenantAndRole } from "@/lib/tenant-guard";
import {
  Flame,
  LayoutGrid,
  CheckCheck,
  Bell,
  Settings,
  Clock,
  type LucideIcon,
} from "lucide-react";
import { iconeEstacao } from "@/lib/estacao-icones";

export const Route = createFileRoute("/$slug/kds")({
  beforeLoad: ({ params }) => requireTenantAndRole(params.slug, ["cozinha", "admin"]),
  component: KDSPage,
});

type Estacao = string; // station id ou "todos"

type EstacaoMeta = { id: string; nome: string; icone: string; ordem: number };

type ItemRow = {
  id: string;
  pedido_id: string;
  nome: string;
  quantidade: number;
  observacao: string | null;
  produto_id: string | null;
  estacao: string; // station id (sempre vinculado a uma estação real)
};

type PedidoRow = {
  id: string;
  numero: number;
  mesa_numero: string | null;
  cliente_nome: string | null;
  modo: string;
  status: string;
  criado_em: string;
  observacoes: string | null;
};

// Heurística de fallback: tenta casar o nome do produto/categoria com o nome de uma estação do tenant.
function resolverEstacaoFallback(
  estacoes: EstacaoMeta[],
  categoria: string | null | undefined,
  nome: string,
): string {
  const texto = `${categoria ?? ""} ${nome}`.toLowerCase();
  // Tentativa 1: alguma estação cujo nome aparece no texto
  for (const e of estacoes) {
    if (texto.includes(e.nome.toLowerCase())) return e.id;
  }
  // Tentativa 2: heurísticas comuns
  if (/(salad|verde|entrada)/.test(texto)) {
    const m = estacoes.find((e) => /salad/i.test(e.nome));
    if (m) return m.id;
  }
  if (/(bebid|drink|bar|suco|cerv|vinh|refri|agua|água)/.test(texto)) {
    const m = estacoes.find((e) => /bar|bebid/i.test(e.nome));
    if (m) return m.id;
  }
  // Default: primeira estação ativa
  return estacoes[0]?.id ?? "";
}

function minutesSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
}

function tempoCor(min: number): { color: string; label: string } {
  if (min < 8) return { color: "#C7F23B", label: "NO PRAZO" };
  if (min < 15) return { color: "#FFB020", label: "PREPARO" };
  return { color: "#E5304A", label: "ATRASADO" };
}

function formatDataExtenso(d: Date): string {
  return d
    .toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    })
    .toUpperCase();
}

function KDSPage() {
  const { tenant } = useTenant();
  const tenantId = tenant?.id ?? null;

  const [pedidos, setPedidos] = useState<PedidoRow[]>([]);
  const [itens, setItens] = useState<ItemRow[]>([]);
  const [estacaoAtiva, setEstacaoAtiva] = useState<Estacao>("todos");
  const [now, setNow] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [prontosHoje, setProntosHoje] = useState(0);
  const [delayed, setDelayed] = useState<Record<string, number>>({});
  const [rush, setRush] = useState(false);
  const [estacoes, setEstacoes] = useState<EstacaoMeta[]>([]);

  // Carrega estações ativas do tenant
  useEffect(() => {
    if (!tenantId) return;
    const carregar = async () => {
      const { data } = await supabase
        .from("estacoes")
        .select("id,nome,icone,ordem")
        .eq("tenant_id", tenantId)
        .eq("ativo", true)
        .order("ordem");
      setEstacoes((data as EstacaoMeta[]) ?? []);
    };
    carregar();
    const ch = supabase
      .channel(`kds-estacoes-${tenantId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "estacoes", filter: `tenant_id=eq.${tenantId}` },
        () => carregar(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [tenantId]);


  useEffect(() => {
    if (!tenantId) return;
    supabase
      .from("configuracoes")
      .select("modo_rush_ativo")
      .eq("tenant_id", tenantId)
      .maybeSingle()
      .then(({ data }) => setRush(Boolean(data?.modo_rush_ativo)));
    const ch = supabase
      .channel(`kds-cfg-${tenantId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "configuracoes", filter: `tenant_id=eq.${tenantId}` },
        (payload) => setRush(Boolean((payload.new as { modo_rush_ativo?: boolean })?.modo_rush_ativo)),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [tenantId]);

  // Tick a cada 1s — só no cliente para evitar hydration mismatch
  useEffect(() => {
    setMounted(true);
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const load = async () => {
    if (!tenantId) return;
    const { data: peds } = await supabase
      .from("pedidos")
      .select("id,numero,mesa_numero,cliente_nome,modo,status,criado_em,observacoes")
      .eq("tenant_id", tenantId)
      .in("status", ["novo", "preparo"])
      .order("criado_em", { ascending: true });

    const list = (peds ?? []) as PedidoRow[];
    setPedidos(list);

    if (list.length === 0) {
      setItens([]);
    } else {
      const ids = list.map((p) => p.id);
      const { data: its } = await supabase
        .from("itens_pedido")
        .select("id,pedido_id,nome,quantidade,observacao,produto_id")
        .in("pedido_id", ids);

      const produtoIds = Array.from(
        new Set((its ?? []).map((i) => i.produto_id).filter(Boolean) as string[]),
      );
      let categoriaPorProduto: Record<string, string> = {};
      let estacaoPorProduto: Record<string, string | null> = {};
      if (produtoIds.length) {
        const { data: prods } = await supabase
          .from("produtos")
          .select("id,categoria_id,estacao_id")
          .in("id", produtoIds);
        const catIds = Array.from(
          new Set((prods ?? []).map((p) => p.categoria_id).filter(Boolean) as string[]),
        );
        let nomePorCat: Record<string, string> = {};
        if (catIds.length) {
          const { data: cats } = await supabase.from("categorias").select("id,nome").in("id", catIds);
          nomePorCat = Object.fromEntries((cats ?? []).map((c) => [c.id, c.nome]));
        }
        categoriaPorProduto = Object.fromEntries(
          (prods ?? []).map((p) => [p.id, p.categoria_id ? nomePorCat[p.categoria_id] : ""]),
        );
        estacaoPorProduto = Object.fromEntries(
          (prods ?? []).map((p) => [p.id, (p as { estacao_id?: string | null }).estacao_id ?? null]),
        );
      }

      const mapped: ItemRow[] = (its ?? []).map((i) => {
        const direto = i.produto_id ? estacaoPorProduto[i.produto_id] : null;
        const estacao =
          direto && estacoes.some((e) => e.id === direto)
            ? direto
            : resolverEstacaoFallback(
                estacoes,
                i.produto_id ? categoriaPorProduto[i.produto_id] : null,
                i.nome,
              );
        return { ...i, estacao } as ItemRow;
      });
      setItens(mapped);
    }

    // Prontos hoje
    const inicio = new Date();
    inicio.setHours(0, 0, 0, 0);
    const { count } = await supabase
      .from("pedidos")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .in("status", ["pronto", "finalizado"])
      .gte("criado_em", inicio.toISOString());
    setProntosHoje(count ?? 0);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, estacoes]);

  useEffect(() => {
    if (!tenantId) return;
    const ch = supabase
      .channel(`kds-${tenantId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "pedidos", filter: `tenant_id=eq.${tenantId}` },
        () => load(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "itens_pedido", filter: `tenant_id=eq.${tenantId}` },
        () => load(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId]);

  const itensPorPedido = useMemo(() => {
    const m: Record<string, ItemRow[]> = {};
    for (const it of itens) (m[it.pedido_id] ??= []).push(it);
    return m;
  }, [itens]);

  // Construir colunas
  const colunas = useMemo(() => {
    const buildCol = (e: EstacaoMeta) => {
      const Icon = iconeEstacao(e.icone);
      const peds = pedidos.filter((p) =>
        (itensPorPedido[p.id] ?? []).some((i) => i.estacao === e.id),
      );
      return { key: e.id, label: e.nome, Icon, pedidos: peds, filtroItem: e.id };
    };
    if (estacaoAtiva === "todos") return estacoes.map(buildCol);
    const meta = estacoes.find((e) => e.id === estacaoAtiva);
    return meta ? [buildCol(meta)] : [];
  }, [estacaoAtiva, pedidos, itensPorPedido, estacoes]);

  const contagemPorEstacao = useMemo(() => {
    const map: Record<string, number> = { todos: pedidos.length };
    for (const e of estacoes) {
      map[e.id] = pedidos.filter((p) =>
        (itensPorPedido[p.id] ?? []).some((i) => i.estacao === e.id),
      ).length;
    }
    return map;
  }, [pedidos, itensPorPedido]);

  const atrasados = pedidos.filter((p) => {
    const start = delayed[p.id] ?? new Date(p.criado_em).getTime();
    return Math.floor((now - start) / 60000) >= 15;
  }).length;

  const tempoMedio = useMemo(() => {
    if (pedidos.length === 0) return 0;
    const total = pedidos.reduce((acc, p) => {
      const start = delayed[p.id] ?? new Date(p.criado_em).getTime();
      return acc + Math.floor((now - start) / 60000);
    }, 0);
    return Math.round(total / pedidos.length);
  }, [pedidos, now, delayed]);

  const marcarPronto = async (id: string) => {
    // Otimista: remove o card imediatamente
    setPedidos((prev) => prev.filter((p) => p.id !== id));
    setProntosHoje((n) => n + 1);
    const { error } = await supabase
      .from("pedidos")
      .update({ status: "pronto" })
      .eq("id", id);
    if (error) {
      // Reverte recarregando do banco
      load();
    }
  };

  const atrasar = (id: string) => {
    setDelayed((d) => ({ ...d, [id]: Date.now() }));
  };

  const relogio = mounted
    ? new Date(now).toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "--:--:--";
  const dataExtenso = mounted ? formatDataExtenso(new Date(now)) : "";

  return (
    <div
      className="min-h-screen w-full flex flex-col"
      style={{ background: "#0B0B0F", color: "#FBF8F4", fontFamily: "var(--font-sans)" }}
    >
      {/* HEADER */}
      <header
        className="flex items-center gap-6 px-6 py-4 border-b"
        style={{ background: "#000", borderColor: "rgba(255,255,255,0.06)" }}
      >
        <div className="flex items-center gap-3">
          <img src="/brand/horizontal-mono-white.svg" alt="ComandaNaMão" className="h-7 w-auto" />
          <div className="h-6 w-px" style={{ background: "rgba(255,255,255,0.12)" }} />
          <div>
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 18 }}>
              KDS · Cozinha
            </div>
            <div
              className="text-[10px] tracking-widest"
              style={{ color: "rgba(251,248,244,0.55)" }}
            >
              {dataExtenso}
            </div>
          </div>
          {rush && (
            <span
              className="ml-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-widest brasa-pulse"
              style={{ background: "#FF5A1F", color: "#FFFFFF" }}
              aria-label="Modo rush ativo"
            >
              RUSH
            </span>
          )}
        </div>

        {/* Tabs estação */}
        <div className="flex items-center gap-2 ml-4">
          <TabBtn
            ativo={estacaoAtiva === "todos"}
            onClick={() => setEstacaoAtiva("todos")}
            Icon={LayoutGrid}
            label="Todos"
            count={contagemPorEstacao.todos}
          />
          {estacoes.map((e) => {
            const Icon = iconeEstacao(e.icone);
            return (
              <TabBtn
                key={e.id}
                ativo={estacaoAtiva === e.id}
                onClick={() => setEstacaoAtiva(e.id)}
                Icon={Icon}
                label={e.nome}
                count={contagemPorEstacao[e.id] ?? 0}
              />
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-5">
          {atrasados > 0 ? (
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span
                  className="absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping"
                  style={{ background: "#E5304A" }}
                />
                <span
                  className="relative inline-flex rounded-full h-2.5 w-2.5"
                  style={{ background: "#E5304A" }}
                />
              </span>
              <span className="text-sm" style={{ color: "#E5304A", fontWeight: 600 }}>
                {atrasados} atrasado{atrasados > 1 ? "s" : ""}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-sm" style={{ color: "#00A656" }}>
              <CheckCheck size={16} strokeWidth={2.4} />
              <span style={{ fontWeight: 600 }}>No prazo</span>
            </div>
          )}

          <div
            style={{
              fontFamily: "var(--font-display)",
              fontWeight: 700,
              fontSize: 28,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {relogio}
          </div>
        </div>
      </header>

      {/* MAIN */}
      <main className="flex-1 grid gap-4 p-4 overflow-hidden" style={{
        gridTemplateColumns: `repeat(${colunas.length}, minmax(0, 1fr))`,
      }}>
        {colunas.map((col) => (
          <Coluna
            key={col.key}
            label={col.label}
            Icon={col.Icon}
            pedidos={col.pedidos}
            itensPorPedido={itensPorPedido}
            filtroEstacao={col.filtroItem}
            now={now}
            delayed={delayed}
            onPronto={marcarPronto}
            onAtrasar={atrasar}
          />
        ))}
      </main>

      {/* TOOLBAR */}
      <footer
        className="flex items-center gap-8 px-6 py-3 border-t"
        style={{ background: "#000", borderColor: "rgba(255,255,255,0.06)" }}
      >
        <Stat label="Em preparo" value={pedidos.length} />
        <Stat label="Tempo médio" value={`${tempoMedio} min`} />
        <Stat label="Prontos hoje" value={prontosHoje} accent />
        <div className="ml-auto flex items-center gap-3">
          <GhostBtn Icon={Bell} label="Chamar garçom" />
          <GhostBtn Icon={Settings} label="Ajustes" />
        </div>
      </footer>
    </div>
  );
}

function TabBtn({
  ativo,
  onClick,
  Icon,
  label,
  count,
}: {
  ativo: boolean;
  onClick: () => void;
  Icon: typeof Flame;
  label: string;
  count: number;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 px-3 h-10 rounded-xl transition-colors"
      style={
        ativo
          ? { background: "#C7F23B", color: "#0B0B0F", fontWeight: 600 }
          : {
              background: "transparent",
              color: "rgba(251,248,244,0.85)",
              border: "1px solid rgba(255,255,255,0.1)",
            }
      }
    >
      <Icon size={16} strokeWidth={2} />
      <span className="text-sm">{label}</span>
      <span
        className="text-[11px] px-1.5 py-0.5 rounded-md"
        style={
          ativo
            ? { background: "rgba(11,11,15,0.15)", color: "#0B0B0F" }
            : { background: "rgba(255,255,255,0.08)", color: "#FBF8F4" }
        }
      >
        {count}
      </span>
    </button>
  );
}

function Coluna({
  label,
  Icon,
  pedidos,
  itensPorPedido,
  filtroEstacao,
  now,
  delayed,
  onPronto,
  onAtrasar,
}: {
  label: string;
  Icon: typeof Flame;
  pedidos: PedidoRow[];
  itensPorPedido: Record<string, ItemRow[]>;
  filtroEstacao: string;
  now: number;
  delayed: Record<string, number>;
  onPronto: (id: string) => void;
  onAtrasar: (id: string) => void;
}) {
  return (
    <section
      className="flex flex-col rounded-2xl overflow-hidden"
      style={{ background: "rgba(255,255,255,0.03)" }}
    >
      <div
        className="flex items-center gap-2 px-4 py-3 border-b"
        style={{ borderColor: "rgba(255,255,255,0.06)" }}
      >
        <Icon size={18} strokeWidth={2} style={{ color: "#FBF8F4" }} />
        <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 16 }}>
          {label}
        </span>
        <span
          className="ml-auto text-xs px-2 py-0.5 rounded-md"
          style={{ background: "#FF5A1F", color: "#fff", fontWeight: 600 }}
        >
          {pedidos.length}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {pedidos.length === 0 ? (
          <div className="h-full min-h-[300px] flex flex-col items-center justify-center gap-2 text-center px-4">
            <CheckCheck size={36} strokeWidth={2} style={{ color: "#C7F23B" }} />
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 18 }}>
              Tudo em dia
            </div>
            <div className="text-sm" style={{ color: "rgba(251,248,244,0.55)" }}>
              Sem pedidos nesta estação
            </div>
          </div>
        ) : (
          pedidos.map((p) => (
            <PedidoCard
              key={p.id}
              pedido={p}
              itens={(itensPorPedido[p.id] ?? []).filter((i) => i.estacao === filtroEstacao)}
              now={now}
              delayed={delayed}
              onPronto={onPronto}
              onAtrasar={onAtrasar}
            />
          ))
        )}
      </div>
    </section>
  );
}

function PedidoCard({
  pedido,
  itens,
  now,
  delayed,
  onPronto,
  onAtrasar,
}: {
  pedido: PedidoRow;
  itens: ItemRow[];
  now: number;
  delayed: Record<string, number>;
  onPronto: (id: string) => void;
  onAtrasar: (id: string) => void;
}) {
  const start = delayed[pedido.id] ?? new Date(pedido.criado_em).getTime();
  const min = Math.max(0, Math.floor((now - start) / 60000));
  const { color, label } = tempoCor(min);
  const idCurto = pedido.id.slice(0, 8);
  const titulo = pedido.mesa_numero
    ? `Mesa ${pedido.mesa_numero}`
    : pedido.cliente_nome
      ? pedido.cliente_nome
      : `Pedido #${pedido.numero}`;

  return (
    <article
      className="rounded-2xl overflow-hidden kds-card-enter"
      style={{
        background: "rgba(255,255,255,0.04)",
        borderLeft: `4px solid ${color}`,
      }}
    >
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 24 }}>
              {titulo}
            </div>
            <div
              className="text-[11px] mt-0.5"
              style={{ fontFamily: "var(--font-mono)", color: "rgba(251,248,244,0.55)" }}
            >
              #{idCurto} · {pedido.modo}
            </div>
          </div>
          <div className="text-right">
            <div
              style={{
                fontFamily: "var(--font-display)",
                fontWeight: 800,
                fontSize: 36,
                lineHeight: 1,
                color,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {min}
              <span style={{ fontSize: 14, opacity: 0.7 }}>m</span>
            </div>
            <div
              className="text-[10px] mt-1 tracking-widest"
              style={{ color, fontWeight: 700 }}
            >
              {label}
            </div>
          </div>
        </div>

        <div
          className="my-3 border-t"
          style={{ borderTop: "1px dashed rgba(255,255,255,0.12)" }}
        />

        <ul className="space-y-2">
          {itens.map((i) => (
            <li key={i.id}>
              <div className="flex items-start gap-3">
                <span
                  className="flex items-center justify-center"
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    background: "rgba(255,255,255,0.08)",
                    color: "#C7F23B",
                    fontFamily: "var(--font-display)",
                    fontWeight: 700,
                    fontSize: 16,
                  }}
                >
                  {i.quantidade}
                </span>
                <div className="flex-1 pt-0.5">
                  <div style={{ fontSize: 16, fontWeight: 600 }}>{i.nome}</div>
                  {i.observacao && (
                    <div
                      className="text-sm italic mt-0.5 flex items-start gap-1"
                      style={{ color: "#FFB020" }}
                    >
                      <span>›</span>
                      <span>{i.observacao}</span>
                    </div>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex gap-2 mt-4">
          <button
            onClick={() => onAtrasar(pedido.id)}
            className="flex items-center justify-center gap-1.5 h-11 rounded-xl text-sm transition-transform active:scale-[0.97]"
            style={{
              flex: 1,
              border: "1px solid rgba(255,255,255,0.15)",
              color: "#FBF8F4",
              background: "transparent",
              fontWeight: 500,
            }}
          >
            <Clock size={14} strokeWidth={2} />
            Atrasar
          </button>
          <button
            onClick={() => onPronto(pedido.id)}
            className="h-11 rounded-xl transition-transform active:scale-[0.97]"
            style={{
              flex: 2,
              background: "#C7F23B",
              color: "#0B0B0F",
              fontWeight: 700,
              fontSize: 16,
            }}
          >
            Pronto
          </button>
        </div>
      </div>
    </article>
  );
}

function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string | number;
  accent?: boolean;
}) {
  return (
    <div className="flex flex-col">
      <span className="text-[10px] tracking-widest uppercase" style={{ color: "rgba(251,248,244,0.55)" }}>
        {label}
      </span>
      <span
        style={{
          fontFamily: "var(--font-display)",
          fontWeight: 800,
          fontSize: 26,
          color: accent ? "#C7F23B" : "#FBF8F4",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {value}
      </span>
    </div>
  );
}

function GhostBtn({ Icon, label }: { Icon: typeof Flame; label: string }) {
  return (
    <button
      className="h-11 px-4 rounded-xl flex items-center gap-2 text-sm transition-transform active:scale-[0.97]"
      style={{
        border: "1px solid rgba(255,255,255,0.2)",
        color: "#FBF8F4",
        background: "transparent",
        fontWeight: 500,
      }}
    >
      <Icon size={16} strokeWidth={2} />
      {label}
    </button>
  );
}
