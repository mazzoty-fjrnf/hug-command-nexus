import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { listarItens } from "../services/estoque.service";
import type { EstoqueItem } from "../types/estoque.types";

export type ApplyOptimisticEstoque = (
  itemId: string,
  patch: Partial<EstoqueItem>,
) => () => void;

export function useEstoqueItens(
  tenantId: string | null | undefined,
  opts?: { incluirArquivados?: boolean },
) {
  const [itens, setItens] = useState<EstoqueItem[] | null>(null);

  const load = useCallback(async () => {
    if (!tenantId) return;
    const list = await listarItens({
      tenantId,
      apenasAtivos: !opts?.incluirArquivados,
    });
    setItens(list);
  }, [tenantId, opts?.incluirArquivados]);

  useEffect(() => {
    load();
  }, [load]);

  // Realtime — reconcilia silenciosamente; UPDATE só altera quando o valor
  // é diferente do atual em memória (anti-flicker depois de optimistic).
  useEffect(() => {
    if (!tenantId) return;
    const ch = supabase
      .channel(`estoque-itens-${tenantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "estoque_itens",
          filter: `tenant_id=eq.${tenantId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT" || payload.eventType === "DELETE") {
            load();
            return;
          }
          const next = payload.new as Partial<EstoqueItem> & { id: string };
          setItens((cur) => {
            if (!cur) return cur;
            return cur.map((it) => {
              if (it.id !== next.id) return it;
              const merged: EstoqueItem = {
                ...it,
                ...next,
                quantidade_atual: Number(next.quantidade_atual ?? it.quantidade_atual),
                quantidade_minima: Number(next.quantidade_minima ?? it.quantidade_minima),
              };
              // anti-flicker: só atualiza se algo de fato mudou
              if (
                merged.quantidade_atual === it.quantidade_atual &&
                merged.quantidade_minima === it.quantidade_minima &&
                merged.nome === it.nome &&
                merged.ativo === it.ativo
              ) {
                return it;
              }
              return merged;
            });
          });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [tenantId, load]);

  const applyOptimistic = useCallback<ApplyOptimisticEstoque>(
    (itemId, patch) => {
      let snapshot: EstoqueItem | undefined;
      setItens((cur) => {
        if (!cur) return cur;
        return cur.map((it) => {
          if (it.id !== itemId) return it;
          snapshot = it;
          return { ...it, ...patch };
        });
      });
      return () => {
        if (!snapshot) return;
        const prev = snapshot;
        setItens((cur) =>
          cur ? cur.map((it) => (it.id === itemId ? prev : it)) : cur,
        );
      };
    },
    [],
  );

  return { itens, reload: load, applyOptimistic, setItens };
}
