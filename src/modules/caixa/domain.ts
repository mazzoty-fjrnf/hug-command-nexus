export const TIPOS_MOVIMENTO = ["entrada", "saida", "sangria", "suprimento"] as const;
export const FORMAS_PAGAMENTO = ["dinheiro", "pix", "credito", "debito"] as const;
export const FORMA_PAGAMENTO_LABEL: Record<string, string> = {
  dinheiro: "Dinheiro", pix: "PIX", credito: "Cartão de crédito", debito: "Cartão de débito",
};
export function sinalMovimento(tipo: string): 1 | -1 {
  return tipo === "entrada" || tipo === "suprimento" ? 1 : -1;
}

export const CATEGORIAS_DESPESA = [
  "Fornecedor",
  "Insumos",
  "Gás/Energia",
  "Limpeza",
  "Manutenção",
  "Outros",
] as const;
export type CategoriaDespesa = (typeof CATEGORIAS_DESPESA)[number];

/** Mapeia tipo persistido -> apresentação no histórico de operações. */
export type OperacaoVisivel = "reforco" | "sangria" | "despesa";
export function operacaoDeMovimento(
  tipo: string,
  categoria?: string | null,
): OperacaoVisivel | null {
  if (tipo === "suprimento") return "reforco";
  if (tipo === "sangria") return "sangria";
  if (tipo === "saida" && categoria) return "despesa";
  return null;
}
export const OPERACAO_LABEL: Record<OperacaoVisivel, string> = {
  reforco: "Reforço",
  sangria: "Sangria",
  despesa: "Despesa",
};
