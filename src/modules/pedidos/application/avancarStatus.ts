/**
 * Caso de uso: avançar o status de um pedido seguindo o STATUS_FLOW.
 *
 * A UI já conhece o status atual (passado como `currentStatus`), então
 * pulamos o `getPedido` para economizar 1 round-trip em conexões instáveis.
 * O optimistic update fica a cargo do chamador (via `usePedidos.applyOptimistic`).
 */

import { nextStatus } from "../domain";
import { updateStatusPedido } from "../services/pedidos.service";

export async function avancarStatus(
  pedidoId: string,
  currentStatus: string,
): Promise<{ ok: boolean; novoStatus: string | null; motivo?: string }> {
  if (currentStatus === "cancelado") {
    return { ok: false, novoStatus: null, motivo: "cancelado" };
  }
  const next = nextStatus(currentStatus);
  if (!next) return { ok: false, novoStatus: null, motivo: "fluxo_terminado" };

  try {
    await updateStatusPedido(pedidoId, next);
    return { ok: true, novoStatus: next };
  } catch (e) {
    return { ok: false, novoStatus: null, motivo: (e as Error).message };
  }
}

export async function cancelarPedido(
  pedidoId: string,
): Promise<{ ok: boolean; motivo?: string }> {
  try {
    await updateStatusPedido(pedidoId, "cancelado");
    return { ok: true };
  } catch (e) {
    return { ok: false, motivo: (e as Error).message };
  }
}
