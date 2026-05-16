/**
 * Channel builders do KDS. Versionados.
 */

import { COZINHA_EVENTS_VERSION } from "../contracts/events";

export function kdsTenantChannel(tenantId: string): string {
  return `kds:${COZINHA_EVENTS_VERSION}:${tenantId}`;
}

export function kdsEstacaoChannel(tenantId: string, estacaoId: string): string {
  return `kds:${COZINHA_EVENTS_VERSION}:${tenantId}:estacao:${estacaoId}`;
}

export function kdsConfigChannel(tenantId: string): string {
  return `kds:${COZINHA_EVENTS_VERSION}:${tenantId}:config`;
}