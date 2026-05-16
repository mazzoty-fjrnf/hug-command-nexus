import { createContext, useEffect, useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export type Tenant = {
  id: string;
  slug: string;
  nome: string;
  logo_url: string | null;
  plano: string;
  ativo: boolean;
  cor_principal: string;
  telefone: string | null;
  endereco: string | null;
  whatsapp: string | null;
};

type TenantContextValue = {
  tenant: Tenant | null;
  slug: string | null;
  loading: boolean;
  error: string | null;
  /** true quando o host é central.comanda.app — não precisa de tenant */
  isCentralHost: boolean;
  reload: () => void;
};

export const TenantContext = createContext<TenantContextValue>({
  tenant: null,
  slug: null,
  loading: true,
  error: null,
  isCentralHost: false,
  reload: () => {},
});

/**
 * Slugs reservados que NÃO representam tenant — primeiro segmento da URL
 * que cai numa dessas opções é uma rota global, não um restaurante.
 */
const SLUGS_RESERVADOS = new Set([
  "central",
  "entrar",
  "acompanhar",
  "comprovante",
  "admin",
  "pdv",
  "kds",
  "garcom",
  "delivery",
  "mesa",
  "api",
  "_not-found",
  "404",
  "demo",
  "demo1",
  "login",
  "recuperar-senha",
  "redefinir-senha",
  "notas",
  "m",
]);

/**
 * Resolve o slug do tenant a partir do PATH:
 *   /burguerdobairro            → "burguerdobairro"
 *   /burguerdobairro/admin/...  → "burguerdobairro"
 *   /                           → ?tenant= (fallback dev) ou null
 *   /central, /entrar, ...      → null + isCentralHost=true se /central
 */
function resolveSlug(): { slug: string | null; isCentralHost: boolean } {
  if (typeof window === "undefined") {
    return { slug: null, isCentralHost: false };
  }

  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get("tenant");

  const segs = path.split("/").filter(Boolean);
  const first = segs[0]?.toLowerCase() ?? "";

  if (first === "central") {
    return { slug: null, isCentralHost: true };
  }
  if (first && !SLUGS_RESERVADOS.has(first)) {
    return { slug: first, isCentralHost: false };
  }
  // Sem slug no path: usa ?tenant= como fallback dev (cardápio em /).
  if (fromQuery) {
    return { slug: fromQuery, isCentralHost: false };
  }
  return { slug: null, isCentralHost: false };
}

export function TenantProvider({ children }: { children: ReactNode }) {
  const [slug, setSlug] = useState<string | null>(null);
  const [isCentralHost, setIsCentralHost] = useState(false);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  // Reage a mudanças de pathname para re-resolver o slug em navegação SPA.
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => {
    const r = resolveSlug();
    setSlug((prev) => (prev === r.slug ? prev : r.slug));
    setIsCentralHost(r.isCentralHost);
    if (r.isCentralHost) setLoading(false);
  }, [pathname]);

  useEffect(() => {
    if (isCentralHost) {
      setLoading(false);
      return;
    }
    if (!slug) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    // Safety timeout: nunca deixar a UI presa em "carregando…".
    // Se a query do Supabase travar por qualquer motivo (rede, RLS,
    // promise não resolvendo em strict mode), em 6s tratamos como
    // "tenant não encontrado" e o TenantGate mostra a tela 404 amigável.
    const timeoutId = setTimeout(() => {
      if (cancelled) return;
      console.warn(`[tenant] timeout ao resolver slug "${slug}" — assumindo não encontrado`);
      setTenant(null);
      setLoading(false);
    }, 6000);

    supabase
      .from("tenants")
      .select("*")
      .eq("slug", slug)
      .limit(1)
      .then(({ data, error }) => {
        if (cancelled) return;
        clearTimeout(timeoutId);
        if (error) {
          console.error("[tenant] erro ao buscar tenant:", error);
          setError(error.message);
          setTenant(null);
        } else {
          const row = (data && data.length > 0 ? data[0] : null) as Tenant | null;
          setTenant(row);
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [slug, version, isCentralHost]);

  return (
    <TenantContext.Provider
      value={{
        tenant,
        slug,
        loading,
        error,
        isCentralHost,
        reload: () => setVersion((v) => v + 1),
      }}
    >
      {children}
    </TenantContext.Provider>
  );
}
