import { STATUS_LABEL, STATUS_STYLE } from "@/lib/pedidos";

export function StatusBadge({ status }: { status: string }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE.novo;
  return (
    <span
      className={`inline-flex items-center gap-1.5 ${s.bg} ${s.fg} text-[11px] font-semibold uppercase tracking-wider px-2 h-6 rounded-full`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}
