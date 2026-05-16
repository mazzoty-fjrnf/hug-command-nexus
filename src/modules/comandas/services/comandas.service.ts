import { supabase } from "@/integrations/supabase/client";
import type { Comanda } from "../types/comanda.types";
const SELECT = "id,tenant_id,mesa_numero,status,total,aberta_em,fechada_em,aberta_por,fechada_por";
export async function getComandaAberta(tenantId: string, mesaNumero: string): Promise<Comanda | null> {
  const { data } = await supabase.from("comandas_mesa").select(SELECT)
    .eq("tenant_id", tenantId).eq("mesa_numero", String(mesaNumero))
    .eq("status", "aberta").maybeSingle();
  return (data as Comanda) ?? null;
}
export async function inserirComanda(tenantId: string, mesaNumero: string, usuarioId?: string | null) {
  return supabase.from("comandas_mesa").insert({
    tenant_id: tenantId, mesa_numero: String(mesaNumero), aberta_por: usuarioId ?? null,
  }).select(SELECT).single();
}
export async function getStatusEtotal(comandaId: string) {
  return supabase.from("comandas_mesa").select("total,status").eq("id", comandaId).maybeSingle();
}
export async function listarPedidosAtivos(comandaId: string) {
  return supabase.from("pedidos").select("id,status").eq("comanda_id", comandaId).in("status", ["novo", "preparo"]);
}
export async function marcarComandaFechada(comandaId: string, usuarioId?: string | null) {
  return supabase.from("comandas_mesa").update({
    status: "fechada", fechada_em: new Date().toISOString(), fechada_por: usuarioId ?? null,
  }).eq("id", comandaId).eq("status", "aberta");
}
export async function rpcIncrementarTotal(comandaId: string, delta: number) {
  return supabase.rpc("incrementar_total_comanda" as never, { _id: comandaId, _delta: delta } as never);
}
export async function getComandaPorMesa(tenantId: string, mesaNumero: string) {
  return supabase.from("comandas_mesa").select("id,total,pessoas,aberta_em")
    .eq("tenant_id", tenantId).eq("mesa_numero", String(mesaNumero))
    .eq("status", "aberta").maybeSingle();
}
export async function listarPedidosComItens(comandaId: string) {
  return supabase.from("pedidos").select("id,numero,status,total,criado_em")
    .eq("comanda_id", comandaId).order("criado_em", { ascending: true });
}
export async function listarItensDePedidos(pedidoIds: string[]) {
  if (pedidoIds.length === 0) return { data: [] as Array<Record<string, unknown>>, error: null };
  return supabase.from("itens_pedido")
    .select("id,pedido_id,nome,quantidade,preco_unitario,subtotal,observacao")
    .in("pedido_id", pedidoIds);
}
export async function pedirContaPedidos(comandaId: string) {
  return supabase.from("pedidos").update({ status: "conta" })
    .eq("comanda_id", comandaId).in("status", ["pronto", "preparo", "novo"]);
}
export async function atualizarPessoas(comandaId: string, pessoas: number) {
  return supabase.from("comandas_mesa").update({ pessoas: Math.max(1, pessoas) }).eq("id", comandaId);
}
