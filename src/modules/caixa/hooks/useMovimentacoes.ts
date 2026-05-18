import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { caixaTenantChannel } from "../realtime/channels";

export type MovRow = {
  id: string;
  tenant_id: string;
  tipo: string;
  valor: number;
  motivo: string | null;
  categoria: string | null;
  usuario_id: string | null;
  comanda_id: string | null;
  criado_em: string;
};

export type Periodo = "hoje" | "7d" | "30d" | "custom";

type Range = { inicio: Date; fim: Date };

function rangePeriodo(p: Periodo, customIni?: string, customFim?: string): Range {
  const fim = new Date();
  fim.setHours(23, 59, 59, 999);
  if (p === "hoje") {
    const ini = new Date();
    ini.setHours(0, 0, 0, 0);
    return { inicio: ini, fim };
  }
  if (p === "7d") {
    const ini = new Date();
    ini.setDate(ini.getDate() - 6);
    ini.setHours(0, 0, 0, 0);
    return { inicio: ini, fim };
  }
  if (p === "30d") {
    const ini = new Date();
    ini.setDate(ini.getDate() - 29);
    ini.setHours(0, 0, 0, 0);
    return { inicio: ini, fim };
  }
  const ini = customIni ? new Date(customIni + "T00:00:00") : new Date();
  const f = customFim ? new Date(customFim + "T23:59:59") : fim;
  return { inicio: ini, fim: f };
}

type Filtros = {
  periodo: Periodo;
  customIni?: string;
  customFim?: string;
  tipo?: "todos" | "reforco" | "sangria" | "despesa";
  busca?: string;
};

export function useMovimentacoes(tenantId: string | null | undefined, filtros: Filtros) {
  const [rows, setRows] = useState<MovRow[]>([]);
  const [loading, setLoading] = useState(false);
  const { inicio, fim } = useMemo(
    () => rangePeriodo(filtros.periodo, filtros.customIni, filtros.customFim),
    [filtros.periodo, filtros.customIni, filtros.customFim],
  );

  const carregar = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("movimentacoes_caixa")
      .select("id,tenant_id,tipo,valor,motivo,categoria,usuario_id,comanda_id,criado_em")
      .eq("tenant_id", tenantId)
      .gte("criado_em", inicio.toISOString())
      .lte("criado_em", fim.toISOString())
      .order("criado_em", { ascending: false })
      .limit(500);
    if (!error && data) setRows(data as unknown as MovRow[]);
    setLoading(false);
  }, [tenantId, inicio, fim]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  // Realtime básico — recarrega na chegada de nova movimentação
  useEffect(() => {
    if (!tenantId) return;
    const ch = supabase
      .channel(caixaTenantChannel(tenantId))
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "movimentacoes_caixa",
          filter: `tenant_id=eq.${tenantId}`,
        },
        () => carregar(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [tenantId, carregar]);

  const filtrados = useMemo(() => {
    const t = filtros.tipo ?? "todos";
    const q = (filtros.busca ?? "").trim().toLowerCase();
    return rows.filter((r) => {
      if (t === "reforco" && r.tipo !== "suprimento") return false;
      if (t === "sangria" && r.tipo !== "sangria") return false;
      if (t === "despesa" && !(r.tipo === "saida" && r.categoria)) return false;
      if (q && !(r.motivo ?? "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, filtros.tipo, filtros.busca]);

  const kpis = useMemo(() => {
    let entradas = 0;
    let saidas = 0;
    for (const r of filtrados) {
      const op =
        r.tipo === "suprimento"
          ? "reforco"
          : r.tipo === "sangria"
            ? "sangria"
            : r.tipo === "saida" && r.categoria
              ? "despesa"
              : null;
      if (op === "reforco") entradas += Number(r.valor);
      else if (op === "sangria" || op === "despesa") saidas += Number(r.valor);
    }
    return { entradas, saidas, saldo: entradas - saidas };
  }, [filtrados]);

  return { rows: filtrados, loading, kpis, recarregar: carregar };
}
