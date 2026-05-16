/**
 * Service de Estoque — única camada que fala com Supabase.
 * Movimentações sempre via RPC `registrar_movimentacao` (atômica + auditada).
 */
import { supabase } from "@/integrations/supabase/client";
import type {
  EstoqueItem,
  EstoqueMovimentacao,
  CategoriaEstoque,
  TipoMovimentacao,
} from "../types/estoque.types";

export type ListarItensFiltros = {
  tenantId: string;
  categoria?: CategoriaEstoque;
  busca?: string;
  apenasAtivos?: boolean;
};

export async function listarItens(
  filtros: ListarItensFiltros,
): Promise<EstoqueItem[]> {
  let q = supabase
    .from("estoque_itens")
    .select("*")
    .eq("tenant_id", filtros.tenantId)
    .order("nome", { ascending: true });

  if (filtros.apenasAtivos !== false) q = q.eq("ativo", true);
  if (filtros.categoria) q = q.eq("categoria", filtros.categoria);
  if (filtros.busca && filtros.busca.trim()) {
    const termo = filtros.busca.trim().replace(/[,]/g, " ");
    q = q.or(`nome.ilike.%${termo}%,codigo.ilike.%${termo}%`);
  }

  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map(toItem);
}

export type CriarItemInput = {
  tenant_id: string;
  codigo?: string | null;
  nome: string;
  categoria: EstoqueItem["categoria"];
  unidade: EstoqueItem["unidade"];
  fornecedor?: string | null;
  quantidade_atual: number;
  quantidade_minima: number;
  quantidade_ideal?: number | null;
  custo_unitario?: number | null;
};

export async function criarItem(
  input: CriarItemInput,
): Promise<EstoqueItem> {
  // Sempre insere com saldo zero. Se quantidade_atual > 0, registra
  // uma movimentação de "entrada" para auditoria.
  const { quantidade_atual, ...rest } = input;
  const { data, error } = await supabase
    .from("estoque_itens")
    .insert({ ...rest, quantidade_atual: 0 })
    .select("*")
    .single();
  if (error) throw error;

  if (quantidade_atual > 0) {
    await registrarMovimentacao({
      item_id: data.id,
      tipo: "entrada",
      quantidade: quantidade_atual,
      motivo: "Cadastro inicial",
    });
    // recarrega item para refletir saldo atualizado
    const { data: fresh } = await supabase
      .from("estoque_itens")
      .select("*")
      .eq("id", data.id)
      .single();
    if (fresh) return toItem(fresh);
  }
  return toItem(data);
}

export type EditarItemInput = Partial<
  Omit<CriarItemInput, "tenant_id" | "quantidade_atual">
> & { ativo?: boolean };

export async function editarItem(
  id: string,
  patch: EditarItemInput,
): Promise<EstoqueItem> {
  const { data, error } = await supabase
    .from("estoque_itens")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return toItem(data);
}

export async function arquivarItem(id: string): Promise<void> {
  const { error } = await supabase
    .from("estoque_itens")
    .update({ ativo: false })
    .eq("id", id);
  if (error) throw error;
}

export type RegistrarMovimentacaoInput = {
  item_id: string;
  tipo: TipoMovimentacao;
  quantidade: number;
  motivo?: string | null;
};

export async function registrarMovimentacao(
  input: RegistrarMovimentacaoInput,
): Promise<EstoqueMovimentacao> {
  const { data, error } = await supabase.rpc("registrar_movimentacao", {
    _item_id: input.item_id,
    _tipo: input.tipo,
    _quantidade: input.quantidade,
    _motivo: input.motivo ?? undefined,
  });
  if (error) throw error;
  return data as unknown as EstoqueMovimentacao;
}

export async function listarMovimentacoes(
  itemId: string,
  limite = 20,
): Promise<EstoqueMovimentacao[]> {
  const { data, error } = await supabase
    .from("estoque_movimentacoes")
    .select("*")
    .eq("item_id", itemId)
    .order("criado_em", { ascending: false })
    .limit(limite);
  if (error) throw error;
  return (data ?? []) as unknown as EstoqueMovimentacao[];
}

type Row = {
  id: string;
  tenant_id: string;
  codigo: string | null;
  nome: string;
  categoria: EstoqueItem["categoria"];
  unidade: EstoqueItem["unidade"];
  fornecedor: string | null;
  quantidade_atual: number | string;
  quantidade_minima: number | string;
  quantidade_ideal: number | string | null;
  custo_unitario: number | string | null;
  ativo: boolean;
  ultima_movimentacao_em: string | null;
  criado_em: string;
  atualizado_em: string;
};

function toItem(r: Row): EstoqueItem {
  return {
    id: r.id,
    tenant_id: r.tenant_id,
    codigo: r.codigo,
    nome: r.nome,
    categoria: r.categoria,
    unidade: r.unidade,
    fornecedor: r.fornecedor,
    quantidade_atual: Number(r.quantidade_atual),
    quantidade_minima: Number(r.quantidade_minima),
    quantidade_ideal:
      r.quantidade_ideal === null ? null : Number(r.quantidade_ideal),
    custo_unitario:
      r.custo_unitario === null ? null : Number(r.custo_unitario),
    ativo: r.ativo,
    ultima_movimentacao_em: r.ultima_movimentacao_em,
    criado_em: r.criado_em,
    atualizado_em: r.atualizado_em,
  };
}
