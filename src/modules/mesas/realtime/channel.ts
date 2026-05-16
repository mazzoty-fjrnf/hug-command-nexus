/**
 * Builders de nomes de channel realtime — versionados desde o início.
 * Permite evoluir contratos sem breaking changes (mesa:v2:..., etc.).
 *
 * IMPORTANTE: nenhum subscription ativo nesta fase.
 * Estes helpers são apenas o contrato compartilhado entre publisher e subscriber.
 */

export const CHANNEL_VERSION = "v1" as const;

export const mesaChannel = (tenantId: string, mesaId: string) =>
  `mesa:${CHANNEL_VERSION}:${tenantId}:${mesaId}`;

export const tenantPedidosChannel = (tenantId: string) =>
  `tenant:${CHANNEL_VERSION}:${tenantId}:pedidos`;

export const garcomChannel = (tenantId: string) =>
  `garcom:${CHANNEL_VERSION}:${tenantId}`;