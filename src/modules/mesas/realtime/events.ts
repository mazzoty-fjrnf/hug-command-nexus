/**
 * Contratos de eventos realtime. Sem socket ativo nesta fase.
 * A próxima fase liga supabase.channel(...) usando estes tipos.
 */
import type { MesaEvent, MesaEventType } from "../types/mesa.types";

export type { MesaEvent, MesaEventType };

export const MESA_EVENT_TYPES: readonly MesaEventType[] = [
  "pedido.created",
  "pedido.preparing",
  "pedido.ready",
  "garcom.called",
  "conta.updated",
] as const;

export function isMesaEvent(x: unknown): x is MesaEvent {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return o.v === 1 && typeof o.type === "string" && (MESA_EVENT_TYPES as readonly string[]).includes(o.type);
}