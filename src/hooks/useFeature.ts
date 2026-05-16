import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const cache = new Map<string, Record<string, boolean>>();
const listeners = new Map<string, Set<() => void>>();

async function carregar(tenantId: string) {
  const { data } = await supabase
    .from("features_tenant")
    .select("feature, ativo")
    .eq("tenant_id", tenantId);
  const map: Record<string, boolean> = {};
  (data ?? []).forEach((row: { feature: string; ativo: boolean | null }) => {
    map[row.feature] = row.ativo !== false;
  });
  cache.set(tenantId, map);
  listeners.get(tenantId)?.forEach((fn) => fn());
}

export function useFeature(tenantId: string | null | undefined, feature: string, fallback = true) {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!tenantId) return;
    if (!cache.has(tenantId)) carregar(tenantId);
    let set = listeners.get(tenantId);
    if (!set) {
      set = new Set();
      listeners.set(tenantId, set);
    }
    const fn = () => setTick((t) => t + 1);
    set.add(fn);
    return () => {
      set?.delete(fn);
    };
  }, [tenantId]);

  if (!tenantId) return fallback;
  const map = cache.get(tenantId);
  if (!map) return fallback;
  return map[feature] ?? fallback;
}

export function invalidarFeatures(tenantId: string) {
  cache.delete(tenantId);
  carregar(tenantId);
}

export const FEATURES_DISPONIVEIS: { key: string; label: string; descricao: string }[] = [
  { key: "pdv", label: "PDV", descricao: "Ponto de venda balcão" },
  { key: "kds", label: "KDS", descricao: "Tela da cozinha" },
  { key: "garcom", label: "Garçom", descricao: "App de garçom" },
  { key: "delivery", label: "Delivery", descricao: "Pedidos de entrega" },
  { key: "balcao", label: "Balcão", descricao: "Pedidos retirar no balcão" },
  { key: "mesa", label: "Mesa", descricao: "Comandas de mesa" },
  { key: "relatorios_avancados", label: "Relatórios avançados", descricao: "Análises detalhadas" },
  { key: "impressao_termica", label: "Impressão térmica", descricao: "Cupons e comandas" },
  { key: "nota_fiscal", label: "Nota fiscal", descricao: "Emissão fiscal" },
];
