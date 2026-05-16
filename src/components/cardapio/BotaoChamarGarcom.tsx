import { Bell, Check, Clock, Loader2 } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { useChamarGarcom } from "@/modules/mesas/hooks/useChamarGarcom";
import { marcarInteracao } from "@/modules/mesas/services/notificacao-sonora";

type Props = {
  tenantId: string;
  mesaNumero: string;
  mesaId?: string | null;
};

export function BotaoChamarGarcom({ tenantId, mesaNumero, mesaId }: Props) {
  const { chamar, loading, chamado, cooldown, erro } = useChamarGarcom(
    tenantId,
    mesaNumero,
    mesaId ?? null,
  );

  useEffect(() => {
    if (erro === "cooldown") {
      toast("Já existe uma chamada em andamento para esta mesa.", {
        description: "Aguarde alguns segundos antes de chamar novamente.",
      });
    } else if (erro && erro !== "cooldown") {
      toast.error("Não foi possível chamar o garçom. Tente novamente.");
    }
  }, [erro]);

  const disabled = loading || cooldown > 0;
  const labelEstado = chamado
    ? "Garçom chamado!"
    : cooldown > 0
      ? `Aguarde ${cooldown}s`
      : loading
        ? "Chamando..."
        : "Chamar garçom";

  return (
    <div
      className="fixed bottom-4 left-0 right-0 z-40 px-4 pointer-events-none"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <button
        type="button"
        onClick={() => {
          marcarInteracao();
          void chamar();
        }}
        disabled={disabled}
        aria-label="Chamar garçom"
        className={[
          "pointer-events-auto w-full max-w-md mx-auto h-14 rounded-xl",
          "inline-flex items-center justify-center gap-2",
          "font-sans font-semibold text-base",
          "active:scale-[0.97] transition-transform duration-[80ms]",
          "disabled:opacity-90 disabled:cursor-not-allowed",
          chamado
            ? "bg-success text-white"
            : cooldown > 0
              ? "bg-tinta-700 text-white"
              : "bg-inverse text-inverse-foreground hover:bg-inverse/90",
        ].join(" ")}
        style={{ boxShadow: "0 8px 24px rgba(11,11,15,0.18)" }}
      >
        {loading ? (
          <Loader2 size={20} className="animate-spin" strokeWidth={2} />
        ) : chamado ? (
          <Check size={20} strokeWidth={2.5} />
        ) : cooldown > 0 ? (
          <Clock size={20} strokeWidth={2} />
        ) : (
          <Bell size={20} strokeWidth={2} />
        )}
        <span>{labelEstado}</span>
      </button>
    </div>
  );
}
