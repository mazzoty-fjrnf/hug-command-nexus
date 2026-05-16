export const COMANDAS_EVENTS_VERSION = "v1" as const;
export const COMANDAS_EVENTS = {
  aberta: "comanda.aberta", atualizada: "conta.updated", pedidoVinculado: "comanda.pedido.vinculado",
  contaSolicitada: "conta.solicitada", fechada: "comanda.fechada", divisaoAtualizada: "conta.divisao.updated",
} as const;
export type ComandaEventName = (typeof COMANDAS_EVENTS)[keyof typeof COMANDAS_EVENTS];
