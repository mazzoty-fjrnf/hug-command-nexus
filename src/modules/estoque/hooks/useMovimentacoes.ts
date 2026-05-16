import { useEffect, useState } from "react";
import { listarMovimentacoes } from "../services/estoque.service";
import type { EstoqueMovimentacao } from "../types/estoque.types";

export function useMovimentacoes(itemId: string | null) {
  const [movs, setMovs] = useState<EstoqueMovimentacao[] | null>(null);

  useEffect(() => {
    if (!itemId) {
      setMovs(null);
      return;
    }
    let cancelled = false;
    setMovs(null);
    listarMovimentacoes(itemId).then((r) => {
      if (!cancelled) setMovs(r);
    });
    return () => {
      cancelled = true;
    };
  }, [itemId]);

  return movs;
}
