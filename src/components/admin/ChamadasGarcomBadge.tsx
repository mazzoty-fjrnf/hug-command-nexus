import { useState } from "react";
import { Bell, Check, X } from "lucide-react";
import { useChamadasPendentes } from "@/modules/mesas/hooks/useChamadasPendentes";
import { marcarInteracao } from "@/modules/mesas/services/notificacao-sonora";

function tempoRelativo(iso: string): string {
  const d = new Date(iso).getTime();
  const diffMin = Math.max(0, Math.floor((Date.now() - d) / 60000));
  if (diffMin === 0) return "agora";
  if (diffMin === 1) return "há 1 min";
  return `há ${diffMin} min`;
}

export function ChamadasGarcomBadge({
  tenantId,
  userId,
}: {
  tenantId: string | null;
  userId?: string | null;
}) {
  const [aberto, setAberto] = useState(false);
  const { chamadas, total, atender } = useChamadasPendentes(tenantId, userId);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          marcarInteracao();
          setAberto((v) => !v);
        }}
        className="relative h-11 w-11 inline-flex items-center justify-center rounded-xl bg-surface border border-border hover:border-brasa/40 transition-colors"
        aria-label={`Chamadas de garçom${total > 0 ? ` (${total} pendentes)` : ""}`}
      >
        <Bell size={18} strokeWidth={2} />
        {total > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-[20px] h-[20px] px-1 inline-flex items-center justify-center rounded-full bg-error text-white text-[10px] font-semibold tabular-nums"
            style={{ animation: "brasa-pulse 1.2s ease-in-out infinite" }}
          >
            {total > 9 ? "9+" : total}
          </span>
        )}
      </button>

      {aberto && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setAberto(false)}
            aria-hidden
          />
          <div
            className="absolute right-8 top-[72px] z-40 w-[360px] max-w-[90vw] bg-surface border border-border rounded-2xl shadow-warm-lg overflow-hidden"
            role="dialog"
            aria-label="Chamadas de garçom"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <h3 className="font-display text-base">Chamadas de garçom</h3>
              <button
                type="button"
                onClick={() => setAberto(false)}
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-muted text-muted-foreground"
                aria-label="Fechar"
              >
                <X size={16} />
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto">
              {chamadas.length === 0 ? (
                <div className="px-4 py-10 text-center text-sm text-muted-foreground">
                  Nenhuma chamada pendente
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {chamadas.map((c) => (
                    <li key={c.id} className="flex items-center gap-3 px-4 py-3">
                      <div className="flex-1 min-w-0">
                        <p className="font-display font-bold text-base">
                          Mesa {c.mesa_numero}
                        </p>
                        <p className="text-xs text-muted-foreground font-mono tabular-nums">
                          {tempoRelativo(c.criado_em)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void atender(c.id)}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-success text-white text-xs font-semibold hover:bg-success/90 active:scale-[0.97] transition-all"
                      >
                        <Check size={14} strokeWidth={2.5} />
                        Atendida
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}

      <style>{`
        @keyframes brasa-pulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(229,48,74,0.55); }
          50% { box-shadow: 0 0 0 6px rgba(229,48,74,0); }
        }
      `}</style>
    </>
  );
}
