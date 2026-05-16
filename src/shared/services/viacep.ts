export type ViaCepResult = {
  cep: string;
  logradouro: string;
  bairro: string;
  localidade: string;
  uf: string;
  erro?: boolean;
};

export async function buscarCep(cep: string): Promise<ViaCepResult | null> {
  const clean = cep.replace(/\D/g, "");
  if (clean.length !== 8) return null;
  try {
    const r = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
    if (!r.ok) return null;
    const data = (await r.json()) as ViaCepResult;
    if (data.erro) return null;
    return data;
  } catch {
    return null;
  }
}

export function formatCep(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 5) return d;
  return `${d.slice(0, 5)}-${d.slice(5)}`;
}

export function formatTelefone(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

// DDDs válidos no Brasil (Anatel)
const DDDS_VALIDOS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19,
  21, 22, 24, 27, 28,
  31, 32, 33, 34, 35, 37, 38,
  41, 42, 43, 44, 45, 46, 47, 48, 49,
  51, 53, 54, 55,
  61, 62, 63, 64, 65, 66, 67, 68, 69,
  71, 73, 74, 75, 77, 79,
  81, 82, 83, 84, 85, 86, 87, 88, 89,
  91, 92, 93, 94, 95, 96, 97, 98, 99,
]);

export type TelefoneValidacao = {
  ok: boolean;
  digits: string;
  tipo: "celular" | "fixo" | null;
  erro: string | null;
};

/**
 * Valida telefone brasileiro:
 * - 10 dígitos (fixo: DDD + 2-5 + 7 dígitos) ou
 * - 11 dígitos (celular: DDD + 9 + 8 dígitos)
 * - DDD precisa estar na lista da Anatel
 * - Não aceita sequências repetidas (ex: 11111111111)
 */
export function validarTelefoneBR(v: string): TelefoneValidacao {
  const digits = (v || "").replace(/\D/g, "");
  if (digits.length === 0) return { ok: false, digits, tipo: null, erro: "Informe seu WhatsApp." };
  if (digits.length < 10) return { ok: false, digits, tipo: null, erro: "WhatsApp incompleto. Use DDD + número." };
  if (digits.length > 11) return { ok: false, digits, tipo: null, erro: "WhatsApp tem dígitos demais." };

  const ddd = parseInt(digits.slice(0, 2), 10);
  if (!DDDS_VALIDOS.has(ddd)) {
    return { ok: false, digits, tipo: null, erro: `DDD ${digits.slice(0, 2)} inválido.` };
  }

  // Sequência repetida (ex.: 11999999999)
  if (/^(\d)\1+$/.test(digits.slice(2))) {
    return { ok: false, digits, tipo: null, erro: "Número inválido." };
  }

  if (digits.length === 11) {
    // Celular: 3º dígito (1º após DDD) precisa ser 9
    if (digits[2] !== "9") {
      return { ok: false, digits, tipo: null, erro: "Celular deve começar com 9 após o DDD." };
    }
    return { ok: true, digits, tipo: "celular", erro: null };
  }

  // 10 dígitos = fixo: 1º após DDD entre 2 e 5
  const first = digits[2];
  if (!/[2-5]/.test(first)) {
    return { ok: false, digits, tipo: null, erro: "Use um celular com 9 dígitos para WhatsApp." };
  }
  return { ok: true, digits, tipo: "fixo", erro: null };
}

