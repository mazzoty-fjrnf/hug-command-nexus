/**
 * Módulo Cozinha (KDS) — fachada pública.
 */

export * from "./domain";
export * from "./types/kds.types";
export * from "./contracts/events";
export * from "./realtime/channels";
export * from "./utils/icones";
export * from "./application/resolverEstacao";
export * from "./application/montarKDS";
export {
  listEstacoesAtivas,
  listPedidosEmPreparo,
  listItensDosPedidos,
  listProdutosMeta,
  listCategoriasNomes,
  contarPedidosConcluidosHoje,
  getModoRush,
  marcarPedidoPronto,
} from "./services/cozinha.service";
export { useKDS } from "./hooks/useKDS";