/**
 * Domínio Cozinha (KDS).
 * Constantes operacionais, thresholds de tempo, status de fluxo
 * e tokens visuais do KDS (cream/inverse).
 */

/** Status de pedido considerados "em produção" pela cozinha. */
export const KDS_STATUS_EM_PREPARO = ["novo", "preparo"] as const;

/** Status considerados concluídos para a cozinha (contagem do dia). */
export const KDS_STATUS_CONCLUIDOS = ["pronto", "finalizado"] as const;

/** Thresholds (em minutos) para classificação de tempo no KDS. */
export const KDS_THRESHOLDS = {
  noPrazo: 8,
  preparo: 15,
} as const;

/** Paleta inversa do KDS — alto contraste. */
export const KDS_COLORS = {
  bg: "#0B0B0F",
  fg: "#FBF8F4",
  noPrazo: "#C7F23B",
  preparo: "#FFB020",
  atrasado: "#E5304A",
  brasa: "#FF5A1F",
  sucesso: "#00A656",
} as const;

export type KDSTempoClasse = "no_prazo" | "preparo" | "atrasado";

export function classificarTempo(min: number): KDSTempoClasse {
  if (min < KDS_THRESHOLDS.noPrazo) return "no_prazo";
  if (min < KDS_THRESHOLDS.preparo) return "preparo";
  return "atrasado";
}

export function tempoCor(min: number): { color: string; label: string; classe: KDSTempoClasse } {
  const classe = classificarTempo(min);
  if (classe === "no_prazo") return { color: KDS_COLORS.noPrazo, label: "NO PRAZO", classe };
  if (classe === "preparo") return { color: KDS_COLORS.preparo, label: "PREPARO", classe };
  return { color: KDS_COLORS.atrasado, label: "ATRASADO", classe };
}

export function minutesSince(iso: string, now: number = Date.now()): number {
  return Math.floor((now - new Date(iso).getTime()) / 60000);
}