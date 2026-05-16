export type UnidadeMedida = "un" | "kg" | "g" | "l" | "ml" | "cx" | "pct";
export type CategoriaEstoque =
  | "ingrediente"
  | "bebida"
  | "embalagem"
  | "limpeza"
  | "outro";
export type TipoMovimentacao =
  | "entrada"
  | "saida"
  | "ajuste_inventario"
  | "correcao";

/** Status operacional — calculado no frontend. */
export type StatusEstoque = "saudavel" | "atencao" | "critico";

export interface EstoqueItem {
  id: string;
  tenant_id: string;
  codigo: string | null;
  nome: string;
  categoria: CategoriaEstoque;
  unidade: UnidadeMedida;
  fornecedor: string | null;
  quantidade_atual: number;
  quantidade_minima: number;
  quantidade_ideal: number | null;
  custo_unitario: number | null;
  ativo: boolean;
  ultima_movimentacao_em: string | null;
  criado_em: string;
  atualizado_em: string;
}

export interface EstoqueMovimentacao {
  id: string;
  tenant_id: string;
  item_id: string;
  tipo: TipoMovimentacao;
  quantidade: number;
  quantidade_anterior: number;
  quantidade_posterior: number;
  motivo: string | null;
  pedido_id: string | null;
  usuario_id: string | null;
  criado_em: string;
}

export const UNIDADE_LABEL: Record<UnidadeMedida, string> = {
  un: "un",
  kg: "kg",
  g: "g",
  l: "L",
  ml: "ml",
  cx: "cx",
  pct: "pct",
};

export const CATEGORIA_LABEL: Record<CategoriaEstoque, string> = {
  ingrediente: "Ingrediente",
  bebida: "Bebida",
  embalagem: "Embalagem",
  limpeza: "Limpeza",
  outro: "Outro",
};

export const TIPO_LABEL: Record<TipoMovimentacao, string> = {
  entrada: "Entrada",
  saida: "Saída",
  ajuste_inventario: "Ajuste de inventário",
  correcao: "Correção",
};

export function calcularStatus(
  quantidadeAtual: number,
  quantidadeMinima: number,
): StatusEstoque {
  if (quantidadeAtual <= 0) return "critico";
  if (quantidadeMinima > 0 && quantidadeAtual <= quantidadeMinima) {
    return "critico";
  }
  if (quantidadeMinima > 0 && quantidadeAtual <= quantidadeMinima * 1.5) {
    return "atencao";
  }
  return "saudavel";
}

export function statusLabel(status: StatusEstoque): string {
  switch (status) {
    case "critico":
      return "Crítico";
    case "atencao":
      return "Atenção";
    case "saudavel":
      return "Saudável";
  }
}
