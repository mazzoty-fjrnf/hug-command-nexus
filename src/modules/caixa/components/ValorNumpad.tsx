import { useState } from "react";
import { Delete } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatBRL } from "@/shared/format/currency";

type Props = {
  /** Cor de ação: success | destructive | warning. Define cor do botão OK. */
  variant: "success" | "destructive" | "warning";
  /** Label do botão de confirmação. */
  okLabel: string;
  /** Confirmação. Recebe valor em reais (number) e motivo limpo. */
  onConfirm: (valor: number, motivo: string) => void | Promise<void>;
  /** Tamanho do numpad. PDV: md (h-12). Admin: lg (h-14). */
  size?: "md" | "lg";
  /** Slot acima do motivo (chips de categoria, p.ex.). */
  topSlot?: React.ReactNode;
  /** Quando true, exige motivo não-vazio. */
  motivoObrigatorio?: boolean;
  /** Quando true, exige também que `extraValid` seja true. */
  extraValid?: boolean;
  placeholderMotivo?: string;
};

const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

/**
 * Numpad touch acumulativo em centavos:
 *  1 -> R$ 0,01 | 1,2 -> R$ 0,12 | 1,2,3 -> R$ 1,23
 * Backspace remove o último dígito.
 */
export function ValorNumpad({
  variant,
  okLabel,
  onConfirm,
  size = "md",
  topSlot,
  motivoObrigatorio = false,
  extraValid = true,
  placeholderMotivo = "Motivo (opcional)",
}: Props) {
  const [centavos, setCentavos] = useState(0);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  const valor = centavos / 100;
  const motivoOk = !motivoObrigatorio || motivo.trim().length > 0;
  const habilitado = valor > 0 && motivoOk && extraValid && !enviando;

  function digitar(d: string) {
    setCentavos((c) => {
      const next = c * 10 + Number(d);
      // Limite seguro: R$ 999.999,99
      return next > 99_999_999 ? c : next;
    });
  }

  function apagar() {
    setCentavos((c) => Math.floor(c / 10));
  }

  async function confirmar() {
    if (!habilitado) return;
    setEnviando(true);
    try {
      await onConfirm(valor, motivo.trim());
    } finally {
      setEnviando(false);
    }
  }

  const btnBase =
    "rounded-xl bg-muted text-foreground font-display text-xl font-semibold transition-colors motion-safe:active:scale-[0.97] motion-safe:transition-transform duration-[80ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const btnH = size === "lg" ? "h-14" : "h-12";

  const okColor =
    variant === "success"
      ? "bg-success text-white"
      : variant === "destructive"
        ? "bg-destructive text-destructive-foreground"
        : "bg-warning text-[#0B0B0F]";

  return (
    <div className="flex flex-col gap-4">
      {/* Display */}
      <div className="rounded-2xl bg-canvas px-5 py-6 text-right">
        <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-sans">
          Valor
        </div>
        <div
          className={cn(
            "font-mono tabular-nums leading-none mt-1 text-foreground",
            centavos === 0 ? "text-muted-foreground" : "",
            size === "lg" ? "text-5xl" : "text-4xl",
          )}
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {formatBRL(valor)}
        </div>
      </div>

      {topSlot}

      <div>
        <label className="text-xs font-medium text-muted-foreground font-sans">
          {motivoObrigatorio ? "Motivo" : "Motivo (opcional)"}
        </label>
        <textarea
          value={motivo}
          onChange={(e) => setMotivo(e.target.value.slice(0, 200))}
          rows={2}
          placeholder={placeholderMotivo}
          className="mt-1 w-full resize-none rounded-xl bg-canvas border border-border px-3 py-2 text-sm font-sans focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {/* Numpad 3x4 */}
      <div className="grid grid-cols-3 gap-2">
        {TECLAS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => digitar(t)}
            className={cn(btnBase, btnH, "font-mono")}
          >
            {t}
          </button>
        ))}
        <button
          type="button"
          onClick={apagar}
          aria-label="Apagar último dígito"
          className={cn(btnBase, btnH, "flex items-center justify-center")}
        >
          <Delete size={20} strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={() => digitar("0")}
          className={cn(btnBase, btnH, "font-mono")}
        >
          0
        </button>
        <button
          type="button"
          onClick={confirmar}
          disabled={!habilitado}
          className={cn(
            "rounded-xl font-display text-base font-bold transition-colors motion-safe:active:scale-[0.97] motion-safe:transition-transform duration-[80ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40 disabled:cursor-not-allowed",
            btnH,
            okColor,
          )}
        >
          {enviando ? "..." : okLabel}
        </button>
      </div>
    </div>
  );
}
