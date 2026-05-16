/**
 * Contratos de eventos realtime do KDS. Versionados (v1).
 * Sem websocket real ainda — apenas contrato.
 */

export const COZINHA_EVENTS_VERSION = "v1" as const;

export const COZINHA_EVENTS = {
  itemAdicionado: "kds.item.added",
  pedidoNovo: "kds.pedido.novo",
  pedidoEmPreparo: "kds.pedido.preparing",
  pedidoPronto: "kds.pedido.ready",
  estacaoAlterada: "kds.estacao.changed",
  rushAtivado: "kds.rush.toggled",
} as const;

export type CozinhaEventName = (typeof COZINHA_EVENTS)[keyof typeof COZINHA_EVENTS];

export type CozinhaEventPayload = {
  tenantId: string;
  pedidoId?: string;
  itemId?: string;
  estacaoId?: string;
  at: string;
};

export type CozinhaEvent = {
  name: CozinhaEventName;
  payload: CozinhaEventPayload;
};