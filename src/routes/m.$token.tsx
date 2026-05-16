import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect } from "react";
import { useMesa } from "@/modules/mesas/hooks/useMesa";
import { mesaSession } from "@/modules/mesas/store/mesa-session";

/**
 * Rota pública do QRCode da mesa.
 *   https://app.agilizamesa.com/m/<token>
 * Resolve a mesa, abre sessão local e redireciona para o cardápio do tenant
 * com canal=mesa na querystring.
 */
export const Route = createFileRoute("/m/$token")({
  component: MesaTokenLanding,
});

function MesaTokenLanding() {
  const { token } = Route.useParams();
  const navigate = useNavigate();
  const { mesa, loading, error } = useMesa(token);

  useEffect(() => {
    if (!mesa) return;
    mesaSession.start({
      tenantSlug: mesa.tenant_slug,
      mesaId: mesa.mesa_id,
      token,
    });
    navigate({
      to: "/$slug",
      params: { slug: mesa.tenant_slug },
      search: { canal: "mesa", mesa: String(mesa.mesa_numero) } as Record<string, string>,
      replace: true,
    });
  }, [mesa, token, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas text-foreground">
      {loading && (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Abrindo mesa…
        </div>
      )}
      {error && (
        <div className="text-error text-sm">Não foi possível abrir esta mesa.</div>
      )}
      {!loading && !error && !mesa && (
        <div className="text-sm text-muted-foreground">QR Code inválido ou expirado.</div>
      )}
    </div>
  );
}
