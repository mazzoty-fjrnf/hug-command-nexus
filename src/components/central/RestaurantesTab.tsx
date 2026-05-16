import { useEffect, useState, useCallback } from "react";
import { useAuthedServerFn } from "@/lib/useAuthedServerFn";
import {
  Store,
  CheckCircle2,
  ShoppingBag,
  TrendingUp,
  Plus,
  Pencil,
  LogIn,
  BarChart3,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { tenantUrl } from "@/lib/tenant-url";
import {
  getCentralStats,
  listTenantsWithStats,
  toggleTenantStatus,
  impersonateAdmin,
} from "@/lib/central.functions";
import { formatBRL, formatDate } from "@/lib/format";
import { NovoTenantModal, EditarTenantModal } from "./TenantModals";
import { AcessoTenantCard, type AcessoTenantInfo } from "./AcessoTenantCard";

type Tenant = {
  id: string;
  slug: string;
  nome: string;
  plano: string;
  ativo: boolean;
  criado_em: string;
  pedidos_mes: number;
  admin_email: string | null;
};

const planoStyles: Record<string, string> = {
  balcao: "bg-secondary text-secondary-foreground",
  completo: "bg-brasa/15 text-brasa",
  empresarial: "bg-limao/30 text-limao-foreground",
  // legado
  basico: "bg-secondary text-secondary-foreground",
  restaurante: "bg-brasa/15 text-brasa",
  bar: "bg-limao/30 text-limao-foreground",
};

export function RestaurantesTab({ onAbrirRelatorio }: { onAbrirRelatorio: (id: string) => void }) {
  const fetchStats = useAuthedServerFn(getCentralStats);
  const fetchList = useAuthedServerFn(listTenantsWithStats);
  const toggle = useAuthedServerFn(toggleTenantStatus);
  const imper = useAuthedServerFn(impersonateAdmin);

  const [stats, setStats] = useState<{
    totalTenants: number;
    tenantsAtivos: number;
    pedidosHoje: number;
    faturamentoMes: number;
  } | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [novoOpen, setNovoOpen] = useState(false);
  const [editTenant, setEditTenant] = useState<Tenant | null>(null);
  const [acessoInfo, setAcessoInfo] = useState<AcessoTenantInfo | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [s, l] = await Promise.all([fetchStats({}), fetchList({})]);
      setStats(s);
      setTenants(l as Tenant[]);
    } finally {
      setLoading(false);
    }
  }, [fetchStats, fetchList]);

  useEffect(() => {
    reload();
  }, [reload]);

  async function handleToggle(t: Tenant) {
    const novoStatus = !t.ativo;
    if (
      !confirm(`${novoStatus ? "Ativar" : "Desativar"} o restaurante "${t.nome}"?`)
    )
      return;
    setTenants((prev) => prev.map((x) => (x.id === t.id ? { ...x, ativo: novoStatus } : x)));
    try {
      await toggle({ data: { id: t.id, ativo: novoStatus } });
    } catch {
      reload();
    }
  }

  async function handleImpersonate(t: Tenant) {
    try {
      const res = await imper({ data: { tenant_id: t.id } });
      alert(res.message ?? `Link enviado para ${res.email}`);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Falha ao impersonar");
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Store} label="Total de tenants" value={stats?.totalTenants ?? 0} />
        <StatCard icon={CheckCircle2} label="Tenants ativos" value={stats?.tenantsAtivos ?? 0} accent="success" />
        <StatCard icon={ShoppingBag} label="Pedidos hoje" value={stats?.pedidosHoje ?? 0} />
        <StatCard
          icon={TrendingUp}
          label="Faturamento do mês"
          value={formatBRL(stats?.faturamentoMes ?? 0)}
          accent="brasa"
        />
      </div>

      <div className="bg-surface rounded-2xl shadow-warm-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="font-display text-lg">Restaurantes</h2>
          <button
            onClick={() => setNovoOpen(true)}
            className="h-11 px-4 rounded-xl bg-brasa hover:bg-brasa/90 text-brasa-foreground font-medium transition-all active:scale-[0.97] flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Novo restaurante
          </button>
        </div>

        {loading ? (
          <div className="p-12 flex justify-center text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : tenants.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground text-sm">
            Nenhum restaurante cadastrado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs uppercase tracking-wider text-muted-foreground bg-canvas">
                <tr>
                  <th className="text-left font-medium px-6 py-3">Nome</th>
                  <th className="text-left font-medium px-4 py-3">Slug</th>
                  <th className="text-left font-medium px-4 py-3">Plano</th>
                  <th className="text-left font-medium px-4 py-3">Status</th>
                  <th className="text-right font-medium px-4 py-3 tabular">Pedidos no mês</th>
                  <th className="text-left font-medium px-4 py-3">Cadastro</th>
                  <th className="text-right font-medium px-6 py-3">Ações</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map((t) => (
                  <tr key={t.id} className="border-t border-border hover:bg-canvas/50">
                    <td className="px-6 py-3 font-medium">{t.nome}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{t.slug}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-md text-xs font-medium capitalize ${
                          planoStyles[t.plano] ?? "bg-secondary text-secondary-foreground"
                        }`}
                      >
                        {t.plano}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => handleToggle(t)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                          t.ativo ? "bg-success" : "bg-border"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            t.ativo ? "translate-x-6" : "translate-x-1"
                          }`}
                        />
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right tabular font-mono">{t.pedidos_mes}</td>
                    <td className="px-4 py-3 text-muted-foreground">{formatDate(t.criado_em)}</td>
                    <td className="px-6 py-3">
                      <div className="flex justify-end gap-1">
                        <ActionBtn title="Abrir cardápio" onClick={() => window.open(tenantUrl(t.slug), "_blank")}>
                          <ExternalLink className="w-4 h-4" />
                        </ActionBtn>
                        <ActionBtn title="Editar" onClick={() => setEditTenant(t)}>
                          <Pencil className="w-4 h-4" />
                        </ActionBtn>
                        <ActionBtn title="Impersonar admin" onClick={() => handleImpersonate(t)}>
                          <LogIn className="w-4 h-4" />
                        </ActionBtn>
                        <ActionBtn title="Ver relatório" onClick={() => onAbrirRelatorio(t.id)}>
                          <BarChart3 className="w-4 h-4" />
                        </ActionBtn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <NovoTenantModal
        open={novoOpen}
        onClose={() => setNovoOpen(false)}
        onSaved={(info) => {
          reload();
          if (info) setAcessoInfo(info);
        }}
      />
      <EditarTenantModal
        open={!!editTenant}
        tenant={editTenant}
        onClose={() => setEditTenant(null)}
        onSaved={reload}
      />
      <AcessoTenantCard info={acessoInfo} onClose={() => setAcessoInfo(null)} />
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: typeof Store;
  label: string;
  value: number | string;
  accent?: "brasa" | "success";
}) {
  const iconBg =
    accent === "brasa" ? "bg-brasa/10 text-brasa" : accent === "success" ? "bg-success/10 text-success" : "bg-secondary text-foreground";
  return (
    <div className="bg-surface rounded-2xl shadow-warm-sm p-5 hover:shadow-warm-md transition-shadow">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {label}
        </span>
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${iconBg}`}>
          <Icon className="w-4 h-4" strokeWidth={2} />
        </div>
      </div>
      <p className="font-display text-3xl tabular">{value}</p>
    </div>
  );
}

function ActionBtn({
  children,
  title,
  onClick,
}: {
  children: React.ReactNode;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className="p-2 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
    >
      {children}
    </button>
  );
}
