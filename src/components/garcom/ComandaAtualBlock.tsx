import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { formatBRL } from "@/lib/format";
import { fmtTime, minsSince, type ComandaAtual } from "./types";

const STATUS_CORES: Record<string, { bg: string; fg: string; label: string }> = {
  novo: { bg: "#FFF1EA", fg: "#9A2E00", label: "Novo" },
  preparo: { bg: "#FFF7E0", fg: "#7A5A00", label: "Em preparo" },
  pronto: { bg: "#E8F8E0", fg: "#1F5C0A", label: "Pronto" },
  conta: { bg: "#EEFBC4", fg: "#5A6E10", label: "Conta pedida" },
  entregue: { bg: "#F0F0F0", fg: "#444", label: "Entregue" },
};

export function ComandaAtualBlock({ comanda }: { comanda: ComandaAtual }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="mx-4 mt-3 rounded-2xl bg-white p-4">
      <button
        onClick={() => setAberto((v) => !v)}
        className="w-full flex items-center justify-between gap-3"
      >
        <div className="text-left flex-1 min-w-0">
          <div className="text-[11px] uppercase tracking-wider text-stone-400">Comanda atual</div>
          <div className="flex items-baseline gap-3 mt-1">
            <span
              className="font-bold tabular-nums"
              style={{ fontFamily: "var(--font-mono)", fontSize: 22 }}
            >
              {formatBRL(comanda.total)}
            </span>
            <span className="text-xs text-stone-500">
              {comanda.pedidos.length} pedido{comanda.pedidos.length !== 1 ? "s" : ""} · aberta há {fmtTime(minsSince(comanda.aberta_em))}
            </span>
          </div>
        </div>
        {aberto ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>

      {aberto && (
        <div className="mt-3 pt-3 border-t space-y-3" style={{ borderColor: "rgba(11,11,15,0.06)" }}>
          {comanda.pedidos.length === 0 && (
            <p className="text-xs text-stone-400">Nenhum pedido ainda.</p>
          )}
          {comanda.pedidos.map((p) => {
            const st = STATUS_CORES[p.status] ?? STATUS_CORES.novo;
            return (
              <div key={p.id}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-xs font-bold tabular-nums"
                      style={{ fontFamily: "var(--font-mono)" }}
                    >
                      #{p.numero}
                    </span>
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide"
                      style={{ background: st.bg, color: st.fg }}
                    >
                      {st.label}
                    </span>
                  </div>
                  <span
                    className="text-xs font-bold tabular-nums"
                    style={{ fontFamily: "var(--font-mono)" }}
                  >
                    {formatBRL(p.total)}
                  </span>
                </div>
                <ul className="text-xs text-stone-600 space-y-0.5 pl-1">
                  {p.itens.map((i) => (
                    <li key={i.id}>
                      <span className="tabular-nums font-semibold">{i.quantidade}×</span> {i.nome}
                      {i.observacao && (
                        <span className="text-stone-400 italic"> · {i.observacao}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Re-render to update minsSince
export function useMinuteTick() {
  const [, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);
}
