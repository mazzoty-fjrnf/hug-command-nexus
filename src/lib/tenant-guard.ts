import { redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export type Papel = "admin" | "caixa" | "cozinha" | "garcom" | "master";

/**
 * Guard usado em `beforeLoad` de rotas /$slug/<area>.
 *
 * 1. Confere se o tenant existe e está ativo.
 * 2. Confere sessão autenticada.
 * 3. Confere se o usuário pertence ao tenant da URL.
 * 4. Confere se o papel está permitido para a rota.
 *
 * Em qualquer falha redireciona para /$slug/admin/login.
 * Tenant inválido/inativo redireciona para /.
 */
// Cache em memória do resultado do guard. Evita rodar 3 queries Supabase
// a cada navegação interna no admin (causa principal do delay percebido).
// Invalidado em signIn/signOut via `invalidarGuardCache()`.
type CacheEntry = { ok: true; expira: number };
const guardCache = new Map<string, CacheEntry>();
const TTL_MS = 30_000;

export function invalidarGuardCache() {
  guardCache.clear();
}

// Garante invalidação automática quando a sessão muda (login/logout).
if (typeof window !== "undefined") {
  supabase.auth.onAuthStateChange(() => guardCache.clear());
}

export async function requireTenantAndRole(
  slug: string,
  allowedRoles: Papel[],
) {
  // Guard client-only por design: roda em `beforeLoad` no cliente.
  // Durante SSR/prerender não há sessão Supabase (auth state vive em
  // localStorage), então o guard é pulado e a página renderiza apenas o
  // shell. Nenhum loader SSR carrega dados sensíveis nestas rotas — toda
  // leitura é feita no cliente sob RLS. Não adicionar `loader:` aqui sem
  // mover o guard para um middleware de servidor.
  if (typeof window === "undefined") return;

  const cacheKey = `${slug}|${allowedRoles.join(",")}`;
  const hit = guardCache.get(cacheKey);
  if (hit && hit.expira > Date.now()) return;


  // 1. Tenant
  const { data: tenant } = await supabase
    .from("tenants")
    .select("id, ativo")
    .eq("slug", slug)
    .maybeSingle();
  if (!tenant) {
    throw redirect({ to: "/" });
  }
  if (!tenant.ativo) {
    throw redirect({ to: "/" });
  }

  // 2. Sessão
  const { data: sess } = await supabase.auth.getSession();
  if (!sess.session) {
    throw redirect({ to: "/$slug/admin/login", params: { slug } });
  }

  // 3 + 4. Usuário pertence ao tenant + papel permitido
  const { data: u } = await supabase
    .from("usuarios")
    .select("papel, tenant_id")
    .eq("email", sess.session.user.email!)
    .maybeSingle();

  if (!u) {
    // Sessão válida, mas sem registro em `usuarios` — limpa sessão para
    // evitar loops e bloquear escalonamento de privilégio via JWT órfão.
    await supabase.auth.signOut();
    throw redirect({ to: "/$slug/admin/login", params: { slug } });
  }
  // Master pode acessar qualquer tenant.
  // Mismatch de tenant NÃO faz signOut: usuário continua logado no tenant
  // dele e é redirecionado, evitando logout forçado via URL maliciosa.
  if (u.papel !== "master" && u.tenant_id !== tenant.id) {
    // Log forense: tentativa de acesso cross-tenant via URL.
    // Usa o tenant_id do próprio usuário para não violar RLS.
    void supabase.from("erros_log").insert({
      tenant_id: u.tenant_id,
      endpoint: `/${slug}`,
      status: 403,
      mensagem: `cross-tenant slug mismatch: usuario tenant=${u.tenant_id} tentou acessar tenant=${tenant.id} (slug=${slug}, papel=${u.papel})`,
    });
    throw redirect({ to: "/$slug/admin/login", params: { slug } });
  }
  if (!allowedRoles.includes(u.papel as Papel) && u.papel !== "master") {
    void supabase.from("erros_log").insert({
      tenant_id: u.tenant_id,
      endpoint: `/${slug}`,
      status: 403,
      mensagem: `role nao permitida: papel=${u.papel} tentou rota que exige ${allowedRoles.join("|")}`,
    });
    // Logado, mas papel errado: manda direto para a área correta do papel
    // em vez de bouncear pelo /admin/login (evita flash de tela e UX ruim).
    throw redirect(rotaPorPapel(slug, u.papel));
  }

  guardCache.set(cacheKey, { ok: true, expira: Date.now() + TTL_MS });
}

export function rotaPorPapel(slug: string, papel: string) {
  switch (papel) {
    case "admin":
    case "master":
      return { to: "/$slug/admin" as const, params: { slug } };
    case "caixa":
      return { to: "/$slug/pdv" as const, params: { slug } };
    case "cozinha":
      return { to: "/$slug/kds" as const, params: { slug } };
    case "garcom":
      return { to: "/$slug/garcom" as const, params: { slug } };
    default:
      return { to: "/$slug/admin/login" as const, params: { slug } };
  }
}