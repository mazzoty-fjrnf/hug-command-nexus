/**
 * Contratos de eventos realtime do domínio Pedidos.
 * Versionados desde o início (v1) — channel builders devem
 * incluir o prefixo de versão.
 */

export const PEDIDOS_EVENTS_VERSION = "v1" as const;

export const PEDIDOS_EVENTS = {
  created: "pedido.created",
  preparing: "pedido.preparing",
  ready: "pedido.ready",
  finalized: "pedido.finalized",
  cancelled: "pedido.cancelled",
} as const;

export type PedidoEventName = (typeof PEDIDOS_EVENTS)[keyof typeof PEDIDOS_EVENTS];

export type PedidoEventPayload = {
  pedidoId: string;
  tenantId: string;
  numero: number;
  status: string;
  canal: string | null;
  mesaId?: string | null;
  at: string;
};

export type PedidoEvent = {
  name: PedidoEventName;
  payload: PedidoEventPayload;
};