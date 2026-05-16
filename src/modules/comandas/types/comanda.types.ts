export type ComandaStatus = "aberta" | "fechada";
export type Comanda = {
  id: string; tenant_id: string; mesa_numero: string; status: ComandaStatus;
  total: number; aberta_em: string; fechada_em: string | null;
  aberta_por: string | null; fechada_por: string | null;
};
export type ComandaPedidoResumo = {
  id: string; numero: number; status: string; total: number; criado_em: string;
  itens: Array<{ id: string; nome: string; quantidade: number;
    preco_unitario: number; subtotal: number; observacao: string | null; }>;
};
export type ComandaCompleta = {
  id: string; total: number; pessoas: number; aberta_em: string;
  pedidos: ComandaPedidoResumo[];
};
