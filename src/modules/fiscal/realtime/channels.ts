import { FISCAL_EVENTS_VERSION } from "../contracts/events";
export function fiscalTenantChannel(tenantId: string): string { return `fiscal:${FISCAL_EVENTS_VERSION}:${tenantId}`; }
export function notaChannel(tenantId: string, notaId: string): string {
  return `fiscal:${FISCAL_EVENTS_VERSION}:${tenantId}:nota:${notaId}`;
}
