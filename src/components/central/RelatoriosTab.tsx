import { useEffect, useState, useCallback } from "react";
import { useAuthedServerFn } from "@/lib/useAuthedServerFn";
import { ChevronDown, KeyRound, Loader2 } from "lucide-react";
import {
  listTenantsWithStats,
  getTenantReport,
  getTenantDebug,
  resetAdminPassword,
} from "@/lib/central.functions";
import { formatBRL } from "@/lib/format";

type Periodo = "hoje" | "semana" | "mes";

export function RelatoriosTab({ tenantInicial }: { tenantInicial?: string | null }) {
  const fetchList = useAuthedServerFn(listTenantsWithStats);
  const fetchReport = useAuthedServerFn(getTenantReport);

  const [tenants, setTenants] = useState<{ id: string; nome: string }[]>([]);
  const [tenantId, setTenantId] = useState<string>("");
  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const [report, setReport] = useState<{
    pedidos_total: number;
    faturamento: number;
    ticket_medio: number;
    por_modo: Record<string, number>;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchList({}).then((l) => {
      const list = l as { id: string; nome: string }[];
      setTenants(list);
      if (tenantInicial && list.find((t) => t.id === tenantInicial)) setTenantId(tenantInicial);
      else if (list.length) setTenantId(list[0].id);
    });
  }, [fetchList, tenantInicial]);

  useEffect(() => {
    if (!tenantId) return;
    setLoading(true);
    fetchReport({ data: { tenant_id: tenantId, periodo } })
      .then(setReport)
      .finally(() => setLoading(false));
  }, [tenantId, periodo, fetchReport]);

  return (
    <div className="space-y-6">
      <div className="bg-surface rounded-2xl shadow-warm-sm p-5 flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">
            Restaurante
          </label>
          <select
            value={tenantId}
            onChange={(e) => setTenantId(e.target.value)}
            className="w-full h-11 px-3 rounded-xl bg-canvas border border-border focus:border-brasa focus:outline-none"
          >
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">Período</label>
          <div className="flex gap-1 bg-canvas p-1 rounded-xl border border-border">
            {(["hoje", "semana", "mes"] as Periodo[]).map((p) => (
              <button
                key={p}
                onClick={() => setPeriodo(p)}
                className={`h-9 px-4 rounded-lg text-sm font-medium capitalize transition-colors ${
                  periodo === p ? "bg-surface shadow-warm-sm text-foreground" : "text-muted-foreground"
                }`}
              >
                {p === "mes" ? "mês" : p}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading || !report ? (
        <div className="bg-surface rounded-2xl shadow-warm-sm p-12 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <MetricCard label="Pedidos" value={report.pedidos_total.toString()} />
          <MetricCard label="Faturamento" value={formatBRL(report.faturamento)} />
          <MetricCard label="Ticket médio" value={formatBRL(report.ticket_medio)} />
          <div className="bg-surface rounded-2xl shadow-warm-sm p-5 sm:col-span-3">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
              Pedidos por modo
            </p>
            <div className="flex flex-wrap gap-3">
              {(["mesa", "balcao", "delivery"] as const).map((m) => (
                <div key={m} className="px-4 py-2 rounded-xl bg-canvas border border-border">
                  <p className="text-xs text-muted-foreground capitalize">{m === "balcao" ? "balcão" : m}</p>
                  <p className="font-display text-2xl tabular">{report.por_modo[m] ?? 0}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tenantId && <DebugSection tenantId={tenantId} />}
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface rounded-2xl shadow-warm-sm p-5">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
        {label}
      </p>
      <p className="font-display text-3xl tabular">{value}</p>
    </div>
  );
}

function DebugSection({ tenantId }: { tenantId: string }) {
  const fetchDebug = useAuthedServerFn(getTenantDebug);
  const reset = useAuthedServerFn(resetAdminPassword);
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{
    plano: string | null;
    configuracoes: {
      tempo_estimado_minutos: number;
      modo_rush_ativo: boolean;
      delivery_ativo: boolean;
      balcao_ativo: boolean;
      mesa_ativo: boolean;
    } | null;
    erros: { id: string; endpoint: string | null; status: number | null; criado_em: string }[];
  } | null>(null);
  const [novaSenha, setNovaSenha] = useState("");
  const [resetando, setResetando] = useState(false);

  const reload = useCallback(() => {
    fetchDebug({ data: { tenant_id: tenantId } }).then(setData);
  }, [fetchDebug, tenantId]);

  useEffect(() => {
    if (open) reload();
  }, [open, reload]);

  async function handleReset() {
    if (novaSenha.length < 8) {
      alert("Senha deve ter pelo menos 8 caracteres");
      return;
    }
    setResetando(true);
    try {
      await reset({ data: { tenant_id: tenantId, nova_senha: novaSenha } });
      alert("Senha do admin atualizada");
      setNovaSenha("");
    } catch (e) {
      alert(e instanceof Error ? e.message : "Falha");
    } finally {
      setResetando(false);
    }
  }

  return (
    <div className="bg-surface rounded-2xl shadow-warm-sm overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-6 py-4 hover:bg-canvas/50"
      >
        <div className="text-left">
          <p className="font-display text-lg">Debug</p>
          <p className="text-xs text-muted-foreground">
            Resetar senha, inspecionar configurações e ver últimos erros
          </p>
        </div>
        <ChevronDown
          className={`w-5 h-5 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="px-6 pb-6 space-y-6 border-t border-border pt-5">
          <section>
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
              Resetar senha do admin
            </h4>
            <div className="flex gap-2">
              <input
                type="text"
                value={novaSenha}
                onChange={(e) => setNovaSenha(e.target.value)}
                placeholder="Nova senha (mín. 8)"
                className="flex-1 h-11 px-3 rounded-xl bg-canvas border border-border focus:border-brasa focus:outline-none font-mono"
              />
              <button
                onClick={handleReset}
                disabled={resetando}
                className="h-11 px-4 rounded-xl bg-warning hover:bg-warning/90 text-inverse font-medium flex items-center gap-2 disabled:opacity-50"
              >
                {resetando ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                Resetar
              </button>
            </div>
          </section>

          <section>
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
              Configurações
            </h4>
            {!data?.configuracoes ? (
              <p className="text-sm text-muted-foreground">Sem configurações.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
                <Info label="Plano" value={data.plano ?? "—"} />
                <Info
                  label="Tempo estimado"
                  value={`${data.configuracoes.tempo_estimado_minutos} min`}
                />
                <Info label="Modo rush" value={data.configuracoes.modo_rush_ativo ? "ativo" : "inativo"} />
                <Info label="Delivery" value={data.configuracoes.delivery_ativo ? "ativo" : "inativo"} />
                <Info label="Balcão" value={data.configuracoes.balcao_ativo ? "ativo" : "inativo"} />
                <Info label="Mesa" value={data.configuracoes.mesa_ativo ? "ativo" : "inativo"} />
              </div>
            )}
          </section>

          <section>
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
              Últimos 20 erros
            </h4>
            {!data?.erros?.length ? (
              <p className="text-sm text-muted-foreground">Nenhum erro registrado.</p>
            ) : (
              <div className="border border-border rounded-xl overflow-hidden">
                <table className="w-full text-xs font-mono">
                  <thead className="bg-canvas text-muted-foreground">
                    <tr>
                      <th className="text-left px-3 py-2">Endpoint</th>
                      <th className="text-left px-3 py-2">Status</th>
                      <th className="text-left px-3 py-2">Quando</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.erros.map((e) => (
                      <tr key={e.id} className="border-t border-border">
                        <td className="px-3 py-2 truncate max-w-xs">{e.endpoint ?? "—"}</td>
                        <td className="px-3 py-2 text-error">{e.status ?? "—"}</td>
                        <td className="px-3 py-2 text-muted-foreground">
                          {new Date(e.criado_em).toLocaleString("pt-BR")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-canvas rounded-lg px-3 py-2 border border-border">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="text-sm font-medium capitalize">{value}</p>
    </div>
  );
}
