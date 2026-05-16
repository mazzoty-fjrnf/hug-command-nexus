import { Search, Plus, Archive } from "lucide-react";
import type { CategoriaEstoque } from "@/modules/estoque/types/estoque.types";
import { CATEGORIA_LABEL } from "@/modules/estoque/types/estoque.types";

const CATEGORIAS: (CategoriaEstoque | "todas")[] = [
  "todas",
  "ingrediente",
  "bebida",
  "embalagem",
  "limpeza",
  "outro",
];

export function EstoqueToolbar({
  query,
  setQuery,
  categoria,
  setCategoria,
  apenasCriticos,
  setApenasCriticos,
  criticosCount,
  incluirArquivados,
  setIncluirArquivados,
  onNovo,
}: {
  query: string;
  setQuery: (v: string) => void;
  categoria: CategoriaEstoque | "todas";
  setCategoria: (v: CategoriaEstoque | "todas") => void;
  apenasCriticos: boolean;
  setApenasCriticos: (v: boolean) => void;
  criticosCount: number;
  incluirArquivados: boolean;
  setIncluirArquivados: (v: boolean) => void;
  onNovo: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search
            size={16}
            strokeWidth={2}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nome ou código"
            className="w-full h-11 pl-11 pr-4 rounded-full bg-surface border border-border text-sm shadow-warm-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brasa/30"
          />
        </div>

        <button
          type="button"
          onClick={() => setApenasCriticos(!apenasCriticos)}
          className={[
            "h-11 px-4 rounded-full inline-flex items-center gap-2 text-sm font-medium transition-colors",
            apenasCriticos
              ? "bg-destructive text-destructive-foreground"
              : "bg-surface border border-border text-foreground hover:bg-muted",
          ].join(" ")}
        >
          Críticos
          <span
            className={[
              "tabular font-mono text-xs px-1.5 h-5 inline-flex items-center justify-center rounded-full",
              apenasCriticos
                ? "bg-white/20 text-destructive-foreground"
                : "bg-destructive/10 text-destructive",
            ].join(" ")}
          >
            {criticosCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setIncluirArquivados(!incluirArquivados)}
          className={[
            "h-11 px-3 rounded-full inline-flex items-center gap-2 text-sm transition-colors",
            incluirArquivados
              ? "bg-foreground text-background"
              : "bg-surface border border-border text-muted-foreground hover:bg-muted",
          ].join(" ")}
          title="Mostrar arquivados"
        >
          <Archive size={16} strokeWidth={2} />
          {incluirArquivados ? "Mostrando arquivados" : "Arquivados"}
        </button>

        <div className="ml-auto">
          <button
            type="button"
            onClick={onNovo}
            className="h-11 px-5 rounded-xl inline-flex items-center gap-2 bg-brasa text-brasa-foreground text-sm font-semibold shadow-warm-sm hover:opacity-95 active:scale-[0.97] transition-all"
          >
            <Plus size={16} strokeWidth={2.5} /> Novo item
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIAS.map((c) => {
          const ativo = categoria === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => setCategoria(c)}
              className={[
                "h-8 px-3 rounded-full text-xs font-medium transition-colors",
                ativo
                  ? "bg-foreground text-background"
                  : "bg-surface border border-border text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              {c === "todas" ? "Todas" : CATEGORIA_LABEL[c]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
