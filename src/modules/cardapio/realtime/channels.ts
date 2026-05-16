import { CARDAPIO_EVENTS_VERSION } from "../contracts/events";
export function cardapioPublicoChannel(tenantId: string): string {
  return `cardapio:${CARDAPIO_EVENTS_VERSION}:${tenantId}:publico`;
}
export function cardapioProdutosChannel(tenantId: string): string {
  return `cardapio:${CARDAPIO_EVENTS_VERSION}:${tenantId}:produtos`;
}
