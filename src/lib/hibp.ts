/**
 * Have I Been Pwned — Pwned Passwords k-anonymity check.
 * Envia apenas os 5 primeiros caracteres do SHA-1 da senha; nunca a senha em si.
 * https://haveibeenpwned.com/API/v3#PwnedPasswords
 *
 * Isomórfico: roda no browser e no Worker (Web Crypto disponível em ambos).
 */

async function sha1Hex(input: string): Promise<string> {
  const buf = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-1", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

/**
 * Retorna o número de vazamentos conhecidos para a senha.
 * 0 = não vazada. Em caso de falha de rede, retorna 0 (fail-open por UX —
 * não queremos travar cadastro/troca por indisponibilidade da HIBP).
 */
export async function checkPasswordPwned(password: string): Promise<number> {
  try {
    const hash = await sha1Hex(password);
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5);

    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
    });
    if (!res.ok) return 0;

    const text = await res.text();
    for (const line of text.split("\n")) {
      const [suf, count] = line.trim().split(":");
      if (suf === suffix) {
        const n = Number(count);
        return Number.isFinite(n) ? n : 0;
      }
    }
    return 0;
  } catch {
    return 0;
  }
}

export async function assertPasswordNotPwned(password: string): Promise<void> {
  const count = await checkPasswordPwned(password);
  if (count > 0) {
    throw new Error(
      `Esta senha apareceu em ${count.toLocaleString("pt-BR")} vazamentos públicos. Escolha outra.`,
    );
  }
}