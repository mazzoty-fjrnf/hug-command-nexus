import { useEffect, useMemo, useState } from "react";
import { X, ChevronRight, ArrowLeft, Trash2, MapPin, CreditCard, Truck, Copy, Check, Loader2, ShoppingBag, Info } from "lucide-react";
import { toast } from "sonner";
import type { CartItem } from "@/lib/cart";
import { cartTotal } from "@/lib/cart";
import { formatBRL } from "@/lib/format";
import { buscarCep, formatCep, formatTelefone, validarTelefoneBR } from "@/lib/viacep";
import { formatCpf, formatCpfWithCaret, validarCpf, cpfDigits } from "@/lib/cpf";
import {
  loadCliente,
  loadClientePorTelefone,
  saveCliente,
  formatEnderecoCompleto,
  type ClienteDelivery,
} from "@/lib/cliente-storage";

export type FormaPagamento = "pix" | "cartao" | "dinheiro";

const VAZIO: ClienteDelivery = {
  nome: "",
  telefone: "",
  cep: "",
  rua: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  referencia: "",
};

export function CheckoutRouter({
  cart,
  tenantId,
  tenantNome,
  taxaEntrega,
  chavePix,
  descontoPixPercent = 0,
  pedidoMinimo = 0,
  modo = "delivery",
  tenantEndereco = null,
  onClose,
  onRemove,
  onConfirm,
}: {
  cart: CartItem[];
  tenantId: string;
  tenantNome: string;
  taxaEntrega: number;
  chavePix: string | null;
  descontoPixPercent?: number;
  pedidoMinimo?: number;
  modo?: "delivery" | "retirada";
  tenantEndereco?: string | null;
  onClose: () => void;
  onRemove: (idx: number) => void;
  onConfirm: (payload: {
    cliente: ClienteDelivery;
    enderecoFmt: string;
    forma: FormaPagamento;
    troco: number | null;
    cpf: string | null;
  }) => Promise<void>;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [cliente, setCliente] = useState<ClienteDelivery>(VAZIO);
  const [forma, setForma] = useState<FormaPagamento | null>(null);
  const [troco, setTroco] = useState("");
  const [busyCep, setBusyCep] = useState(false);
  const [busySend, setBusySend] = useState(false);
  const [pixCopied, setPixCopied] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [prefillMsg, setPrefillMsg] = useState<string | null>(null);
  const [cpfNota, setCpfNota] = useState(false);
  const [cpf, setCpf] = useState("");

  const isRetirada = modo === "retirada";

  useEffect(() => {
    const saved = loadCliente(tenantId);
    if (saved) setCliente(saved);
  }, [tenantId]);

  const subtotal = useMemo(() => cartTotal(cart), [cart]);
  const taxa = isRetirada ? 0 : taxaEntrega;
  const descontoPix = forma === "pix" && descontoPixPercent > 0
    ? +(subtotal * (descontoPixPercent / 100)).toFixed(2)
    : 0;
  const total = Math.max(0, subtotal + taxa - descontoPix);
  const abaixoMinimo = !isRetirada && pedidoMinimo > 0 && subtotal < pedidoMinimo;
  const telValidacao = useMemo(() => validarTelefoneBR(cliente.telefone), [cliente.telefone]);
  const telefoneTocado = cliente.telefone.replace(/\D/g, "").length > 0;
  const entregaValida = useMemo(
    () =>
      cliente.nome.trim().length >= 3 &&
      telValidacao.ok &&
      (isRetirada ||
        (cliente.cep.replace(/\D/g, "").length === 8 &&
          cliente.rua.trim().length > 0 &&
          cliente.numero.trim().length > 0 &&
          cliente.bairro.trim().length > 0)),
    [cliente, telValidacao.ok, isRetirada],
  );

  function set<K extends keyof ClienteDelivery>(k: K, v: ClienteDelivery[K]) {
    setCliente((c) => ({ ...c, [k]: v }));
  }

  async function onCepBlur() {
    const clean = cliente.cep.replace(/\D/g, "");
    if (clean.length !== 8) return;
    setBusyCep(true);
    const r = await buscarCep(clean);
    setBusyCep(false);
    if (r) {
      setCliente((c) => ({
        ...c,
        rua: c.rua || r.logradouro,
        bairro: c.bairro || r.bairro,
        cidade: c.cidade || `${r.localidade}/${r.uf}`,
      }));
    }
  }

  function onTelefoneBlur() {
    const found = loadClientePorTelefone(tenantId, cliente.telefone);
    if (!found) return;
    setCliente((c) => ({
      nome: c.nome || found.nome,
      telefone: c.telefone,
      cep: c.cep || found.cep,
      rua: c.rua || found.rua,
      numero: c.numero || found.numero,
      complemento: c.complemento || found.complemento,
      bairro: c.bairro || found.bairro,
      cidade: c.cidade || found.cidade,
      referencia: c.referencia || found.referencia,
    }));
    setPrefillMsg(`Olá de novo, ${found.nome.split(" ")[0]}! Endereço pré-preenchido.`);
    setTimeout(() => setPrefillMsg(null), 4000);
  }

  function validarEntrega(): string | null {
    if (cliente.nome.trim().length < 3) return "Informe seu nome completo.";
    if (!telValidacao.ok) return telValidacao.erro ?? "WhatsApp inválido.";
    if (isRetirada) return null;
    if (cliente.cep.replace(/\D/g, "").length !== 8) return "CEP inválido.";
    if (!cliente.rua.trim()) return "Informe a rua.";
    if (!cliente.numero.trim()) return "Informe o número.";
    if (!cliente.bairro.trim()) return "Informe o bairro.";
    return null;
  }

  function avancarParaPagamento() {
    const err = validarEntrega();
    if (err) {
      setErro(err);
      return;
    }
    setErro(null);
    saveCliente(tenantId, cliente);
    setStep(3);
  }

  async function confirmar() {
    if (!forma) {
      setErro("Selecione a forma de pagamento.");
      return;
    }
    if (cpfNota) {
      if (!validarCpf(cpf)) {
        setErro("CPF inválido. Confira os 11 dígitos.");
        return;
      }
    }
    let trocoNum: number | null = null;
    if (forma === "dinheiro" && troco.trim()) {
      const n = Number(troco.replace(/\./g, "").replace(",", "."));
      if (!Number.isFinite(n) || n < total) {
        setErro(`Troco precisa ser maior ou igual a ${formatBRL(total)}.`);
        return;
      }
      trocoNum = n;
    }
    setErro(null);
    setBusySend(true);
    try {
      await onConfirm({
        cliente,
        enderecoFmt: isRetirada ? "Retirada no local" : formatEnderecoCompleto(cliente),
        forma,
        troco: trocoNum,
        cpf: cpfNota ? cpfDigits(cpf) : null,
      });
    } finally {
      setBusySend(false);
    }
  }

  return (
    <div onClick={onClose} className="absolute inset-0 z-30 bg-inverse/50 flex items-end back-in">
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-t-3xl w-full max-h-[92%] flex flex-col overflow-hidden shadow-warm-lg sheet-in"
      >
        {/* Header */}
        <div className="px-5 pt-5 pb-3 border-b border-black/5 flex items-center gap-3">
          {step > 1 && (
            <button
              onClick={() => {
                setErro(null);
                setStep((s) => (s === 3 ? 2 : 1) as 1 | 2 | 3);
              }}
              className="w-9 h-9 rounded-full bg-canvas flex items-center justify-center"
              aria-label="Voltar"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="flex-1">
            <h2 className="font-display font-extrabold text-[20px] tracking-tight leading-tight">
              {step === 1 && "Seu pedido"}
              {step === 2 && (isRetirada ? "Seus dados" : "Endereço de entrega")}
              {step === 3 && `Pagamento na ${isRetirada ? "retirada" : "entrega"}`}
            </h2>
            <div className="text-[11px] text-muted-foreground mt-0.5 inline-flex items-center gap-1.5">
              {[1, 2, 3].map((n) => (
                <span
                  key={n}
                  className={`h-1 rounded-full transition-all ${
                    step >= (n as 1 | 2 | 3) ? "bg-brasa w-6" : "bg-black/10 w-3"
                  }`}
                />
              ))}
              <span className="ml-1">Etapa {step} de 3</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-canvas flex items-center justify-center"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="flex-1 overflow-y-auto px-5 scrollbar-none">
          {step === 1 && (
            <>
              {cart.length === 0 ? (
                <div className="py-16 text-center text-muted-foreground">
                  <p>Carrinho vazio</p>
                </div>
              ) : (
                cart.map((entry, idx) => {
                  const adsTotal = (entry.adicionais ?? []).reduce((s, a) => s + a.preco, 0);
                  const linha = (entry.preco_unitario + adsTotal) * entry.quantidade;
                  return (
                    <div key={idx} className="flex gap-2.5 py-3 border-b border-dashed border-black/5">
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between gap-2.5">
                          <div className="font-display font-bold text-sm tracking-tight">
                            {entry.quantidade}× {entry.nome}
                          </div>
                          <div className="font-display font-bold text-sm tabular-nums whitespace-nowrap">
                            {formatBRL(linha)}
                          </div>
                        </div>
                        {entry.adicionais && entry.adicionais.length > 0 && (
                          <div className="text-[11.5px] text-muted-foreground mt-1 leading-snug">
                            {entry.adicionais.map((a) => a.nome).join(" · ")}
                          </div>
                        )}
                        {entry.observacao && (
                          <div className="text-[11.5px] text-foreground/70 mt-1 italic">"{entry.observacao}"</div>
                        )}
                        <button
                          onClick={() => onRemove(idx)}
                          className="mt-1.5 text-[11.5px] text-error font-semibold inline-flex items-center gap-1 active:scale-95"
                        >
                          <Trash2 className="w-2.5 h-2.5" /> Remover
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {step === 2 && (
            <div className="py-4 space-y-3">
              {isRetirada && tenantEndereco && (
                <div className="rounded-xl bg-canvas border border-black/5 p-3 flex gap-2.5">
                  <ShoppingBag className="w-4 h-4 text-brasa mt-0.5 shrink-0" />
                  <div className="text-[12.5px] leading-snug">
                    <div className="font-semibold">{tenantNome}</div>
                    <div className="text-muted-foreground">{tenantEndereco}</div>
                  </div>
                </div>
              )}
              <Field label="Nome completo">
                <input
                  value={cliente.nome}
                  onChange={(e) => set("nome", e.target.value)}
                  maxLength={80}
                  className={inputCls}
                  placeholder="Como vamos te chamar"
                />
              </Field>
              <Field label="WhatsApp">
                <input
                  value={cliente.telefone}
                  onChange={(e) => set("telefone", formatTelefone(e.target.value))}
                  onBlur={onTelefoneBlur}
                  inputMode="tel"
                  aria-invalid={telefoneTocado && !telValidacao.ok}
                  className={`${inputCls} ${
                    telefoneTocado && !telValidacao.ok
                      ? "border-error focus:border-error focus:ring-error/20"
                      : ""
                  }`}
                  placeholder="(11) 99999-9999"
                />
                {telefoneTocado && !telValidacao.ok && telValidacao.erro && (
                  <span className="block mt-1 text-[11.5px] text-error font-medium">
                    {telValidacao.erro}
                  </span>
                )}
                {telefoneTocado && telValidacao.ok && telValidacao.tipo === "fixo" && (
                  <span className="block mt-1 text-[11.5px] text-attention font-medium">
                    Atenção: WhatsApp normalmente funciona em celular (9 dígitos).
                  </span>
                )}
                <span className="block mt-1 text-[11px] text-muted-foreground inline-flex items-center gap-1">
                  <Info className="w-2.5 h-2.5" />
                  Avisaremos no Zap quando o pedido sair pra {isRetirada ? "retirada" : "entrega"}.
                </span>
              </Field>
              {!isRetirada && (
                <>
              <Field label="CEP">
                <div className="relative">
                  <input
                    value={cliente.cep}
                    onChange={(e) => set("cep", formatCep(e.target.value))}
                    onBlur={onCepBlur}
                    inputMode="numeric"
                    className={inputCls}
                    placeholder="00000-000"
                  />
                  {busyCep && (
                    <Loader2 className="w-4 h-4 animate-spin absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  )}
                </div>
              </Field>
              <div className="grid grid-cols-[1fr_90px] gap-2">
                <Field label="Rua">
                  <input
                    value={cliente.rua}
                    onChange={(e) => set("rua", e.target.value)}
                    className={inputCls}
                  />
                </Field>
                <Field label="Número">
                  <input
                    value={cliente.numero}
                    onChange={(e) => set("numero", e.target.value)}
                    className={inputCls}
                  />
                </Field>
              </div>
              <Field label="Complemento (opcional)">
                <input
                  value={cliente.complemento}
                  onChange={(e) => set("complemento", e.target.value)}
                  className={inputCls}
                  placeholder="Apto, bloco, casa..."
                />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Bairro">
                  <input
                    value={cliente.bairro}
                    onChange={(e) => set("bairro", e.target.value)}
                    className={inputCls}
                  />
                </Field>
                <Field label="Cidade">
                  <input
                    value={cliente.cidade}
                    onChange={(e) => set("cidade", e.target.value)}
                    className={inputCls}
                  />
                </Field>
              </div>
              <Field label="Ponto de referência (opcional)">
                <input
                  value={cliente.referencia}
                  onChange={(e) => set("referencia", e.target.value)}
                  className={inputCls}
                  placeholder="Portão azul, perto da padaria..."
                />
              </Field>
                </>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="py-4 space-y-2.5">
              <PagamentoOption
                value="pix"
                selected={forma === "pix"}
                onSelect={() => setForma("pix")}
                label="PIX"
                hint="Pague na entrega via QR Code ou chave"
              />
              {forma === "pix" && chavePix && (
                <div className="bg-canvas border border-black/5 rounded-xl p-3 text-[12.5px] flex items-center gap-2">
                  <span className="text-muted-foreground">Chave:</span>
                  <span className="font-mono flex-1 truncate">{chavePix}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(chavePix);
                      setPixCopied(true);
                      toast.success("Chave PIX copiada");
                      setTimeout(() => setPixCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-black/5 text-[11px] font-semibold active:scale-95"
                  >
                    {pixCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {pixCopied ? "Copiado" : "Copiar"}
                  </button>
                </div>
              )}
              <PagamentoOption
                value="cartao"
                selected={forma === "cartao"}
                onSelect={() => setForma("cartao")}
                label="Cartão"
                hint="Débito ou crédito na maquininha"
              />
              <PagamentoOption
                value="dinheiro"
                selected={forma === "dinheiro"}
                onSelect={() => setForma("dinheiro")}
                label="Dinheiro"
                hint="Pague em espécie ao receber"
              />
              {forma === "dinheiro" && (
                <Field label={`Precisa de troco para? (Total: ${formatBRL(total)})`}>
                  <input
                    value={troco}
                    onChange={(e) => setTroco(e.target.value)}
                    inputMode="decimal"
                    className={inputCls}
                    placeholder="Deixe em branco se não precisa"
                  />
                </Field>
              )}

              {/* CPF na nota */}
              <div className="mt-3 rounded-xl border border-black/5 bg-white p-3">
                <label className="flex items-center gap-2.5 cursor-pointer text-[13px]">
                  <input
                    type="checkbox"
                    checked={cpfNota}
                    onChange={(e) => {
                      setCpfNota(e.target.checked);
                      if (!e.target.checked) {
                        setCpf("");
                        if (erro?.startsWith("CPF")) setErro(null);
                      }
                    }}
                    className="w-4 h-4 accent-brasa"
                  />
                  CPF na nota fiscal
                </label>
                {cpfNota && (
                  (() => {
                    const digitos = cpfDigits(cpf);
                    const completo = digitos.length === 11;
                    const valido = completo && validarCpf(cpf);
                    const invalido = completo && !valido;
                    return (
                      <>
                        <input
                          value={cpf}
                          onChange={(e) => {
                            const input = e.target;
                            const caret = input.selectionStart ?? input.value.length;
                            const { value, caret: nextCaret } = formatCpfWithCaret(
                              input.value,
                              caret,
                            );
                            setCpf(value);
                            if (erro?.startsWith("CPF")) setErro(null);
                            // Reposiciona o cursor após o React aplicar o novo value,
                            // para que pontos/traços inseridos pela máscara não façam
                            // o caret pular para o fim do campo.
                            requestAnimationFrame(() => {
                              try {
                                input.setSelectionRange(nextCaret, nextCaret);
                              } catch {
                                /* alguns navegadores bloqueiam em inputs não-text */
                              }
                            });
                          }}
                          inputMode="numeric"
                          autoComplete="off"
                          maxLength={14}
                          placeholder="000.000.000-00"
                          aria-invalid={invalido}
                          className={`${inputCls} mt-2 ${invalido ? "ring-2 ring-error/60 border-error/40" : ""}`}
                        />
                        {invalido && (
                          <p className="mt-1.5 text-[11.5px] text-error">
                            CPF inválido. Verifique os números digitados.
                          </p>
                        )}
                        {!completo && digitos.length > 0 && (
                          <p className="mt-1.5 text-[11.5px] text-muted-foreground">
                            Digite os 11 números do CPF.
                          </p>
                        )}
                        {valido && (
                          <p className="mt-1.5 text-[11.5px] text-success flex items-center gap-1">
                            <Check className="w-3 h-3" /> CPF válido
                          </p>
                        )}
                      </>
                    );
                  })()
                )}
              </div>

              {/* Resumo */}
              <div className="mt-3 rounded-xl border border-black/5 bg-white p-3">
                <div className="text-[10.5px] font-bold tracking-wider uppercase text-muted-foreground mb-2">Resumo</div>
                {cart.map((e, i) => {
                  const adsTotal = (e.adicionais ?? []).reduce((s, a) => s + a.preco, 0);
                  const linha = (e.preco_unitario + adsTotal) * e.quantidade;
                  return (
                    <div key={i} className="flex justify-between py-0.5 text-[12.5px]">
                      <span className="text-muted-foreground truncate pr-2">{e.quantidade}× {e.nome}</span>
                      <span className="tabular-nums whitespace-nowrap">{formatBRL(linha)}</span>
                    </div>
                  );
                })}
              </div>

              {descontoPix > 0 && (
                <div className="text-[12px] text-success bg-success/10 rounded-lg px-3 py-2 mt-2">
                  Desconto Pix ({descontoPixPercent}%): −{formatBRL(descontoPix)}
                </div>
              )}
            </div>
          )}

          {prefillMsg && (
            <div className="text-[12px] text-success bg-success/10 rounded-lg px-3 py-2 my-2">{prefillMsg}</div>
          )}
          {erro && (
            <div className="text-[12px] text-error bg-error/10 rounded-lg px-3 py-2 my-2">{erro}</div>
          )}
        </div>

        {/* Footer com totais e CTA */}
        {cart.length > 0 && (
          <div className="px-5 py-4 border-t border-black/5 bg-canvas/60">
            <div className="flex justify-between py-0.5 text-[13px]">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="tabular-nums whitespace-nowrap">{formatBRL(subtotal)}</span>
            </div>
            <div className="flex justify-between py-0.5 text-[13px]">
              <span className="text-muted-foreground inline-flex items-center gap-1">
                {isRetirada ? <ShoppingBag className="w-3 h-3" /> : <Truck className="w-3 h-3" />}
                {isRetirada ? "Retirada" : "Taxa de entrega"}
              </span>
              <span className="tabular-nums whitespace-nowrap">
                {taxa > 0 ? formatBRL(taxa) : "Grátis"}
              </span>
            </div>
            {descontoPix > 0 && (
              <div className="flex justify-between py-0.5 text-[13px] text-success">
                <span>Desconto Pix ({descontoPixPercent}%)</span>
                <span className="tabular-nums whitespace-nowrap">−{formatBRL(descontoPix)}</span>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-2 mt-1.5 border-t border-dashed border-black/10">
              <span className="font-display font-bold text-[15px]">Total</span>
              <span className="font-display font-extrabold text-2xl tracking-tight tabular-nums whitespace-nowrap leading-tight">
                <span className="text-[13px] text-muted-foreground font-semibold mr-0.5">R$</span>
                {total.toFixed(2).replace(".", ",")}
              </span>
            </div>

            {abaixoMinimo && (
              <div className="mt-2 text-[12px] text-warning bg-warning/10 rounded-lg px-3 py-2 inline-flex items-center gap-1.5">
                <Info className="w-3 h-3" />
                Pedido mínimo {formatBRL(pedidoMinimo)} · faltam {formatBRL(pedidoMinimo - subtotal)}
              </div>
            )}

            {step === 1 && (
              <button
                onClick={() => setStep(2)}
                disabled={abaixoMinimo}
                className={`w-full flex items-center justify-center gap-2 px-4 py-4 mt-3 rounded-2xl font-bold text-[15px] transition-transform ${
                  abaixoMinimo
                    ? "bg-muted text-muted-foreground cursor-not-allowed"
                    : "bg-inverse text-canvas active:scale-[0.98]"
                }`}
              >
                {isRetirada ? <ShoppingBag className="w-4 h-4" /> : <MapPin className="w-4 h-4" />}
                {isRetirada ? "Continuar para retirada" : "Continuar para entrega"}
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
            {step === 2 && (
              <button
                onClick={avancarParaPagamento}
                disabled={!entregaValida}
                className={`w-full flex items-center justify-center gap-2 px-4 py-4 mt-3 rounded-2xl font-bold text-[15px] transition-transform ${
                  entregaValida
                    ? "bg-inverse text-canvas active:scale-[0.98]"
                    : "bg-muted text-muted-foreground cursor-not-allowed"
                }`}
              >
                <CreditCard className="w-4.5 h-4.5" /> Escolher pagamento
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
            {step === 3 && (
              <button
                onClick={confirmar}
                disabled={busySend || !forma}
                className={`w-full flex items-center justify-center gap-2 px-4 py-4 mt-3 rounded-2xl font-bold text-[15px] transition-transform ${
                  forma && !busySend
                    ? "bg-brasa text-white shadow-warm-md active:scale-[0.98]"
                    : "bg-muted text-muted-foreground cursor-not-allowed"
                }`}
              >
                {busySend ? <Loader2 className="w-4 h-4 animate-spin" /> : <Truck className="w-4.5 h-4.5" />}
                {busySend ? "Enviando..." : `Confirmar pedido · ${tenantNome}`}
              </button>
            )}
            <div className="text-center mt-2 text-[11px] text-muted-foreground">
              Pagamento na entrega · sem cadastro
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const inputCls =
  "w-full h-11 px-3 rounded-xl bg-white border border-black/10 focus:outline-none focus:border-brasa focus:ring-2 focus:ring-brasa/20 text-sm";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold block mb-1.5">
        {label}
      </span>
      {children}
    </label>
  );
}

function PagamentoOption({
  selected,
  onSelect,
  label,
  hint,
}: {
  value: FormaPagamento;
  selected: boolean;
  onSelect: () => void;
  label: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full flex items-center gap-3 px-4 py-3.5 border-[1.5px] rounded-xl text-left transition-colors ${
        selected ? "bg-brasa/5 border-brasa" : "bg-white border-black/5"
      }`}
    >
      <div
        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
          selected ? "bg-brasa border-brasa" : "bg-white border-black/15"
        }`}
      >
        {selected && <span className="w-2 h-2 rounded-full bg-white" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-display font-bold text-[14.5px] tracking-tight">{label}</div>
        <div className="text-[11.5px] text-muted-foreground leading-snug">{hint}</div>
      </div>
    </button>
  );
}
