import { usePedidoTick } from "@/hooks/usePedidoTick";

type Tone = "ok" | "warn" | "late";

function tone(min: number): Tone {
  if (min < 8) return "ok";
  if (min < 15) return "warn";
  return "late";
}

const STYLES: Record<Tone, string> = {
  ok:   "bg-success-50 text-success-700",
  warn: "bg-warning-50 text-warning-700",
  late: "bg-danger-50 text-danger-700",
};

function fmt(totalSec: number) {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Chip de SLA — formato MM:SS, cor por threshold (<8min ok / 8-15 warn / >15 late+pulse).
 */
export function PedidoTimer({
  criadoEm,
  paused = false,
}: {
  criadoEm: string;
  paused?: boolean;
}) {
  const now = usePedidoTick();
  const created = new Date(criadoEm).getTime();
  const ms = Math.max(0, (paused ? created : now) - created);
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const t = tone(min);
  return (
    <span
      className={[
        "inline-flex items-center justify-center h-6 px-2 rounded-md font-mono tabular text-[12px] font-medium leading-none",
        STYLES[t],
        t === "late" && !paused ? "brasa-pulse" : "",
      ].join(" ")}
      aria-label={`Tempo decorrido ${fmt(totalSec)}`}
    >
      {fmt(totalSec)}
    </span>
  );
}
