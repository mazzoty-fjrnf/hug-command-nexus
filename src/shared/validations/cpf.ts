/**
 * Utilidades para CPF: formatação com máscara e validação dos dígitos
 * verificadores conforme algoritmo da Receita Federal.
 */

/** Aplica a máscara `000.000.000-00`, ignorando não-dígitos e limitando a 11. */
export function formatCpf(v: string): string {
  const d = (v ?? "").replace(/\D/g, "").slice(0, 11);
  const p1 = d.slice(0, 3);
  const p2 = d.slice(3, 6);
  const p3 = d.slice(6, 9);
  const p4 = d.slice(9, 11);
  let out = p1;
  if (p2) out += "." + p2;
  if (p3) out += "." + p3;
  if (p4) out += "-" + p4;
  return out;
}

/**
 * Formata mantendo a posição do cursor estável durante a digitação.
 * Conta quantos dígitos existem antes do caret no valor bruto e
 * reposiciona o caret após o mesmo número de dígitos no valor formatado.
 */
export function formatCpfWithCaret(
  rawValue: string,
  caret: number,
): { value: string; caret: number } {
  const safeCaret = Math.max(0, Math.min(caret, (rawValue ?? "").length));
  const digitsBefore = (rawValue ?? "").slice(0, safeCaret).replace(/\D/g, "").length;
  const value = formatCpf(rawValue);
  let pos = 0;
  let count = 0;
  while (pos < value.length && count < digitsBefore) {
    if (/\d/.test(value[pos])) count++;
    pos++;
  }
  return { value, caret: pos };
}

/** Retorna apenas os 11 dígitos do CPF (útil para envio à API). */
export function cpfDigits(value: string): string {
  return (value ?? "").replace(/\D/g, "");
}

/**
 * Valida CPF brasileiro:
 * - exige 11 dígitos
 * - rejeita sequências repetidas (ex.: 00000000000, 11111111111)
 * - confere os dois dígitos verificadores
 */
export function validarCpf(value: string): boolean {
  const cpf = cpfDigits(value);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i++) soma += parseInt(cpf[i], 10) * (10 - i);
  let d1 = (soma * 10) % 11;
  if (d1 === 10) d1 = 0;
  if (d1 !== parseInt(cpf[9], 10)) return false;

  soma = 0;
  for (let i = 0; i < 10; i++) soma += parseInt(cpf[i], 10) * (11 - i);
  let d2 = (soma * 10) % 11;
  if (d2 === 10) d2 = 0;
  return d2 === parseInt(cpf[10], 10);
}