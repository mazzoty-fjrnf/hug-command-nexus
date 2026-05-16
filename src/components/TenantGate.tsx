import { useLocation } from "@tanstack/react-router";
import { type ReactNode } from "react";
import { useTenant } from "@/hooks/use-tenant";
import { Phone, MapPin, AlertTriangle } from "lucide-react";

/**
 * Decide se a rota atual precisa de tenant.
 * Rotas /central/* e /central são exceção (painel master).
 */
function rotaPrecisaDeTenant(pathname: string): boolean {
  if (pathname === "/central" || pathname.startsWith("/central/")) return false;
  if (pathname === "/") return false;
  if (pathname === "/entrar" || pathname.startsWith("/entrar/")) return false;
  if (pathname === "/login") return false;
  if (pathname === "/recuperar-senha") return false;
  if (pathname === "/redefinir-senha") return false;
  if (pathname.startsWith("/acompanhar/")) return false;
  if (pathname.startsWith("/comprovante/")) return false;
  if (pathname === "/demo" || pathname.startsWith("/demo/")) return false;
  if (pathname === "/demo1" || pathname.startsWith("/demo1/")) return false;
  return true;
}

function ComandaLogo({ size = 28 }: { size?: number }) {
  return (
    <img
      src="/brand/lockup-color-transparent.svg"
      alt="ComandaNaMão"
      style={{ height: size * 1.6, width: "auto" }}
    />
  );
}

function TelaCarregando() {
  return (
    <div
      className="flex min-h-screen items-center justify-center"
      style={{ background: "#FBF8F4" }}
    >
      <div className="flex flex-col items-center gap-3 opacity-70">
        <ComandaLogo size={28} />
        <span className="text-xs uppercase tracking-widest text-stone-500">
          carregando…
        </span>
      </div>
    </div>
  );
}

function TelaTenantNaoEncontrado({ slug }: { slug: string | null }) {
  return (
    <div
      className="flex min-h-screen items-center justify-center px-4"
      style={{ background: "#FBF8F4" }}
    >
      <div className="max-w-md text-center">
        <div className="flex justify-center mb-6">
          <ComandaLogo size={32} />
        </div>
        <h1
          style={{
            fontFamily: "var(--font-display)",
            fontWeight: 800,
            fontSize: 64,
            color: "#0B0B0F",
            lineHeight: 1,
          }}
        >
          404
        </h1>
        <h2
          className="mt-4"
          style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 22 }}
        >
          Restaurante não encontrado
        </h2>
        <p className="mt-3 text-sm text-stone-500">
          {slug ? (
            <>
              Não existe nenhum restaurante com o endereço{" "}
              <span
                className="font-mono px-1.5 py-0.5 rounded bg-stone-100"
                style={{ fontFamily: "var(--font-mono)" }}
              >
                {slug}
              </span>
              .
            </>
          ) : (
            "Endereço inválido."
          )}
        </p>
        <p className="mt-2 text-xs text-stone-400">
          Verifique o link ou QR code que você usou.
        </p>
      </div>
    </div>
  );
}

function TelaRestauranteFechado({
  nome,
  telefone,
  endereco,
}: {
  nome: string;
  telefone: string | null;
  endereco: string | null;
}) {
  return (
    <div
      className="flex min-h-screen items-center justify-center px-4"
      style={{ background: "#FBF8F4" }}
    >
      <div className="max-w-md w-full text-center">
        <div className="flex justify-center mb-6">
          <ComandaLogo size={28} />
        </div>
        <div
          className="bg-white rounded-2xl p-7"
          style={{ boxShadow: "0 12px 40px -16px rgba(255,176,32,0.4)" }}
        >
          <div
            className="mx-auto h-14 w-14 rounded-full flex items-center justify-center mb-4"
            style={{ background: "rgba(255,176,32,0.14)" }}
          >
            <AlertTriangle size={26} style={{ color: "#FFB020" }} strokeWidth={2.2} />
          </div>
          <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 22 }}>
            Temporariamente fechado
          </h2>
          <p className="mt-2 text-sm text-stone-500">
            <span className="font-semibold text-stone-700">{nome}</span> não está
            recebendo pedidos no momento.
          </p>
          {(telefone || endereco) && (
            <div
              className="mt-5 pt-5 border-t flex flex-col gap-2 text-sm text-stone-600"
              style={{ borderColor: "rgba(11,11,15,0.06)" }}
            >
              {telefone && (
                <a
                  href={`tel:${telefone.replace(/\D/g, "")}`}
                  className="inline-flex items-center justify-center gap-2 hover:text-[#FF5A1F] transition-colors"
                >
                  <Phone size={14} /> {telefone}
                </a>
              )}
              {endereco && (
                <span className="inline-flex items-center justify-center gap-2">
                  <MapPin size={14} /> {endereco}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function TenantGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { tenant, slug, loading, isCentralHost } = useTenant();

  // Rotas que não precisam de tenant
  if (!rotaPrecisaDeTenant(pathname)) return <>{children}</>;

  // Host central tentando acessar rota de tenant — deixa renderizar
  // (a aplicação pode redirecionar ou mostrar a página normal)
  if (isCentralHost) return <>{children}</>;

  if (loading) return <TelaCarregando />;

  if (!tenant) return <TelaTenantNaoEncontrado slug={slug} />;

  if (!tenant.ativo) {
    return (
      <TelaRestauranteFechado
        nome={tenant.nome}
        telefone={tenant.telefone}
        endereco={tenant.endereco}
      />
    );
  }

  return <>{children}</>;
}
