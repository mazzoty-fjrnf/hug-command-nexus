import { cn } from "@/lib/utils";
import { CATEGORIAS_DESPESA, type CategoriaDespesa } from "../domain";

type Props = {
  selecionada: CategoriaDespesa | null;
  onChange: (c: CategoriaDespesa) => void;
};

export function CategoriaChips({ selecionada, onChange }: Props) {
  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground font-sans">
        Categoria
      </label>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {CATEGORIAS_DESPESA.map((c) => {
          const ativa = selecionada === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => onChange(c)}
              className={cn(
                "h-9 px-3 rounded-full text-xs font-medium font-sans transition-colors motion-safe:active:scale-[0.97] motion-safe:transition-transform duration-[80ms]",
                ativa
                  ? "bg-warning text-[#0B0B0F]"
                  : "bg-muted text-foreground hover:bg-border",
              )}
            >
              {c}
            </button>
          );
        })}
      </div>
    </div>
  );
}
