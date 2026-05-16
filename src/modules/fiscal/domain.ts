import type { FormaPagamentoNFCe, StatusNota, TipoNota } from "./types/fiscal.types";
export const STATUS_NOTA: readonly StatusNota[] = ["pendente", "processando", "emitida", "cancelada", "erro"] as const;
export const TIPOS_NOTA: readonly TipoNota[] = ["nfce", "nfe"] as const;
export const FORMAS_PAGAMENTO_NFCE: readonly FormaPagamentoNFCe[] = ["cash", "credit", "debit", "pix"] as const;
export const STATUS_TERMINAIS: readonly StatusNota[] = ["emitida", "cancelada", "erro"] as const;
export const FORMA_PAGAMENTO_PARA_NFCE: Record<string, FormaPagamentoNFCe> = {
  dinheiro: "cash", pix: "pix", credito: "credit", debito: "debit",
};
export function isTerminal(status: StatusNota): boolean { return STATUS_TERMINAIS.includes(status); }
export const STATUS_LABEL_FISCAL: Record<StatusNota, string> = {
  pendente: "Pendente", processando: "Processando", emitida: "Emitida", cancelada: "Cancelada", erro: "Erro",
};
export const CFOP_PADRAO = "5102";
