import { useEffect } from "react";
import { Bell, Search, LogOut, Package } from "lucide-react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { toast } from "sonner";
import { useAdmin } from "@/contexts/AdminContext";
import { ChamadasGarcomBadge } from "@/components/admin/ChamadasGarcomBadge";

const TITULOS: Record<string, string> = {
  "/admin": "Visão geral",
  "/admin/pedidos": "Pedidos",
  "/admin/mesas": "Mesas",
  "/admin/cardapio": "Cardápio",
  "/admin/estoque": "Estoque",
  "/admin/relatorios": "Relatórios",
  "/admin/equipe": "Equipe",
  "/admin/ajustes": "Ajustes",
};

function tituloPara(path: string): string {
  // Normaliza /<slug>/admin/... -> /admin/...
  const idx = path.indexOf("/admin");
  const norm = idx >= 0 ? path.slice(idx) : path;
  // remove eventual trailing slash
  const clean = norm.length > 1 && norm.endsWith("/") ? norm.slice(0, -1) : norm;
  if (TITULOS[clean]) return TITULOS[clean];
  // match mais específico primeiro (chave mais longa)
  const keys = Object.keys(TITULOS).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (key !== "/admin" && clean.startsWith(key)) return TITULOS[key];
  }
  return "Visão geral";
}

export function AdminTopbar({ pathname }: { pathname: string }) {
  const { user, tenant, pedidosNovos, marcarVistos, signOut, estoqueCriticos } = useAdmin();
  const titulo = tituloPara(pathname);
  const navigate = useNavigate();
  const params = useParams({ strict: false }) as { slug?: string };
  const slug = params.slug;

  useEffect(() => {
    if (!tenant?.id || estoqueCriticos <= 0 || !slug) return;
    const key = `estoque-alerta-${tenant.id}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    toast.warning(
      `${estoqueCriticos} ${estoqueCriticos === 1 ? "item crítico" : "itens críticos"} no estoque`,
      {
        description: "Reponha o quanto antes para evitar ruptura.",
        icon: <Package size={18} strokeWidth={2} />,
        duration: 8000,
        action: {
          label: "Ver estoque",
          onClick: () => navigate({ to: "/$slug/admin/estoque", params: { slug } }),
        },
      },
    );
  }, [tenant?.id, estoqueCriticos, slug, navigate]);

  const iniciais = (user?.nome ?? user?.email ?? "?")
    .split(/\s+/)
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 bg-canvas/85 backdrop-blur border-b border-border/60">
      <div className="px-8 pt-5 pb-4 flex items-end gap-6">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground font-medium">
            {tenant?.nome ?? "—"}
            {tenant?.endereco ? ` · ${tenant.endereco}` : ""}
          </p>
          <h1 className="font-display text-[26px] leading-tight mt-1">{titulo}</h1>
        </div>

        <div className="ml-auto flex items-center gap-3">
          <div className="relative w-80 max-w-[40vw]">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              strokeWidth={2}
            />
            <input
              placeholder="Buscar pedido, item, mesa..."
              className="w-full h-11 pl-10 pr-16 rounded-xl bg-surface border border-border text-sm focus:outline-none focus:border-brasa focus:ring-2 focus:ring-brasa/20"
            />
            <kbd className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono text-muted-foreground bg-muted border border-border rounded px-1.5 py-0.5">
              ⌘K
            </kbd>
          </div>

          <ChamadasGarcomBadge
            tenantId={tenant?.id ?? null}
            userId={user?.id ?? null}
          />

          <button
            type="button"
            onClick={marcarVistos}
            className="relative h-11 w-11 inline-flex items-center justify-center rounded-xl bg-surface border border-border hover:border-brasa/40 transition-colors"
            aria-label="Notificações"
          >
            <Bell size={18} strokeWidth={2} />
            {pedidosNovos > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 inline-flex items-center justify-center rounded-full bg-brasa text-brasa-foreground text-[10px] font-semibold tabular">
                {pedidosNovos}
              </span>
            )}
          </button>

          <div className="flex items-center gap-2 pl-3 border-l border-border">
            <div className="w-9 h-9 rounded-full bg-inverse text-inverse-foreground inline-flex items-center justify-center text-xs font-semibold">
              {iniciais}
            </div>
            <button
              onClick={signOut}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-muted text-muted-foreground"
              aria-label="Sair"
            >
              <LogOut size={16} strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
