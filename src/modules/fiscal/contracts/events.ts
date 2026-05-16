export const FISCAL_EVENTS_VERSION = "v1" as const;
export const FISCAL_EVENTS = {
  emissaoIniciada: "nota.emissao.iniciada", emissaoConcluida: "nota.emissao.concluida",
  emissaoFalhou: "nota.emissao.falhou", notaCancelada: "nota.cancelada", webhookRecebido: "nota.webhook",
} as const;
export type FiscalEventName = (typeof FISCAL_EVENTS)[keyof typeof FISCAL_EVENTS];
