import { Link, useParams, useRouterState } from "@tanstack/react-router";
import {
  LayoutGrid,
  Receipt,
  Utensils,
  Package,
  BarChart3,
  Users,
  Settings,
  ClipboardList,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useAdmin } from "@/contexts/AdminContext";

type Item = {
  to:
    | "/$slug/admin"
    | "/$slug/admin/pedidos"
    | "/$slug/admin/mesas"
    | "/$slug/admin/cardapio"
    | "/$slug/admin/estoque"
    | "/$slug/admin/caixa"
    | "/$slug/admin/relatorios"
    | "/$slug/admin/equipe"
    | "/$slug/admin/ajustes";
  label: string;
  icon: LucideIcon;
  badge?: number;
};

export function AdminSidebar() {
  const { pedidosNovos, estoqueCriticos } = useAdmin();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { slug = "" } = useParams({ strict: false }) as { slug?: string };

  const items: Item[] = [
    { to: "/$slug/admin", label: "Visão geral", icon: LayoutGrid },
    { to: "/$slug/admin/pedidos", label: "Pedidos", icon: Receipt, badge: pedidosNovos },
    { to: "/$slug/admin/mesas", label: "Mesas", icon: ClipboardList },
    { to: "/$slug/admin/cardapio", label: "Cardápio", icon: Utensils },
    { to: "/$slug/admin/estoque", label: "Estoque", icon: Package, badge: estoqueCriticos },
    { to: "/$slug/admin/caixa", label: "Caixa", icon: Wallet },
    { to: "/$slug/admin/relatorios", label: "Relatórios", icon: BarChart3 },
    { to: "/$slug/admin/equipe", label: "Equipe", icon: Users },
    { to: "/$slug/admin/ajustes", label: "Ajustes", icon: Settings },
  ];

  const baseAdmin = `/${slug}/admin`;

  return (
    <aside className="fixed inset-y-0 left-0 z-30 w-60 flex flex-col text-inverse-foreground bg-inverse">
      <div className="px-6 pt-7 pb-8">
        <Link to="/$slug/admin" params={{ slug }} className="inline-flex items-center">
          <img src="/brand/horizontal-mono-white.svg" alt="ComandaNaMão" className="h-7 w-auto" />
        </Link>
      </div>

      <nav className="flex-1 px-3 space-y-1">
        {items.map((it) => {
          const resolved = it.to.replace("/$slug", `/${slug}`);
          const active =
            it.to === "/$slug/admin"
              ? path === baseAdmin
              : path.startsWith(resolved);
          const Icon = it.icon;
          return (
            <Link
              key={it.to}
              to={it.to}
              params={{ slug }}
              className={[
                "relative flex items-center gap-3 h-11 px-3 rounded-xl text-sm transition-colors",
                active
                  ? "text-brasa-300 bg-[rgba(255,90,31,0.16)]"
                  : "text-white/55 hover:text-white hover:bg-white/[0.04]",
              ].join(" ")}
            >
              <Icon size={20} strokeWidth={2} />
              <span className="font-medium">{it.label}</span>
              {it.badge && it.badge > 0 ? (
                <span
                  className="ml-auto text-[10px] font-semibold tabular px-1.5 h-5 inline-flex items-center justify-center rounded-full bg-brasa text-brasa-foreground brasa-pulse"
                  aria-label={`${it.badge} novos`}
                >
                  {it.badge}
                </span>
              ) : null}
              {active && (
                <span className="absolute right-0 top-1.5 bottom-1.5 w-1 rounded-l bg-brasa" />
              )}
            </Link>
          );
        })}
      </nav>

      <div className="px-6 py-5 text-[11px] uppercase tracking-wider text-white/30">
        v1.0
      </div>
    </aside>
  );
}
