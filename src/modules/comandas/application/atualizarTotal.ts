import { rpcIncrementarTotal } from "../services/comandas.service";
export async function atualizarTotalComanda(comandaId: string, delta: number): Promise<void> {
  if (!delta) return;
  await rpcIncrementarTotal(comandaId, delta);
}
export const onPedidoCriado = ({ comandaId, total }: { comandaId: string; total: number }) =>
  atualizarTotalComanda(comandaId, total);
export const onPedidoCancelado = ({ comandaId, total }: { comandaId: string; total: number }) =>
  atualizarTotalComanda(comandaId, -total);
export const onPedidoEditado = ({ comandaId, totalAntigo, totalNovo }: { comandaId: string; totalAntigo: number; totalNovo: number }) =>
  atualizarTotalComanda(comandaId, totalNovo - totalAntigo);
