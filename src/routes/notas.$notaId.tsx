import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { ChevronRight, ArrowLeft } from "lucide-react";
import { NotaFiscalStatus } from "@/modules/fiscal/components/NotaFiscalStatus";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/notas/$notaId")({
  component: NotaFiscalPage,
  beforeLoad: async ({ params }) => {
    if (typeof window === "undefined") return;
    const { data: sess } = await supabase.auth.getSession();
    if (!sess.session) {
      throw redirect({ to: "/login" });
    }
    // Verifica vínculo do usuário com o tenant da nota.
    const [{ data: nota }, { data: u }] = await Promise.all([
      supabase
        .from("notas_fiscais")
        .select("tenant_id")
        .eq("id", params.notaId)
        .maybeSingle(),
      supabase
        .from("usuarios")
        .select("tenant_id, papel")
        .eq("email", sess.session.user.email!)
        .maybeSingle(),
    ]);
    if (!nota || !u) {
      throw redirect({ to: "/login" });
    }
    if (u.papel !== "master" && u.tenant_id !== nota.tenant_id) {
      throw redirect({ to: "/login" });
    }
  },
  head: () => ({
    meta: [{ title: "Nota Fiscal" }],
  }),
});

function NotaFiscalPage() {
  const { notaId } = Route.useParams();

  return (
    <div className="page-enter min-h-screen bg-canvas font-sans">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="w-4 h-4" /> Voltar
        </button>

        <nav className="flex items-center gap-1 text-xs text-muted-foreground mb-6">
          <Link to="/" className="hover:text-foreground">
            Dashboard
          </Link>
          <ChevronRight className="w-3 h-3" />
          <span>Notas Fiscais</span>
          <ChevronRight className="w-3 h-3" />
          <span className="font-mono">#{notaId.slice(0, 8)}</span>
        </nav>

        <h1 className="font-display text-2xl mb-6">Nota Fiscal</h1>

        <NotaFiscalStatus nota_id={notaId} modo="pagina" />
      </div>
    </div>
  );
}
