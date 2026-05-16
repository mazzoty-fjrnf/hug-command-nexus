/**
 * Tick singleton — 1 setInterval global de 30s alimentando todos os timers
 * de SLA da página de Pedidos. Evita N timers concorrentes (1 por card).
 *
 * useSyncExternalStore para compatibilidade total com React 19 concorrente.
 */
import { useSyncExternalStore } from "react";

const TICK_MS = 30_000;

let now = Date.now();
let intervalId: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

function ensureInterval() {
  if (intervalId !== null || typeof window === "undefined") return;
  intervalId = setInterval(() => {
    now = Date.now();
    listeners.forEach((l) => l());
  }, TICK_MS);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  ensureInterval();
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  };
}

function getSnapshot() {
  return now;
}

function getServerSnapshot() {
  return 0;
}

/** Retorna `Date.now()` atualizado a cada 30s. */
export function usePedidoTick(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
