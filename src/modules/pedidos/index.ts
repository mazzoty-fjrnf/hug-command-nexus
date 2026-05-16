/**
 * Módulo Pedidos — fachada pública.
 * Imports externos devem usar `@/modules/pedidos`, não caminhos profundos.
 */

export * from "./domain";
export * from "./types/pedido.types";
export * from "./contracts/events";
export * from "./realtime/channels";
export * from "./services/pedidos.service";
export * from "./application/avancarStatus";
export * from "./adapters/legacy";
export { usePedidos, type UsePedidosOptions } from "./hooks/usePedidos";