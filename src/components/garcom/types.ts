export type Sessao = { userId: string; tenantId: string; nome: string };
export type Categoria = { id: string; nome: string; ordem: number };
export type Produto = {
  id: string;
  nome: string;
  descricao: string | null;
  preco: number;
  categoria_id: string | null;
};
export type PedidoMesa = {
  id: string;
  mesa_numero: string | null;
  status: string;
  criado_em: string;
};
export type Mesa = {
  numero: number;
  area: string;
  status: "livre" | "ocupada" | "conta";
  pedidoId?: string;
  abertaHa?: number;
};
export type ItemCarrinho = {
  uid: string;
  produto_id: string;
  nome: string;
  preco: number;
  quantidade: number;
  observacao?: string;
};
export type ItemEnviado = {
  id: string;
  nome: string;
  quantidade: number;
  preco_unitario: number;
  subtotal: number;
  observacao: string | null;
};
export type PedidoEnviado = {
  id: string;
  numero: number;
  status: string;
  total: number;
  criado_em: string;
  itens: ItemEnviado[];
};
export type ComandaAtual = {
  id: string;
  total: number;
  pessoas: number;
  aberta_em: string;
  pedidos: PedidoEnviado[];
};

export const HEX = {
  brasa: "#FF5A1F",
  limao: "#C7F23B",
  canvas: "#FBF8F4",
  surface: "#FFFFFF",
  inverse: "#0B0B0F",
  sucesso: "#00A656",
  atencao: "#FFB020",
  erro: "#E5304A",
};

export function minsSince(iso: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
}
export function fmtTime(min: number) {
  if (min < 60) return `${min}min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}h${String(m).padStart(2, "0")}`;
}
export function normalize(s: string) {
  return (s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
