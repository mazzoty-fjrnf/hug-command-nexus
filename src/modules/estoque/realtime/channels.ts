import { ESTOQUE_EVENTS_VERSION } from "../contracts/events";
export function estoqueTenantChannel(tenantId: string): string { return `estoque:${ESTOQUE_EVENTS_VERSION}:${tenantId}`; }
export function estoqueInsumoChannel(tenantId: string, insumoId: string): string {
  return `estoque:${ESTOQUE_EVENTS_VERSION}:${tenantId}:insumo:${insumoId}`;
}
