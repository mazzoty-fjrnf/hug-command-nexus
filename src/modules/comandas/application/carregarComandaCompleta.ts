import { getComandaPorMesa, listarItensDePedidos, listarPedidosComItens } from "../services/comandas.service";
import type { ComandaCompleta, ComandaPedidoResumo } from "../types/comanda.types";
export async function carregarComandaCompleta(tenantId: string, mesaNumero: string): Promise<ComandaCompleta | null> {
  const { data: c } = await getComandaPorMesa(tenantId, mesaNumero);
  if (!c) return null;
  const { data: peds } = await listarPedidosComItens(c.id as string);
  const pedidos = (peds as Array<{ id: string; numero: number; status: string; total: number; criado_em: string }>) ?? [];
  const ids = pedidos.map((p) => p.id);
  const itensPorPedido: Record<string, ComandaPedidoResumo["itens"]> = {};
  if (ids.length) {
    const { data: itens } = await listarItensDePedidos(ids);
    (itens ?? []).forEach((it) => {
      const row = it as { id: string; pedido_id: string; nome: string; quantidade: number; preco_unitario: number; subtotal: number; observacao: string | null };
      (itensPorPedido[row.pedido_id] ??= []).push({
        id: row.id, nome: row.nome, quantidade: row.quantidade,
        preco_unitario: Number(row.preco_unitario), subtotal: Number(row.subtotal), observacao: row.observacao,
      });
    });
  }
  return {
    id: c.id as string, total: Number(c.total), pessoas: Number(c.pessoas ?? 1), aberta_em: c.aberta_em as string,
    pedidos: pedidos.map((p) => ({ ...p, total: Number(p.total), itens: itensPorPedido[p.id] ?? [] })),
  };
}
