import type { MesaEvent } from "../types/mesa.types";

/**
 * Stub — próxima fase: subscreve mesaChannel(tenantId, mesaId)
 * e devolve a lista atualizada de pedidos da mesa.
 */
export function useMesaPedidos(_tenantId: string | null, _mesaId: string | null) {
  return {
    pedidos: [] as Array<{ id: string; status: string; total: number }>,
    loading: false,
    onEvent: (_e: MesaEvent) => { /* no-op nesta fase */ },
  };
}
