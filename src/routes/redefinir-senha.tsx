import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import { registrarAuditoria } from "@/lib/auditoria";
import { assertPasswordNotPwned } from "@/lib/hibp";
import { z } from "zod";

const schema = z
  .object({
    senha: z.string().min(8, "Use ao menos 8 caracteres").max(72),
    confirmar: z.string(),
  })
  .refine((d) => d.senha === d.confirmar, {
    message: "As senhas não coincidem",
    path: ["confirmar"],
  });

export const Route = createFileRoute("/redefinir-senha")({
  component: RedefinirSenha,
  head: () => ({
    meta: [{ title: "Definir nova senha — ComandaNaMão" }],
  }),
});

function RedefinirSenha() {
  const navigate = useNavigate();
  const [senha, setSenha] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pronto, setPronto] = useState(false);

  // Supabase processa o hash #access_token e abre sessão temporária.
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setPronto(true);
    });
    // Se já existe sessão (reload), libera form
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setPronto(true);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    const parsed = schema.safeParse({ senha, confirmar });
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? "Dados inválidos");
      return;
    }
    setLoading(true);
    try {
      await assertPasswordNotPwned(parsed.data.senha);
      const { data: sess } = await supabase.auth.getSession();
      const email = sess.session?.user.email;
      const { error } = await supabase.auth.updateUser({ password: parsed.data.senha });
      if (error) throw error;
      if (email) {
        const { data: u } = await supabase
          .from("usuarios")
          .select("tenant_id")
          .eq("email", email)
          .maybeSingle();
        if (u?.tenant_id) {
          await registrarAuditoria({
            tenantId: u.tenant_id,
            acao: "senha.redefinir",
            detalhes: { via: "reset_link" },
          }).catch(() => {});
        }
      }
      await supabase.auth.signOut();
      navigate({ to: "/login" });
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha ao alterar senha");
    } finally {
      setLoading(false);
    }
  }

  if (!pronto) {
    return (
      <main className="min-h-screen bg-inverse text-inverse-foreground flex items-center justify-center px-6">
        <div className="text-center">
          <Loader2 className="w-6 h-6 animate-spin text-white/60 mx-auto" />
          <p className="mt-3 text-sm text-white/50">Validando link…</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-inverse text-inverse-foreground flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <h1 className="font-display text-2xl">Nova senha</h1>
        <p className="mt-2 text-sm text-white/50">Defina uma senha nova pra acessar o painel.</p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          <div>
            <label className="block text-xs font-medium text-white/60 mb-1.5">Senha</label>
            <input
              type="password"
              required
              autoFocus
              autoComplete="new-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="w-full h-12 px-4 rounded-xl bg-white/5 border border-white/10 focus:border-brasa focus:outline-none focus:ring-2 focus:ring-brasa/30"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-white/60 mb-1.5">Confirmar</label>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={confirmar}
              onChange={(e) => setConfirmar(e.target.value)}
              className="w-full h-12 px-4 rounded-xl bg-white/5 border border-white/10 focus:border-brasa focus:outline-none focus:ring-2 focus:ring-brasa/30"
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
            className="w-full h-12 rounded-xl bg-brasa hover:bg-brasa/90 text-brasa-foreground font-medium transition active:scale-[0.97] disabled:opacity-50 flex items-center justify-center"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Salvar senha"}
          </button>
        </form>
      </div>
    </main>
  );
}