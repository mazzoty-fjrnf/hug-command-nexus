/**
 * Adapters de retrocompatibilidade.
 *
 * O tipo `PedidoRow` historicamente vivia em
 * `src/components/admin/PedidoModal.tsx` e era usado pela UI antiga.
 * Aqui mantemos um alias compatível, ao mesmo tempo em que a camada
 * canônica passa a ser `Pedido` (camelCase) em `types/pedido.types`.
 *
 * Também expomos um `normalizePedido` para futura transição gradual.
 */

import type { Pedido, PedidoRowDB } from "../types/pedido.types";
import type { Canal } from "../domain";

/** Shape legado, idêntico ao usado por PedidoModal/PedidosTable. */
export type LegacyPedidoRow = {
  id: string;
  numero: number;
  modo: string;
  status: string;
  cliente_nome: string | null;
  cliente_telefone: string | null;
  cliente_endereco: string | null;
  mesa_numero: string | null;
  origem: string | null;
  total: number;
  desconto: number;
  forma_pagamento: string | null;
  observacoes: string | null;
  criado_em: string;
};

export function normalizePedido(row: PedidoRowDB): Pedido {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    numero: row.numero,
    modo: row.modo,
    canal: (row.canal as Canal | null) ?? null,
    status: row.status,
    origem: row.origem,
    origemDetalhe: row.origem_detalhe,
    mesaId: row.mesa_id,
    mesaNumero: row.mesa_numero,
    clienteNome: row.cliente_nome,
    clienteTelefone: row.cliente_telefone,
    clienteEndereco: row.cliente_endereco,
    total: Number(row.total ?? 0),
    desconto: Number(row.desconto ?? 0),
    formaPagamento: row.forma_pagamento,
    observacoes: row.observacoes,
    pessoas: row.pessoas ?? 1,
    comandaId: row.comanda_id,
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
  };
}