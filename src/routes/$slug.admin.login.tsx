import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import { useTenant } from "@/hooks/use-tenant";
import { rotaPorPapel } from "@/lib/tenant-guard";
import { registrarAuditoria } from "@/lib/auditoria";
import { z } from "zod";

const ROLES_VALIDOS = ["admin", "caixa", "cozinha", "garcom", "master"];

const credentialsSchema = z.object({
  email: z.string().trim().email("E-mail inválido").max(160),
  senha: z.string().min(6, "Senha muito curta").max(72),
});

export const Route = createFileRoute("/$slug/admin/login")({
  component: AdminLogin,
  beforeLoad: async ({ params }) => {
    if (typeof window === "undefined") return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;
    // Já logado: redireciona por papel se pertencer ao tenant
    const { data: t } = await supabase
      .from("tenants").select("id").eq("slug", params.slug).maybeSingle();
    if (!t) return;
    const { data: u } = await supabase
      .from("usuarios").select("papel, tenant_id")
      .eq("email", data.session.user.email!).maybeSingle();
    if (!u) return;
    if (u.papel !== "master" && u.tenant_id !== t.id) return;
    const { redirect } = await import("@tanstack/react-router");
    throw redirect(rotaPorPapel(params.slug, u.papel));
  },
});

function AdminLogin() {
  const navigate = useNavigate();
  const { tenant, slug, loading: tenantLoading } = useTenant();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (tenantLoading) return;
    if (!tenant || !tenant.ativo) {
      navigate({ to: "/", replace: true });
    }
  }, [tenant, tenantLoading, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!tenant || !slug) return;
    setErro(null);
    const parsed = credentialsSchema.safeParse({ email, senha });
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? "Dados inválidos");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.senha,
      });
      if (error) throw error;
      const { data: u } = await supabase
        .from("usuarios")
        .select("papel, tenant_id")
        .eq("email", parsed.data.email)
        .maybeSingle();
      if (!u || !ROLES_VALIDOS.includes(u.papel)) {
        await supabase.auth.signOut();
        throw new Error("Conta não encontrada neste restaurante");
      }
      if (u.papel !== "master" && u.tenant_id !== tenant.id) {
        await supabase.auth.signOut();
        throw new Error("Conta não encontrada neste restaurante");
      }
      await registrarAuditoria({
        tenantId: tenant.id,
        acao: "login.admin",
        alvoTipo: "usuario",
        detalhes: {
          papel: u.papel,
          tenant_slug: slug,
          via: "admin.login",
        },
      });
      const dest = rotaPorPapel(slug, u.papel);
      navigate(dest);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha ao entrar");
    } finally {
      setLoading(false);
    }
  }

  if (tenantLoading || !tenant) {
    return (
      <main className="min-h-screen bg-inverse text-inverse-foreground flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-white/60" />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-inverse text-inverse-foreground flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <div className="text-center mb-10 flex flex-col items-center">
          {tenant.logo_url ? (
            <img src={tenant.logo_url} alt={tenant.nome} className="h-14 w-14 rounded-2xl object-cover" />
          ) : (
            <div className="h-14 w-14 rounded-2xl bg-brasa/20 text-brasa flex items-center justify-center font-display text-xl">
              {tenant.nome.charAt(0).toUpperCase()}
            </div>
          )}
          <h1 className="mt-4 font-display text-2xl">{tenant.nome}</h1>
          <p className="mt-1 text-sm text-white/50">Painel do restaurante</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-white/60 mb-1.5">E-mail</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-12 px-4 rounded-xl bg-white/5 border border-white/10 focus:border-brasa focus:outline-none focus:ring-2 focus:ring-brasa/30 text-inverse-foreground placeholder:text-white/30"
            />
          </div>
          <div>
            <div className="flex items-baseline justify-between mb-1.5">
              <label className="block text-xs font-medium text-white/60">Senha</label>
              <Link to="/recuperar-senha" className="text-xs text-brasa hover:underline">
                Esqueci minha senha
              </Link>
            </div>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="w-full h-12 px-4 rounded-xl bg-white/5 border border-white/10 focus:border-brasa focus:outline-none focus:ring-2 focus:ring-brasa/30 text-inverse-foreground"
            />
          </div>

          {erro && (
            <div className="text-sm text-error bg-error/10 border border-error/20 rounded-lg px-3 py-2">
              {erro}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-xl bg-brasa hover:bg-brasa/90 text-brasa-foreground font-medium transition-all active:scale-[0.97] disabled:opacity-50 flex items-center justify-center"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Entrar"}
          </button>
        </form>
      </div>
    </main>
  );
}
