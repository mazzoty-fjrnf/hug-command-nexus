import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Wallet,
  ArrowDownToLine,
  ArrowUpFromLine,
  Receipt,
  Search,
  Download,
  Plus,
} from "lucide-react";
import { useAdmin } from "@/contexts/AdminContext";
import { supabase } from "@/integrations/supabase/client";
import { requireTenantAndRole } from "@/lib/tenant-guard";
import { formatBRL } from "@/shared/format/currency";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/EmptyState";
import { OperacoesSheet } from "@/modules/caixa/components/OperacoesSheet";
import {
  useMovimentacoes,
  type Periodo,
} from "@/modules/caixa/hooks/useMovimentacoes";
import {
  operacaoDeMovimento,
  OPERACAO_LABEL,
  type OperacaoVisivel,
} from "@/modules/caixa/domain";
import { exportarMovimentacoesCsv } from "@/modules/caixa/utils/exportCsv";

export const Route = createFileRoute("/$slug/admin/caixa")({
  beforeLoad: ({ params }) => requireTenantAndRole(params.slug, ["admin"]),
  component: CaixaAdminPage,
});

function CaixaAdminPage() {
  const { tenant, usuario } = useAdmin();
  const tenantId = tenant?.id ?? null;
  const userId = usuario?.id ?? "";

  const [periodo, setPeriodo] = useState<Periodo>("hoje");
  const [customIni, setCustomIni] = useState("");
  const [customFim, setCustomFim] = useState("");
  const [tipo, setTipo] = useState<"todos" | "reforco" | "sangria" | "despesa">("todos");
  const [busca, setBusca] = useState("");
  const [buscaDebounced, setBuscaDebounced] = useState("");
  const [showSheet, setShowSheet] = useState(false);
  const [usuariosMap, setUsuariosMap] = useState<Record<string, string>>({});

  useEffect(() => {
    const t = setTimeout(() => setBuscaDebounced(busca), 300);
    return () => clearTimeout(t);
  }, [busca]);

  const { rows, loading, kpis, recarregar } = useMovimentacoes(tenantId, {
    periodo,
    customIni,
    customFim,
    tipo,
    busca: buscaDebounced,
  });

  // Mapa de email por usuario_id (usado na tabela e no CSV)
  useEffect(() => {
    const ids = Array.from(new Set(rows.map((r) => r.usuario_id).filter(Boolean))) as string[];
    const faltam = ids.filter((id) => !(id in usuariosMap));
    if (faltam.length === 0) return;
    (async () => {
      const { data } = await supabase
        .from("usuarios")
        .select("id,email,nome")
        .in("id", faltam);
      if (!data) return;
      setUsuariosMap((m) => {
        const next = { ...m };
        for (const u of data as Array<{ id: string; email: string; nome: string | null }>) {
          next[u.id] = u.nome ?? u.email;
        }
        return next;
      });
    })();
  }, [rows, usuariosMap]);

  const chipsPeriodo: { v: Periodo; label: string }[] = [
    { v: "hoje", label: "Hoje" },
    { v: "7d", label: "7 dias" },
    { v: "30d", label: "30 dias" },
    { v: "custom", label: "Período" },
  ];

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl">Caixa</h1>
          <p className="text-sm text-muted-foreground">
            Reforços, sangrias e despesas do restaurante.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportarMovimentacoesCsv(rows, usuariosMap)}
            disabled={rows.length === 0}
            className="h-10 px-3 inline-flex items-center gap-2 rounded-xl border border-border bg-surface text-sm font-medium hover:bg-muted disabled:opacity-40"
          >
            <Download size={16} strokeWidth={2} /> Exportar CSV
          </button>
          <button
            type="button"
            onClick={() => setShowSheet(true)}
            className="h-10 px-4 inline-flex items-center gap-2 rounded-xl bg-brasa text-brasa-foreground text-sm font-semibold hover:opacity-95 motion-safe:active:scale-[0.97] motion-safe:transition-transform duration-[80ms]"
          >
            <Plus size={16} strokeWidth={2} /> Nova operação
          </button>
        </div>
      </header>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Kpi
          label="Saldo do período"
          valor={kpis.saldo}
          tone={kpis.saldo >= 0 ? "success" : "destructive"}
          icon={Wallet}
        />
        <Kpi label="Entradas" valor={kpis.entradas} tone="success" icon={ArrowDownToLine} />
        <Kpi label="Saídas" valor={-kpis.saidas} tone="destructive" icon={ArrowUpFromLine} />
      </div>

      {/* Toolbar */}
      <div className="bg-surface rounded-2xl p-3 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-xl bg-canvas p-1">
          {chipsPeriodo.map((c) => (
            <button
              key={c.v}
              type="button"
              onClick={() => setPeriodo(c.v)}
              className={cn(
                "h-9 px-3 rounded-lg text-sm font-medium transition-colors",
                periodo === c.v
                  ? "bg-surface shadow-sm text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {c.label}
            </button>
          ))}
        </div>

        {periodo === "custom" && (
          <div className="flex items-center gap-1">
            <input
              type="date"
              value={customIni}
              onChange={(e) => setCustomIni(e.target.value)}
              className="h-9 px-2 rounded-lg border border-border bg-surface text-sm font-mono"
            />
            <span className="text-muted-foreground text-sm">→</span>
            <input
              type="date"
              value={customFim}
              onChange={(e) => setCustomFim(e.target.value)}
              className="h-9 px-2 rounded-lg border border-border bg-surface text-sm font-mono"
            />
          </div>
        )}

        <select
          value={tipo}
          onChange={(e) => setTipo(e.target.value as typeof tipo)}
          className="h-9 px-3 rounded-xl border border-border bg-surface text-sm font-medium"
        >
          <option value="todos">Todos</option>
          <option value="reforco">Reforço</option>
          <option value="sangria">Sangria</option>
          <option value="despesa">Despesa</option>
        </select>

        <div className="relative flex-1 min-w-[200px]">
          <Search
            size={16}
            strokeWidth={2}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por motivo"
            className="h-9 pl-9 pr-3 w-full rounded-xl border border-border bg-surface text-sm"
          />
        </div>
      </div>

      {/* Tabela */}
      <div className="bg-surface rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-muted-foreground text-sm">Carregando…</div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="Nenhuma movimentação no período"
            description="Ajuste o filtro ou registre uma nova operação."
          />
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-canvas text-muted-foreground text-xs uppercase tracking-wider">
              <tr>
                <th className="text-left font-medium px-4 py-3">Data/hora</th>
                <th className="text-left font-medium px-4 py-3">Operação</th>
                <th className="text-left font-medium px-4 py-3">Categoria</th>
                <th className="text-left font-medium px-4 py-3">Motivo</th>
                <th className="text-right font-medium px-4 py-3">Valor</th>
                <th className="text-left font-medium px-4 py-3">Usuário</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const op = operacaoDeMovimento(r.tipo, r.categoria);
                if (!op) return null;
                return (
                  <tr key={r.id} className="border-t border-border hover:bg-canvas/60">
                    <td className="px-4 py-3 font-mono tabular-nums text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(r.criado_em).toLocaleString("pt-BR")}
                    </td>
                    <td className="px-4 py-3">
                      <OpBadge op={op} />
                    </td>
                    <td className="px-4 py-3 text-foreground">{r.categoria ?? "—"}</td>
                    <td className="px-4 py-3 text-foreground/90">
                      {r.motivo ?? <span className="text-muted-foreground">—</span>}
                    </td>
                    <td
                      className={cn(
                        "px-4 py-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap",
                        op === "reforco" ? "text-success" : "text-destructive",
                      )}
                    >
                      {op === "reforco" ? "+ " : "− "}
                      {formatBRL(Number(r.valor))}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      {r.usuario_id ? (usuariosMap[r.usuario_id] ?? "…") : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {tenantId && (
        <OperacoesSheet
          open={showSheet}
          onOpenChange={setShowSheet}
          mode="admin"
          tenantId={tenantId}
          userId={userId}
          onSaved={recarregar}
        />
      )}
    </div>
  );
}

function Kpi({
  label,
  valor,
  tone,
  icon: Icon,
}: {
  label: string;
  valor: number;
  tone: "success" | "destructive";
  icon: typeof Wallet;
}) {
  return (
    <div className="bg-surface rounded-2xl p-4 flex items-start gap-3">
      <span
        className={cn(
          "h-10 w-10 rounded-xl flex items-center justify-center",
          tone === "success" ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive",
        )}
      >
        <Icon size={20} strokeWidth={2} />
      </span>
      <div className="min-w-0">
        <div className="text-xs uppercase tracking-wider text-muted-foreground font-sans">
          {label}
        </div>
        <div
          className={cn(
            "font-display text-2xl font-bold tabular-nums mt-1",
            tone === "success" ? "text-success" : "text-destructive",
          )}
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {formatBRL(valor)}
        </div>
      </div>
    </div>
  );
}

function OpBadge({ op }: { op: OperacaoVisivel }) {
  const styles =
    op === "reforco"
      ? { bg: "bg-success/15", text: "text-success", Icon: ArrowDownToLine }
      : op === "sangria"
        ? { bg: "bg-destructive/15", text: "text-destructive", Icon: ArrowUpFromLine }
        : { bg: "bg-warning/20", text: "text-warning", Icon: Receipt };
  const { bg, text, Icon } = styles;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-xs font-semibold font-sans",
        bg,
        text,
      )}
    >
      <Icon size={13} strokeWidth={2.5} />
      {OPERACAO_LABEL[op]}
    </span>
  );
}
