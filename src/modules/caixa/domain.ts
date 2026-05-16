export const TIPOS_MOVIMENTO = ["entrada", "saida", "sangria", "suprimento"] as const;
export const FORMAS_PAGAMENTO = ["dinheiro", "pix", "credito", "debito"] as const;
export const FORMA_PAGAMENTO_LABEL: Record<string, string> = {
  dinheiro: "Dinheiro", pix: "PIX", credito: "Cartão de crédito", debito: "Cartão de débito",
};
export function sinalMovimento(tipo: string): 1 | -1 {
  return tipo === "entrada" || tipo === "suprimento" ? 1 : -1;
}
