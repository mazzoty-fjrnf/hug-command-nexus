/**
 * Caso de uso: montar o snapshot completo do KDS para um tenant.
 * Orquestra services + resolução de estação. Sem React.
 */

import {
  listCategoriasNomes,
  listEstacoesAtivas,
  listItensDosPedidos,
  listPedidosEmPreparo,
  listProdutosMeta,
  contarPedidosConcluidosHoje,
} from "../services/cozinha.service";
import { resolverEstacaoDoItem } from "./resolverEstacao";
import type { EstacaoMeta, KDSItem, KDSPedido } from "../types/kds.types";

export type KDSSnapshot = {
  estacoes: EstacaoMeta[];
  pedidos: KDSPedido[];
  itens: KDSItem[];
  prontosHoje: number;
};

export async function montarKDS(tenantId: string): Promise<KDSSnapshot> {
  const [estacoes, pedidos, prontosHoje] = await Promise.all([
    listEstacoesAtivas(tenantId),
    listPedidosEmPreparo(tenantId),
    contarPedidosConcluidosHoje(tenantId),
  ]);

  if (pedidos.length === 0) {
    return { estacoes, pedidos, itens: [], prontosHoje };
  }

  const itensBrutos = await listItensDosPedidos(pedidos.map((p) => p.id));
  const produtoIds = Array.from(
    new Set(itensBrutos.map((i) => i.produto_id).filter(Boolean) as string[]),
  );
  const produtos = await listProdutosMeta(produtoIds);
  const categoriaIds = Array.from(
    new Set(produtos.map((p) => p.categoria_id).filter(Boolean) as string[]),
  );
  const nomePorCategoria = await listCategoriasNomes(categoriaIds);

  const categoriaPorProduto: Record<string, string> = Object.fromEntries(
    produtos.map((p) => [p.id, p.categoria_id ? (nomePorCategoria[p.categoria_id] ?? "") : ""]),
  );
  const estacaoPorProduto: Record<string, string | null> = Object.fromEntries(
    produtos.map((p) => [p.id, p.estacao_id]),
  );

  const itens: KDSItem[] = itensBrutos.map((i) => ({
    id: i.id,
    pedidoId: i.pedido_id,
    nome: i.nome,
    quantidade: i.quantidade,
    observacao: i.observacao,
    produtoId: i.produto_id,
    estacao: resolverEstacaoDoItem({
      estacoes,
      estacaoDireta: i.produto_id ? estacaoPorProduto[i.produto_id] : null,
      categoria: i.produto_id ? categoriaPorProduto[i.produto_id] : null,
      nome: i.nome,
    }),
  }));

  return { estacoes, pedidos, itens, prontosHoje };
}