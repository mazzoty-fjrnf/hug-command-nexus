import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { CentralSidebar } from "@/components/central/CentralSidebar";
import { RestaurantesTab } from "@/components/central/RestaurantesTab";
import { RelatoriosTab } from "@/components/central/RelatoriosTab";
import { ConfiguracoesTab } from "@/components/central/ConfiguracoesTab";

type Aba = "restaurantes" | "relatorios" | "configuracoes";

export const Route = createFileRoute("/central/")({
  component: CentralDashboard,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/central/login" });
    const { data: u } = await supabase
      .from("usuarios")
      .select("papel")
      .eq("email", data.session.user.email!)
      .maybeSingle();
    if (u?.papel !== "master") {
      await supabase.auth.signOut();
      throw redirect({
        to: "/central/login",
        search: { erro: "acesso-negado" },
      });
    }
  },
});

function CentralDashboard() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [aba, setAba] = useState<Aba>("restaurantes");
  const [tenantInicial, setTenantInicial] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? ""));
  }, []);

  async function handleLogout() {
    await supabase.auth.signOut();
    navigate({ to: "/central/login" });
  }

  function abrirRelatorio(tenantId: string) {
    setTenantInicial(tenantId);
    setAba("relatorios");
  }

  const titulos: Record<Aba, string> = {
    restaurantes: "Restaurantes",
    relatorios: "Relatórios",
    configuracoes: "Configurações",
  };

  return (
    <div className="flex min-h-screen bg-canvas">
      <CentralSidebar aba={aba} setAba={setAba} email={email} onLogout={handleLogout} />

      <main className="flex-1 min-w-0">
        <header className="px-8 py-6 border-b border-border bg-surface">
          <h1 className="font-display text-2xl">{titulos[aba]}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {aba === "restaurantes" && "Gerencie todos os restaurantes da plataforma"}
            {aba === "relatorios" && "Analise pedidos, faturamento e operação por tenant"}
            {aba === "configuracoes" && "Ajustes globais da Central"}
          </p>
        </header>

        <div className="p-8">
          {aba === "restaurantes" && <RestaurantesTab onAbrirRelatorio={abrirRelatorio} />}
          {aba === "relatorios" && <RelatoriosTab tenantInicial={tenantInicial} />}
          {aba === "configuracoes" && <ConfiguracoesTab />}
        </div>
      </main>
    </div>
  );
}
