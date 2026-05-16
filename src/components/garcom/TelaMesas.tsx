import { useMemo } from "react";
import { LayoutGrid } from "lucide-react";
import { fmtTime, HEX, type Mesa } from "./types";
import { EmptyState } from "@/components/EmptyState";

const AREA_ORDER_FALLBACK = ["Salão", "Mezanino", "Varanda", "Balcão"];

export function TelaMesas({
  sessao,
  iniciais,
  areas,
  areaAtiva,
  setAreaAtiva,
  mesas,
  resumo,
  loading,
  onAbrir,
}: {
  sessao: { nome: string } | null;
  iniciais: string;
  areas: string[];
  areaAtiva: string | null;
  setAreaAtiva: (a: string) => void;
  mesas: Mesa[];
  resumo: { ocupadas: number; conta: number; livres: number };
  loading: boolean;
  onAbrir: (m: Mesa) => void;
}) {
  const areasOrdenadas = useMemo(() => {
    const known = AREA_ORDER_FALLBACK.filter((a) => areas.includes(a));
    const extras = areas.filter((a) => !AREA_ORDER_FALLBACK.includes(a));
    return [...known, ...extras];
  }, [areas]);

  return (
    <>
      <header
        className="sticky top-0 z-20 px-4 pt-[env(safe-area-inset-top)] pb-3 bg-white border-b"
        style={{ borderColor: "rgba(11,11,15,0.06)" }}
      >
        <div className="flex items-center gap-3 pt-3">
          <div
            className="h-11 w-11 rounded-full flex items-center justify-center text-white font-bold"
            style={{ background: HEX.inverse, fontFamily: "var(--font-display)" }}
          >
            {iniciais}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="truncate" style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 20 }}>
              Salão · {sessao?.nome ?? "—"}
            </h1>
            <p className="text-xs text-stone-400">
              {resumo.ocupadas} ocupadas · {resumo.conta} conta pedida · {resumo.livres} livres
            </p>
          </div>
        </div>
      </header>

      {areasOrdenadas.length > 0 && (
        <div className="px-4 pt-3 pb-2 overflow-x-auto">
          <div className="flex gap-2 min-w-min">
            {areasOrdenadas.map((a) => {
              const ativo = a === areaAtiva;
              return (
                <button
                  key={a}
                  onClick={() => setAreaAtiva(a)}
                  className="px-4 h-11 rounded-full text-sm font-semibold whitespace-nowrap transition-all active:scale-[0.97]"
                  style={{
                    background: ativo ? HEX.inverse : "white",
                    color: ativo ? "white" : HEX.inverse,
                    border: ativo ? "none" : "1px solid rgba(11,11,15,0.1)",
                  }}
                >
                  {a}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="px-4 pt-2 pb-8">
        {loading ? (
          <div className="grid grid-cols-3 gap-3">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="aspect-square rounded-2xl animate-pulse" style={{ background: "#EFEAE0" }} />
            ))}
          </div>
        ) : mesas.length === 0 ? (
          <EmptyState icon={LayoutGrid} title="Sem mesas cadastradas" description="Cadastre mesas em Admin → Mesas para começar a operar o salão." />
        ) : (
          <div className="grid grid-cols-3 gap-3">
            {mesas.map((m) => (
              <CelulaMesa key={m.numero} mesa={m} onClick={() => onAbrir(m)} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function CelulaMesa({ mesa, onClick }: { mesa: Mesa; onClick: () => void }) {
  const styles = (() => {
    if (mesa.status === "ocupada")
      return { background: "#FFF1EA", border: `2px solid ${HEX.brasa}`, color: "#9A2E00" };
    if (mesa.status === "conta")
      return { background: "#EEFBC4", border: "2px solid #B6D936", color: "#5A6E10" };
    return { background: "#F5F2EC", border: "2px solid rgba(11,11,15,0.08)", color: HEX.inverse };
  })();
  const label = mesa.status === "livre" ? "Livre" : mesa.status === "conta" ? "Conta pedida" : "Ocupada";
  return (
    <button
      onClick={onClick}
      className="aspect-square rounded-2xl flex flex-col items-center justify-center transition-transform active:scale-[0.97]"
      style={styles}
    >
      <span style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 28, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
        {mesa.numero}
      </span>
      <span className="mt-1 text-[11px] font-semibold uppercase tracking-wider">{label}</span>
      {mesa.status === "ocupada" && mesa.abertaHa !== undefined && (
        <span className="mt-1 text-[11px] tabular-nums" style={{ fontFamily: "var(--font-mono)" }}>
          {fmtTime(mesa.abertaHa)}
        </span>
      )}
    </button>
  );
}
