export const CAIXA_EVENTS_VERSION = "v1" as const;
export const CAIXA_EVENTS = {
  movimentoRegistrado: "caixa.movimento.registrado", caixaAberto: "caixa.aberto",
  caixaFechado: "caixa.fechado", sangriaRegistrada: "caixa.sangria", contaPaga: "conta.paga",
} as const;
export type CaixaEventName = (typeof CAIXA_EVENTS)[keyof typeof CAIXA_EVENTS];
