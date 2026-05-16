/**
 * Service de Pedidos — única camada que fala com Supabase.
 * Não contém regra de negócio: apenas leitura/escrita.
 */

import { supabase } from "@/integrations/supabase/client";
import type { ItemPedidoRowDB, PedidoListFilter, PedidoRowDB } from "../types/pedido.types";

export async function listPedidos(filter: PedidoListFilter): Promise<PedidoRowDB[]> {
  let q = supabase
    .from("pedidos")
    .select("*")
    .eq("tenant_id", filter.tenantId)
    .order("criado_em", { ascending: false });

  if (filter.status) q = q.eq("status", filter.status);
  if (filter.canal) q = q.eq("canal", filter.canal);
  if (filter.mesaId) q = q.eq("mesa_id", filter.mesaId);
  if (filter.limit) q = q.limit(filter.limit);

  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as PedidoRowDB[];
}

export async function getPedido(id: string): Promise<PedidoRowDB | null> {
  const { data, error } = await supabase.from("pedidos").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return (data as PedidoRowDB) ?? null;
}

export async function listItensPorPedidos(pedidoIds: string[]): Promise<ItemPedidoRowDB[]> {
  if (pedidoIds.length === 0) return [];
  const { data, error } = await supabase
    .from("itens_pedido")
    .select("*")
    .in("pedido_id", pedidoIds);
  if (error) throw error;
  return (data ?? []) as ItemPedidoRowDB[];
}

export async function updateStatusPedido(id: string, status: string): Promise<void> {
  const { error } = await supabase.from("pedidos").update({ status }).eq("id", id);
  if (error) throw error;
}