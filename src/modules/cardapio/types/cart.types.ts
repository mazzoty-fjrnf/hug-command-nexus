export type CartItem = {
  produto_id: string;
  nome: string;
  preco_unitario: number;
  quantidade: number;
  observacao?: string;
  adicionais?: { nome: string; preco: number }[];
  imagem_url?: string | null;
};
