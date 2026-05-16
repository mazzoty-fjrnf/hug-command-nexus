import { Link, useRouterState } from "@tanstack/react-router";
import { Store, BarChart3, Settings, LogOut } from "lucide-react";

type Props = {
  aba: "restaurantes" | "relatorios" | "configuracoes";
  setAba: (a: "restaurantes" | "relatorios" | "configuracoes") => void;
  email: string;
  onLogout: () => void;
};

const items = [
  { id: "restaurantes" as const, label: "Restaurantes", icon: Store },
  { id: "relatorios" as const, label: "Relatórios", icon: BarChart3 },
  { id: "configuracoes" as const, label: "Configurações", icon: Settings },
];

export function CentralSidebar({ aba, setAba, email, onLogout }: Props) {
  return (
    <aside className="w-64 shrink-0 bg-inverse text-inverse-foreground flex flex-col min-h-screen">
      <div className="px-6 py-6">
        <Link to="/central" className="inline-flex items-center">
          <img src="/brand/horizontal-mono-white.svg" alt="ComandaNaMão" className="h-7 w-auto" />
        </Link>
        <p className="text-[11px] uppercase tracking-wider text-white/40 mt-2">Central Master</p>
      </div>

      <nav className="flex-1 px-3 space-y-1">
        {items.map((it) => {
          const ativo = aba === it.id;
          const Icon = it.icon;
          return (
            <button
              key={it.id}
              onClick={() => setAba(it.id)}
              className={`relative w-full flex items-center gap-3 px-3 h-11 rounded-xl text-sm font-medium transition-colors ${
                ativo
                  ? "bg-[rgba(255,90,31,0.16)] text-brasa-300"
                  : "text-white/70 hover:text-inverse-foreground hover:bg-white/5"
              }`}
            >
              {ativo && (
                <span className="absolute right-0 top-1.5 bottom-1.5 w-1 rounded-l-full bg-brasa" />
              )}
              <Icon className="w-5 h-5" strokeWidth={2} />
              {it.label}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="w-9 h-9 rounded-full bg-brasa flex items-center justify-center text-sm font-semibold text-brasa-foreground">
            {email.slice(0, 1).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">Master</p>
            <p className="text-xs text-white/50 truncate font-mono">{email}</p>
          </div>
          <button
            onClick={onLogout}
            className="p-2 rounded-lg text-white/60 hover:text-inverse-foreground hover:bg-white/5"
            title="Sair"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
