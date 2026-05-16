import type { Database } from "@/integrations/supabase/types";

export type EstacaoRowDB = Database["public"]["Tables"]["estacoes"]["Row"];

export type EstacaoMeta = {
  id: string;
  nome: string;
  icone: string;
  ordem: number;
};

export type KDSPedido = {
  id: string;
  numero: number;
  mesaNumero: string | null;
  clienteNome: string | null;
  modo: string;
  status: string;
  criadoEm: string;
  observacoes: string | null;
};

export type KDSItem = {
  id: string;
  pedidoId: string;
  nome: string;
  quantidade: number;
  observacao: string | null;
  produtoId: string | null;
  /** Estação resolvida (id da estação real). */
  estacao: string;
};

/** Filtro de seleção de estação no KDS. */
export type EstacaoFiltro = string | "todos";