import { CAIXA_EVENTS_VERSION } from "../contracts/events";
export function caixaTenantChannel(tenantId: string): string {
  return `caixa:${CAIXA_EVENTS_VERSION}:${tenantId}`;
}
