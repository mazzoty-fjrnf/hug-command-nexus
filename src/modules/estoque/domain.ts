export const TIPOS_MOVIMENTO_ESTOQUE = ["entrada", "saida", "ajuste", "perda"] as const;
export const UNIDADES = ["un", "kg", "g", "l", "ml", "porcao"] as const;
export const SALDO_BAIXO_THRESHOLD = 0.2;
export function estaEmFalta(saldo: number, saldoMinimo: number): boolean {
  if (saldoMinimo <= 0) return false;
  return saldo <= saldoMinimo;
}
export function estaCritico(saldo: number, saldoMinimo: number): boolean {
  if (saldoMinimo <= 0) return false;
  return saldo <= saldoMinimo * SALDO_BAIXO_THRESHOLD;
}
