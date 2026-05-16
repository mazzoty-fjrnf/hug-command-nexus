import { COMANDAS_EVENTS_VERSION } from "../contracts/events";
export function comandaChannel(tenantId: string, comandaId: string): string {
  return `comanda:${COMANDAS_EVENTS_VERSION}:${tenantId}:${comandaId}`;
}
export function comandasTenantChannel(tenantId: string): string {
  return `comandas:${COMANDAS_EVENTS_VERSION}:${tenantId}`;
}
