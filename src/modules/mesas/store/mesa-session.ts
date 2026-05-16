/**
 * Sessão local da mesa (autoatendimento via QR).
 * - TTL de 12h
 * - Renovada por atividade do usuário (touch)
 * - SSR-safe: todas as leituras checam typeof window
 */

const KEY = "comanda:mesa-session";
export const MESA_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export type MesaSession = {
  tenantSlug: string;
  mesaId: string;
  token: string;
  openedAt: number;
  expiresAt: number;
};

function read(): MesaSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MesaSession;
    if (!parsed?.expiresAt || Date.now() > parsed.expiresAt) {
      window.localStorage.removeItem(KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function write(s: MesaSession) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* quota cheia ou storage indisponível — silencioso */
  }
}

export const mesaSession = {
  get(): MesaSession | null {
    return read();
  },
  start(input: Pick<MesaSession, "tenantSlug" | "mesaId" | "token">): MesaSession {
    const now = Date.now();
    const next: MesaSession = {
      ...input,
      openedAt: now,
      expiresAt: now + MESA_SESSION_TTL_MS,
    };
    write(next);
    return next;
  },
  /** Renova expiresAt sem alterar openedAt. No-op se não houver sessão. */
  touch(): MesaSession | null {
    const cur = read();
    if (!cur) return null;
    const next: MesaSession = { ...cur, expiresAt: Date.now() + MESA_SESSION_TTL_MS };
    write(next);
    return next;
  },
  clear() {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(KEY);
  },
  isActive(): boolean {
    return read() !== null;
  },
};