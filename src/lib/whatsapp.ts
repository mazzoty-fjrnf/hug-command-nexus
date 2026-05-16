/** Sanitiza para apenas dígitos e prefixa 55 (Brasil) se faltar. */
export function sanitizarNumeroWhatsApp(input: string | null | undefined): string {
  if (!input) return "";
  const digitos = String(input).replace(/\D+/g, "");
  if (!digitos) return "";
  if (digitos.startsWith("55")) return digitos;
  // Se vier com 10–11 dígitos (DDD + número), prefixa 55.
  if (digitos.length === 10 || digitos.length === 11) return `55${digitos}`;
  return digitos;
}

export function montarLinkWhats(numero: string, mensagem: string): string {
  const num = sanitizarNumeroWhatsApp(numero);
  const txt = encodeURIComponent(mensagem);
  return `https://wa.me/${num}?text=${txt}`;
}

export function mensagemDuvida(): string {
  return "Olá! Tenho uma dúvida sobre o cardápio.";
}

export function mensagemPedido(args: {
  numero: number | string;
  total: number;
  modo: "delivery" | "retirada" | string;
}): string {
  const totalBRL = `R$ ${Number(args.total).toFixed(2).replace(".", ",")}`;
  const modoLabel = args.modo === "delivery" ? "Delivery" : "Retirada no balcão";
  return [
    "Olá! Fiz um pedido pelo cardápio.",
    `Pedido #${args.numero} — ${totalBRL}`,
    modoLabel,
  ].join("\n");
}

/** Máscara visual (00) 00000-0000 para input. */
export function mascararWhatsApp(valor: string): string {
  const d = valor.replace(/\D+/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
