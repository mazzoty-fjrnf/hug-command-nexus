/**
 * Service de Cozinha — única camada que fala com Supabase para o KDS.
 * Sem regra de negócio.
 */

import { supabase } from "@/integrations/supabase/client";
import { KDS_STATUS_CONCLUIDOS, KDS_STATUS_EM_PREPARO } from "../domain";
import type { EstacaoMeta, KDSItem, KDSPedido } from "../types/kds.types";

export async function listEstacoesAtivas(tenantId: string): Promise<EstacaoMeta[]> {
  const { data, error } = await supabase
    .from("estacoes")
    .select("id,nome,icone,ordem")
    .eq("tenant_id", tenantId)
    .eq("ativo", true)
    .order("ordem");
  if (error) throw error;
  return (data ?? []) as EstacaoMeta[];
}

export async function listPedidosEmPreparo(tenantId: string): Promise<KDSPedido[]> {
  const { data, error } = await supabase
    .from("pedidos")
    .select("id,numero,mesa_numero,cliente_nome,modo,status,criado_em,observacoes")
    .eq("tenant_id", tenantId)
    .in("status", [...KDS_STATUS_EM_PREPARO])
    .order("criado_em", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((p) => ({
    id: p.id,
    numero: p.numero,
    mesaNumero: p.mesa_numero,
    clienteNome: p.cliente_nome,
    modo: p.modo,
    status: p.status,
    criadoEm: p.criado_em,
    observacoes: p.observacoes,
  }));
}

export type ItemBruto = {
  id: string;
  pedido_id: string;
  nome: string;
  quantidade: number;
  observacao: string | null;
  produto_id: string | null;
};

export async function listItensDosPedidos(pedidoIds: string[]): Promise<ItemBruto[]> {
  if (pedidoIds.length === 0) return [];
  const { data, error } = await supabase
    .from("itens_pedido")
    .select("id,pedido_id,nome,quantidade,observacao,produto_id")
    .in("pedido_id", pedidoIds);
  if (error) throw error;
  return (data ?? []) as ItemBruto[];
}

export type ProdutoMeta = {
  id: string;
  categoria_id: string | null;
  estacao_id: string | null;
};

export async function listProdutosMeta(produtoIds: string[]): Promise<ProdutoMeta[]> {
  if (produtoIds.length === 0) return [];
  const { data, error } = await supabase
    .from("produtos")
    .select("id,categoria_id,estacao_id")
    .in("id", produtoIds);
  if (error) throw error;
  return (data ?? []) as ProdutoMeta[];
}

export async function listCategoriasNomes(
  categoriaIds: string[],
): Promise<Record<string, string>> {
  if (categoriaIds.length === 0) return {};
  const { data, error } = await supabase
    .from("categorias")
    .select("id,nome")
    .in("id", categoriaIds);
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((c) => [c.id, c.nome]));
}

export async function contarPedidosConcluidosHoje(tenantId: string): Promise<number> {
  const inicio = new Date();
  inicio.setHours(0, 0, 0, 0);
  const { count, error } = await supabase
    .from("pedidos")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .in("status", [...KDS_STATUS_CONCLUIDOS])
    .gte("criado_em", inicio.toISOString());
  if (error) throw error;
  return count ?? 0;
}

export async function getModoRush(tenantId: string): Promise<boolean> {
  const { data } = await supabase
    .from("configuracoes")
    .select("modo_rush_ativo")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  return Boolean(data?.modo_rush_ativo);
}

export async function marcarPedidoPronto(pedidoId: string): Promise<void> {
  const { error } = await supabase
    .from("pedidos")
    .update({ status: "pronto" })
    .eq("id", pedidoId);
  if (error) throw error;
}

/** Tipagem do shape de KDSItem é montada na camada de application/hook,
 *  pois requer o catálogo de estações para resolver o fallback. */
export type { KDSItem };