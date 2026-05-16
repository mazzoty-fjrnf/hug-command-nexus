/** @deprecated — wrapper. Fonte canônica: `@/modules/comandas`. */
export type { Comanda, ComandaStatus } from "@/modules/comandas/types/comanda.types";
export { getComandaAberta } from "@/modules/comandas/services/comandas.service";
export { abrirComanda } from "@/modules/comandas/application/abrirComanda";
export { fecharComanda } from "@/modules/comandas/application/fecharComanda";
export {
  atualizarTotalComanda,
  onPedidoCriado,
  onPedidoCancelado,
  onPedidoEditado,
} from "@/modules/comandas/application/atualizarTotal";
