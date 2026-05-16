import { PDV_EVENTS_VERSION } from "../contracts/events";
export function pdvTenantChannel(tenantId: string): string { return `pdv:${PDV_EVENTS_VERSION}:${tenantId}`; }
export function pdvOperadorChannel(tenantId: string, usuarioId: string): string {
  return `pdv:${PDV_EVENTS_VERSION}:${tenantId}:operador:${usuarioId}`;
}
