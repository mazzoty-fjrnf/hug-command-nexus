import { MessageCircle } from "lucide-react";
import { montarLinkWhats, sanitizarNumeroWhatsApp } from "@/lib/whatsapp";

type Props = {
  numero: string | null | undefined;
  mensagem: string;
  variante?: "fixo" | "inline";
  label?: string;
};

export function BotaoWhatsApp({
  numero,
  mensagem,
  variante = "inline",
  label,
}: Props) {
  const sanitizado = sanitizarNumeroWhatsApp(numero ?? "");
  if (!sanitizado) return null;
  const href = montarLinkWhats(sanitizado, mensagem);

  if (variante === "fixo") {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        aria-label={label ?? "Falar com a gente no WhatsApp"}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-surface text-foreground border border-border font-sans text-sm font-semibold hover:border-brasa/40 active:scale-[0.97] transition-all"
        style={{ boxShadow: "0 6px 16px rgba(11,11,15,0.10)" }}
      >
        <MessageCircle size={18} className="text-brasa" strokeWidth={2} />
        {label ?? "Falar com a gente"}
      </a>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-xl bg-surface text-foreground border border-border font-sans text-sm font-semibold hover:border-brasa/40 active:scale-[0.97] transition-all"
    >
      <MessageCircle size={18} className="text-brasa" strokeWidth={2} />
      {label ?? "Falar com o restaurante"}
    </a>
  );
}
