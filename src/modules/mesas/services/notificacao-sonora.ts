let ctx: AudioContext | null = null;
let interagiu = false;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    return null;
  }
  return ctx;
}

/** Marca que houve interação humana — habilita o áudio. */
export function marcarInteracao() {
  interagiu = true;
  const c = getCtx();
  if (c && c.state === "suspended") void c.resume();
}

export function podeTocar(): boolean {
  return interagiu && !!getCtx();
}

/** Bipe curto e claro (880 Hz, ~400ms). Silencioso se não houve interação. */
export function tocarBipe() {
  const c = getCtx();
  if (!c || !interagiu) return;
  if (c.state === "suspended") void c.resume();
  try {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.connect(gain);
    gain.connect(c.destination);
    osc.frequency.value = 880;
    osc.type = "sine";
    gain.gain.setValueAtTime(0.3, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.4);
    osc.start(c.currentTime);
    osc.stop(c.currentTime + 0.45);
  } catch {
    /* ignore */
  }
}
