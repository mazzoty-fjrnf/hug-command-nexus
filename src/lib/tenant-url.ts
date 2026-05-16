export function tenantUrl(slug: string): string {
  return `${window.location.origin}/${slug}`;
}

export const TENANT_BASE_URL = "https://app.comandanamao.com.br";

export function tenantPaths(slug: string) {
  const base = TENANT_BASE_URL;
  return {
    cardapio: `${base}/${slug}`,
    admin: `${base}/${slug}/admin`,
    kds: `${base}/${slug}/kds`,
    pdv: `${base}/${slug}/pdv`,
    garcom: `${base}/${slug}/garcom`,
    login: `${base}/${slug}/admin/login`,
  };
}
