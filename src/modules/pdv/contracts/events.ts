export const PDV_EVENTS_VERSION = "v1" as const;
export const PDV_EVENTS = {
  vendaIniciada: "pdv.venda.iniciada", itemAdicionado: "pdv.item.adicionado",
  vendaFinalizada: "pdv.venda.finalizada", vendaCancelada: "pdv.venda.cancelada",
  trocoCalculado: "pdv.troco.calculado",
} as const;
export type PdvEventName = (typeof PDV_EVENTS)[keyof typeof PDV_EVENTS];
