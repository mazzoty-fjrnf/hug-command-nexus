import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, ArrowLeft } from "lucide-react";
import { z } from "zod";

const schema = z.string().trim().email("E-mail inválido").max(160);

export const Route = createFileRoute("/recuperar-senha")({
  component: RecuperarSenha,
  head: () => ({
    meta: [{ title: "Recuperar senha — ComandaNaMão" }],
  }),
});

function RecuperarSenha() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    const parsed = schema.safeParse(email);
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? "E-mail inválido");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
        redirectTo: `${window.location.origin}/redefinir-senha`,
      });
      if (error) throw error;
      setEnviado(true);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha ao enviar e-mail");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-inverse text-inverse-foreground flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <button
          onClick={() => navigate({ to: "/login" })}
          className="text-sm text-white/50 hover:text-white inline-flex items-center gap-1 mb-6"
        >
          <ArrowLeft size={14} /> Voltar
        </button>

        <h1 className="font-display text-2xl">Recuperar senha</h1>
        <p className="mt-2 text-sm text-white/50">
          Vamos enviar um link pro seu e-mail pra você criar uma nova senha.
        </p>

        {enviado ? (
          <div className="mt-8 p-5 rounded-xl bg-success/10 border border-success/20 text-sm">
            <p className="font-medium text-success">Link enviado.</p>
            <p className="mt-1 text-white/70">
              Confira a caixa de entrada (e o spam) de <strong>{email}</strong>.
            </p>
            <Link
              to="/login"
              className="mt-4 inline-block text-sm text-brasa hover:underline"
            >
              Voltar pro login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <div>
              <label className="block text-xs font-medium text-white/60 mb-1.5">E-mail</label>
              <input
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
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
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Enviar link"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}