import { useEffect, useState } from "react";
import { Users, X } from "lucide-react";
import { HEX } from "./types";

export function AbrirMesaDialog({
  numero,
  open,
  onClose,
  onConfirmar,
}: {
  numero: number;
  open: boolean;
  onClose: () => void;
  onConfirmar: (pessoas: number) => void;
}) {
  const [pessoas, setPessoas] = useState(2);
  useEffect(() => {
    if (open) setPessoas(2);
  }, [open]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      style={{ background: "rgba(11,11,15,0.5)" }}
      onClick={onClose}
    >
      <div
        className="w-full sm:w-[420px] bg-white p-6 rounded-t-3xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 24px)" }}
      >
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 22 }}>
              Abrir mesa {numero}
            </h2>
            <p className="text-sm text-stone-500 mt-1">Quantas pessoas estão na mesa?</p>
          </div>
          <button onClick={onClose} className="h-10 w-10 rounded-full flex items-center justify-center hover:bg-stone-100">
            <X size={20} />
          </button>
        </div>

        <div className="flex items-center justify-center gap-4 my-8">
          <button
            onClick={() => setPessoas((n) => Math.max(1, n - 1))}
            className="h-14 w-14 rounded-full font-bold text-2xl flex items-center justify-center active:scale-[0.95]"
            style={{ background: "#F5F2EC" }}
          >
            −
          </button>
          <div className="flex items-center gap-2 min-w-[100px] justify-center">
            <Users size={28} style={{ color: HEX.brasa }} />
            <span
              className="tabular-nums"
              style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 48 }}
            >
              {pessoas}
            </span>
          </div>
          <button
            onClick={() => setPessoas((n) => Math.min(50, n + 1))}
            className="h-14 w-14 rounded-full font-bold text-2xl flex items-center justify-center active:scale-[0.95]"
            style={{ background: "#F5F2EC" }}
          >
            +
          </button>
        </div>

        <button
          onClick={() => onConfirmar(pessoas)}
          className="w-full h-14 rounded-2xl font-bold text-base active:scale-[0.97] transition-transform"
          style={{ background: HEX.brasa, color: "white" }}
        >
          Abrir comanda
        </button>
      </div>
    </div>
  );
}
