import { createFileRoute, useRouter, redirect } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import { z } from "zod";

const credentialsSchema = z.object({
  email: z.string().trim().email("E-mail inválido").max(160),
  senha: z.string().min(6, "Senha muito curta").max(72),
});

const MASTER_EMAIL = "master@comanda.app";
let centralLoginRedirectInProgress = false;

const MENSAGENS_ERRO: Record<string, string> = {
  "acesso-negado": "Esta conta não tem acesso ao Central",
};

export const Route = createFileRoute("/central/login")({
  component: CentralLogin,
  validateSearch: (search: Record<string, unknown>) => ({
    erro: typeof search.erro === "string" ? search.erro : undefined,
  }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      const { data: u } = await supabase
        .from("usuarios")
        .select("papel")
        .eq("email", data.session.user.email!)
        .maybeSingle();
      if (u?.papel === "master") throw redirect({ to: "/central" });
    }
  },
});

function CentralLogin() {
  const router = useRouter();
  const { erro: erroParam } = Route.useSearch();
  const mountedRef = useRef(false);
  const [email, setEmail] = useState(MASTER_EMAIL);
  const [senha, setSenha] = useState("");
  const [loading, setLoading] = useState(() => centralLoginRedirectInProgress);
  const [erro, setErro] = useState<string | null>(
    erroParam ? MENSAGENS_ERRO[erroParam] ?? "Não foi possível entrar" : null,
  );
  const hint: string | null = null;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || centralLoginRedirectInProgress) return;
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
      centralLoginRedirectInProgress = true;
      if (mountedRef.current) setLoading(true);
      await router.navigate({ to: "/central", replace: true });
    } catch (err) {
      centralLoginRedirectInProgress = false;
      if (!mountedRef.current) return;
      setErro(err instanceof Error ? err.message : "Falha ao entrar");
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-inverse text-inverse-foreground flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <div className="text-center mb-10 flex flex-col items-center">
          <img src="/brand/horizontal-color-dark.svg" alt="ComandaNaMão" className="h-10 w-auto" />
          <p className="mt-3 text-sm text-white/50">Central Master</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <fieldset disabled={loading} className="space-y-4 contents">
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
              <label className="block text-xs font-medium text-white/60 mb-1.5">Senha</label>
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
            {hint && (
              <div className="text-xs text-limao/90 bg-limao/10 border border-limao/20 rounded-lg px-3 py-2">
                {hint}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl bg-brasa hover:bg-brasa/90 text-brasa-foreground font-medium transition-all active:scale-[0.97] disabled:opacity-50 flex items-center justify-center"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" /> Entrando…
                </span>
              ) : (
                "Entrar"
              )}
            </button>
          </fieldset>
        </form>
      </div>
      {loading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-inverse/80 backdrop-blur-sm cursor-wait">
          <div className="flex items-center gap-3 rounded-2xl bg-white/10 px-5 py-4 text-sm font-medium text-inverse-foreground shadow-warm">
            <Loader2 className="h-5 w-5 animate-spin" />
            Entrando…
          </div>
        </div>
      )}
    </main>
  );
}
