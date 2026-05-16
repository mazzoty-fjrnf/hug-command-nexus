/**
 * Channel builders para Pedidos. Sempre versionados (v1).
 * Não conecta websocket aqui — apenas calcula o nome do canal.
 */

import { PEDIDOS_EVENTS_VERSION } from "../contracts/events";

export function pedidosTenantChannel(tenantId: string): string {
  return `tenant:${PEDIDOS_EVENTS_VERSION}:${tenantId}:pedidos`;
}

export function pedidoChannel(tenantId: string, pedidoId: string): string {
  return `pedido:${PEDIDOS_EVENTS_VERSION}:${tenantId}:${pedidoId}`;
}

export function pedidosMesaChannel(tenantId: string, mesaId: string): string {
  return `mesa:${PEDIDOS_EVENTS_VERSION}:${tenantId}:${mesaId}:pedidos`;
}