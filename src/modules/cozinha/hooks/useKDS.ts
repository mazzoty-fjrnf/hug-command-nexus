/**
 * Hook de orquestração do KDS. Apenas React/UI:
 * busca o snapshot, escuta postgres_changes e expõe ações.
 * Toda lógica vive em application/ e services/.
 */

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { montarKDS, type KDSSnapshot } from "../application/montarKDS";
import { getModoRush, marcarPedidoPronto } from "../services/cozinha.service";

export function useKDS(tenantId: string | null | undefined) {
  const [snapshot, setSnapshot] = useState<KDSSnapshot>({
    estacoes: [],
    pedidos: [],
    itens: [],
    prontosHoje: 0,
  });
  const [rush, setRush] = useState(false);

  const reload = useCallback(async () => {
    if (!tenantId) return;
    const snap = await montarKDS(tenantId);
    setSnapshot(snap);
  }, [tenantId]);

  useEffect(() => {
    if (!tenantId) return;
    reload();
    getModoRush(tenantId).then(setRush).catch(() => undefined);
  }, [tenantId, reload]);

  useEffect(() => {
    if (!tenantId) return;
    const ch = supabase
      .channel(`kds-${tenantId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "pedidos", filter: `tenant_id=eq.${tenantId}` },
        () => reload(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "itens_pedido", filter: `tenant_id=eq.${tenantId}` },
        () => reload(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "estacoes", filter: `tenant_id=eq.${tenantId}` },
        () => reload(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "configuracoes", filter: `tenant_id=eq.${tenantId}` },
        (payload) =>
          setRush(Boolean((payload.new as { modo_rush_ativo?: boolean })?.modo_rush_ativo)),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [tenantId, reload]);

  const marcarPronto = useCallback(
    async (pedidoId: string) => {
      // Otimista
      setSnapshot((s) => ({
        ...s,
        pedidos: s.pedidos.filter((p) => p.id !== pedidoId),
        prontosHoje: s.prontosHoje + 1,
      }));
      try {
        await marcarPedidoPronto(pedidoId);
      } catch {
        reload();
      }
    },
    [reload],
  );

  return { ...snapshot, rush, reload, marcarPronto };
}