/**
 * Domínio de Pedidos — definições centrais.
 * Enums, fluxos de status, mappings e capabilities.
 * Não importa React, Supabase ou camadas externas.
 */

export const STATUS_FLOW = ["novo", "preparo", "pronto", "finalizado"] as const;
export type PedidoStatusFluxo = (typeof STATUS_FLOW)[number];
export type PedidoStatus = PedidoStatusFluxo | "cancelado";

export const STATUS_LABEL: Record<string, string> = {
  novo: "Novo",
  preparo: "Preparo",
  pronto: "Pronto",
  finalizado: "Finalizado",
  cancelado: "Cancelado",
};

export const STATUS_STYLE: Record<string, { bg: string; fg: string; dot: string; strip: string }> = {
  novo:       { bg: "bg-info-50",    fg: "text-info-700",    dot: "bg-info-500",    strip: "bg-info-500" },
  preparo:    { bg: "bg-warning-50", fg: "text-warning-700", dot: "bg-warning-500", strip: "bg-warning-500" },
  pronto:     { bg: "bg-limao-300",  fg: "text-tinta-900",   dot: "bg-limao-600",   strip: "bg-limao-500" },
  finalizado: { bg: "bg-success-50", fg: "text-success-700", dot: "bg-success-500", strip: "bg-success-500" },
  cancelado:  { bg: "bg-danger-50",  fg: "text-danger-700",  dot: "bg-danger-500",  strip: "bg-danger-500" },
};

export function nextStatus(s: string): string | null {
  const idx = STATUS_FLOW.indexOf(s as PedidoStatusFluxo);
  if (idx === -1 || idx === STATUS_FLOW.length - 1) return null;
  return STATUS_FLOW[idx + 1];
}

export function pagamentoStyle(forma: string | null) {
  const f = (forma ?? "").toLowerCase();
  if (f.includes("pix"))  return { bg: "bg-success-50", fg: "text-success-700", label: "PIX" };
  if (f.includes("cart")) return { bg: "bg-info-50",    fg: "text-info-700",    label: "Cartão" };
  if (f.includes("dinh")) return { bg: "bg-warning-50", fg: "text-warning-700", label: "Dinheiro" };
  return { bg: "bg-tinta-50", fg: "text-fg-2", label: forma ?? "—" };
}

/** Canais suportados (espelha enum canal_pedido no banco). */
export const CANAIS = ["delivery", "retirada", "mesa", "balcao"] as const;
export type Canal = (typeof CANAIS)[number];

/** Modo legado — mantido para retrocompat com pedidos.modo. */
export const MODOS = ["delivery", "retirada", "mesa", "balcao"] as const;
export type Modo = (typeof MODOS)[number];

export function modoLabel(modo: string): string {
  if (modo === "mesa") return "Mesa";
  if (modo === "balcao") return "Balcão";
  if (modo === "delivery") return "Delivery";
  if (modo === "retirada") return "Retirada";
  return modo;
}

export function canalLabel(canal: string): string {
  return modoLabel(canal);
}

/** Capabilities por canal — usado por UIs e channels operacionais. */
export const CANAL_CAPABILITIES: Record<Canal, {
  pedeEndereco: boolean;
  pedeMesa: boolean;
  pedeCliente: boolean;
  taxaServico: boolean;
}> = {
  delivery: { pedeEndereco: true, pedeMesa: false, pedeCliente: true, taxaServico: false },
  retirada: { pedeEndereco: false, pedeMesa: false, pedeCliente: true, taxaServico: false },
  mesa: { pedeEndereco: false, pedeMesa: true, pedeCliente: false, taxaServico: true },
  balcao: { pedeEndereco: false, pedeMesa: false, pedeCliente: false, taxaServico: false },
};