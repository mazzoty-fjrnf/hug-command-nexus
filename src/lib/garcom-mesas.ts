/** @deprecated — wrapper. Fonte canônica: `@/modules/mesas` + `@/modules/comandas`. */
export {
  carregarMesas,
  type MesaConfig,
} from "@/modules/mesas/services/mesas-config.service";
export { carregarComandaCompleta } from "@/modules/comandas/application/carregarComandaCompleta";
export {
  pedirConta,
  atualizarPessoasComanda,
} from "@/modules/comandas/application/contaActions";
