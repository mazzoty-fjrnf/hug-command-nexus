/**
 * Tipos do módulo fiscal (NFC-e / NF-e via NFe.io).
 */

export type StatusNota =
  | "pendente"
  | "processando"
  | "emitida"
  | "cancelada"
  | "erro";

export type TipoNota = "nfce" | "nfe";

export type FormaPagamentoNFCe = "cash" | "credit" | "debit" | "pix";

export interface ItemNota {
  descricao: string;
  quantidade: number;
  valor_unitario: number;
  /** Código NCM do produto (8 dígitos). */
  ncm?: string;
  /** CFOP, padrão 5102 para venda em restaurante. */
  cfop?: string;
}

export interface EmitirNotaInput {
  comanda_id?: string;
  pedido_id?: string;
  tipo?: TipoNota;
  cpf_cnpj?: string;
  nome_destinatario?: string;
  email_destinatario?: string;
  valor_total: number;
  valor_desconto?: number;
  forma_pagamento?: FormaPagamentoNFCe;
  itens: ItemNota[];
}

/**
 * Espelha a tabela `notas_fiscais`. As colunas reais usam `criado_em`/`atualizado_em`,
 * mas expomos aliases `created_at`/`updated_at` para conveniência.
 */
export interface NotaFiscal {
  id: string;
  tenant_id: string;
  comanda_id?: string | null;
  pedido_id?: string | null;

  nfeio_id?: string | null;
  status: StatusNota;
  tipo: TipoNota;

  cpf_cnpj?: string | null;
  nome_destinatario?: string | null;
  email_destinatario?: string | null;

  valor_total: number;
  valor_desconto: number;
  valor_impostos?: number | null;

  numero_nota?: string | null;
  serie?: string | null;
  chave_acesso?: string | null;
  xml_url?: string | null;
  pdf_url?: string | null;
  mensagem_erro?: string | null;

  tentativas: number;
  emitida_em?: string | null;
  cancelada_em?: string | null;
  criado_em: string;
  atualizado_em: string;
}