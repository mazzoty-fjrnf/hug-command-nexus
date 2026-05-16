export const CARDAPIO_EVENTS_VERSION = "v1" as const;
export const CARDAPIO_EVENTS = {
  produtoAtualizado: "cardapio.produto.updated",
  produtoIndisponivel: "cardapio.produto.unavailable",
  promocaoAtivada: "cardapio.promocao.toggled",
} as const;
export type CardapioEventName = (typeof CARDAPIO_EVENTS)[keyof typeof CARDAPIO_EVENTS];
