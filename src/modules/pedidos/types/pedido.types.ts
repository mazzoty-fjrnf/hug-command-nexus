import type { Database } from "@/integrations/supabase/types";
import type { Canal, PedidoStatus } from "../domain";

/** Linha bruta do banco (gerada pelo Supabase). */
export type PedidoRowDB = Database["public"]["Tables"]["pedidos"]["Row"];
export type ItemPedidoRowDB = Database["public"]["Tables"]["itens_pedido"]["Row"];

/** Shape canônico de Pedido usado pela camada de aplicação/UI. */
export type Pedido = {
  id: string;
  tenantId: string;
  numero: number;
  modo: string;
  canal: Canal | null;
  status: PedidoStatus | string;
  origem: string | null;
  origemDetalhe: string | null;
  mesaId: string | null;
  mesaNumero: string | null;
  clienteNome: string | null;
  clienteTelefone: string | null;
  clienteEndereco: string | null;
  total: number;
  desconto: number;
  formaPagamento: string | null;
  observacoes: string | null;
  pessoas: number;
  comandaId: string | null;
  criadoEm: string;
  atualizadoEm: string;
};

export type ItemPedido = {
  id: string;
  pedidoId: string;
  produtoId: string | null;
  nome: string;
  quantidade: number;
  precoUnitario: number;
  subtotal: number;
  observacao: string | null;
};

/** Filtros suportados pela listagem. */
export type PedidoListFilter = {
  tenantId: string;
  limit?: number;
  status?: string;
  canal?: Canal;
  mesaId?: string;
};