export type ClienteDelivery = {
  nome: string;
  telefone: string;
  cep: string;
  rua: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  referencia: string;
};

const KEY_TENANT = (tenantId: string) => `comanda:cliente:${tenantId}`;
const KEY_PHONE = (tenantId: string, phoneDigits: string) =>
  `comanda:cliente:${tenantId}:tel:${phoneDigits}`;
const KEY_LAST_PHONE = (tenantId: string) => `comanda:cliente:${tenantId}:last-tel`;

function onlyDigits(v: string): string {
  return (v || "").replace(/\D/g, "");
}

export function loadCliente(tenantId: string): ClienteDelivery | null {
  if (typeof window === "undefined") return null;
  try {
    const lastTel = localStorage.getItem(KEY_LAST_PHONE(tenantId));
    if (lastTel) {
      const byPhone = localStorage.getItem(KEY_PHONE(tenantId, lastTel));
      if (byPhone) return JSON.parse(byPhone) as ClienteDelivery;
    }
    const raw = localStorage.getItem(KEY_TENANT(tenantId));
    return raw ? (JSON.parse(raw) as ClienteDelivery) : null;
  } catch {
    return null;
  }
}

export function loadClientePorTelefone(
  tenantId: string,
  telefone: string,
): ClienteDelivery | null {
  if (typeof window === "undefined") return null;
  const digits = onlyDigits(telefone);
  if (digits.length < 10) return null;
  try {
    const raw = localStorage.getItem(KEY_PHONE(tenantId, digits));
    return raw ? (JSON.parse(raw) as ClienteDelivery) : null;
  } catch {
    return null;
  }
}

export function saveCliente(tenantId: string, c: ClienteDelivery) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY_TENANT(tenantId), JSON.stringify(c));
    const digits = onlyDigits(c.telefone);
    if (digits.length >= 10) {
      localStorage.setItem(KEY_PHONE(tenantId, digits), JSON.stringify(c));
      localStorage.setItem(KEY_LAST_PHONE(tenantId), digits);
    }
  } catch {
    // noop
  }
}

export function formatEnderecoCompleto(c: ClienteDelivery): string {
  const parts = [
    `${c.rua}, ${c.numero}`,
    c.complemento ? c.complemento : "",
    c.bairro,
    c.cidade,
    c.cep ? `CEP ${c.cep}` : "",
    c.referencia ? `ref: ${c.referencia}` : "",
  ].filter(Boolean);
  return parts.join(" · ");
}
