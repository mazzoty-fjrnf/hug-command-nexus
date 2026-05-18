export type TipoMovimento = "entrada" | "saida" | "sangria" | "suprimento";
export type MovimentacaoInput = {
  tenantId: string;
  tipo: TipoMovimento;
  valor: number;
  motivo?: string | null;
  categoria?: string | null;
  comandaId?: string | null;
  usuarioId?: string | null;
};
