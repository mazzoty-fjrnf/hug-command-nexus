export const ESTOQUE_EVENTS_VERSION = "v1" as const;
export const ESTOQUE_EVENTS = {
  movimentoRegistrado: "estoque.movimento", saldoBaixo: "estoque.saldo.baixo",
  saldoCritico: "estoque.saldo.critico", insumoCriado: "estoque.insumo.criado",
  insumoAtualizado: "estoque.insumo.atualizado",
} as const;
export type EstoqueEventName = (typeof ESTOQUE_EVENTS)[keyof typeof ESTOQUE_EVENTS];
