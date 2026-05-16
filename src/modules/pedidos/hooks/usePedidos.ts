/**
 * Hook de listagem de pedidos — apenas orquestração React.
 * Toda integração com Supabase fica em services/pedidos.service.
 *
 * Expõe `applyOptimistic(id, patch)` para atualizações otimistas:
 * a UI reflete a mudança imediatamente e o Realtime reconcilia
 * quando o servidor confirma. Em caso de erro, chame o `rollback`
 * retornado para restaurar o snapshot anterior.
 */

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { listItensPorPedidos, listPedidos } from "../services/pedidos.service";
import type { PedidoRowDB } from "../types/pedido.types";

export type UsePedidosOptions = {
  limit?: number;
  subscribe?: boolean;
};

export type ApplyOptimistic = (
  pedidoId: string,
  patch: Partial<PedidoRowDB>,
) => () => void;

export function usePedidos(
  tenantId: string | null | undefined,
  opts?: UsePedidosOptions,
) {
  const [pedidos, setPedidos] = useState<PedidoRowDB[] | null>(null);
  const [itensCount, setItensCount] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    if (!tenantId) return;
    const list = await listPedidos({ tenantId, limit: opts?.limit });
    setPedidos(list);

    if (list.length > 0) {
      const itens = await listItensPorPedidos(list.map((p) => p.id));
      const counts: Record<string, number> = {};
      itens.forEach((it) => {
        counts[it.pedido_id] = (counts[it.pedido_id] ?? 0) + it.quantidade;
      });
      setItensCount(counts);
    } else {
      setItensCount({});
    }
  }, [tenantId, opts?.limit]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!tenantId || !opts?.subscribe) return;
    const ch = supabase
      .channel(`pedidos-list-${tenantId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "pedidos", filter: `tenant_id=eq.${tenantId}` },
        () => load(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [tenantId, opts?.subscribe, load]);

  const applyOptimistic = useCallback<ApplyOptimistic>((pedidoId, patch) => {
    let snapshot: PedidoRowDB | undefined;
    setPedidos((cur) => {
      if (!cur) return cur;
      return cur.map((p) => {
        if (p.id !== pedidoId) return p;
        snapshot = p;
        return { ...p, ...patch };
      });
    });
    return () => {
      if (!snapshot) return;
      const prev = snapshot;
      setPedidos((cur) =>
        cur ? cur.map((p) => (p.id === pedidoId ? prev : p)) : cur,
      );
    };
  }, []);

  return { pedidos, itensCount, reload: load, applyOptimistic };
}
