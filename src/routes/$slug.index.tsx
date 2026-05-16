import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search, Plus, Minus, X, ChevronRight, Utensils, Trash2, ChefHat, Check, BellRing,
  ArrowRight, Flame, Bike, ShoppingBag, Star, Clock, Info,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/hooks/use-tenant";
import { formatBRL } from "@/lib/format";
import {
  loadCart, saveCart, subscribeCart, cartCount, cartTotal, type CartItem,
} from "@/lib/cart";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckoutDeliverySheet } from "@/components/cardapio/CheckoutDeliverySheet";
import { BotaoWhatsApp } from "@/components/cardapio/BotaoWhatsApp";
import { BotaoChamarGarcom } from "@/components/cardapio/BotaoChamarGarcom";
import { ComandaAoVivo } from "@/components/cardapio/ComandaAoVivo";
import { mensagemDuvida } from "@/lib/whatsapp";

export const Route = createFileRoute("/$slug/")({
  component: Cardapio,
  head: () => ({
    meta: [
      { title: "Cardápio — Comanda" },
      { name: "description", content: "Faça seu pedido pelo cardápio digital." },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" },
    ],
  }),
});

type Categoria = { id: string; nome: string; ordem: number };
type Produto = {
  id: string;
  nome: string;
  descricao: string | null;
  preco: number;
  imagem_url: string | null;
  categoria_id: string | null;
  destaque: boolean;
  vendidos_hoje: number;
};
type Adicional = { id: string; produto_id: string; nome: string; preco: number; obrigatorio: boolean };
type Configuracoes = {
  tempo_estimado_minutos: number;
  tempo_rush_adicional: number;
  modo_rush_ativo: boolean;
  delivery_ativo: boolean;
  balcao_ativo: boolean;
  mesa_ativo: boolean;
  taxa_entrega: number;
  pix_recebedor: string | null;
  pedido_minimo_delivery: number;
  desconto_pix_percent: number;
};

function getMesaFromURL(): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("mesa");
}

function getModoFromURL(): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("modo");
}

async function enviarPedido(args: {
  tenantId: string;
  cart: CartItem[];
  modo: "mesa" | "balcao" | "delivery";
  mesa: string | null;
  taxaExtra: number;
  cliente: { nome: string; telefone: string; endereco: string; forma_pagamento: string } | null;
  onSuccess: (pedidoId: string) => void;
}) {
  const { tenantId, cart, modo, mesa, taxaExtra, cliente, onSuccess } = args;
  if (cart.length === 0) {
    toast.error("Adicione itens ao carrinho");
    return;
  }
  try {
    const { data: ultimo } = await supabase
      .from("pedidos").select("numero")
      .eq("tenant_id", tenantId).order("numero", { ascending: false }).limit(1);
    const numero = ((ultimo?.[0]?.numero as number | undefined) ?? 0) + 1;
    const subtotal = cartTotal(cart);
    const totalFinal = subtotal + taxaExtra;

    const itens = cart.map((it) => {
      const adsValidos = (it.adicionais ?? []).filter((a) => Number.isFinite(a.preco) && a.preco >= 0);
      const adsTotal = adsValidos.reduce((s, a) => s + a.preco, 0);
      const linha = (it.preco_unitario + adsTotal) * it.quantidade;
      const obsParts = [
        adsValidos.length > 0 ? `Adicionais: ${adsValidos.map((a) => a.nome).join(", ")}` : "",
        it.observacao,
      ].filter(Boolean);
      return {
        produto_id: it.produto_id,
        nome: it.nome,
        preco_unitario: it.preco_unitario + adsTotal,
        quantidade: it.quantidade,
        subtotal: linha,
        observacao: obsParts.join(" · ") || null,
      };
    });
    if (itens.some((i) => !Number.isFinite(i.preco_unitario) || !Number.isFinite(i.subtotal))) {
      toast.error("Há itens com preço inválido. Remova-os e tente novamente.");
      return;
    }

    const { data: novoId, error } = await supabase.rpc(
      "criar_pedido_publico" as never,
      {
        _pedido: {
          tenant_id: tenantId,
          numero,
          modo,
          status: "novo",
          origem: "cardapio",
          mesa_numero: mesa ?? null,
          total: totalFinal,
          desconto: 0,
          cliente_nome: cliente?.nome ?? null,
          cliente_telefone: cliente?.telefone ?? null,
          cliente_endereco: cliente?.endereco ?? null,
          forma_pagamento: cliente?.forma_pagamento ?? null,
        },
        _itens: itens,
      } as never,
    );
    if (error) throw error;
    onSuccess(novoId as unknown as string);
  } catch (e) {
    console.error(e);
    toast.error("Erro ao enviar pedido");
  }
}

function Cardapio() {
  const { tenant, loading: tenantLoading } = useTenant();
  const tenantId = tenant?.id;
  const navigate = useNavigate();

  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [adicionais, setAdicionais] = useState<Adicional[]>([]);
  const [config, setConfig] = useState<Configuracoes | null>(null);
  const [loading, setLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [sentOpen, setSentOpen] = useState(false);
  const [busca, setBusca] = useState("");
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [pulseCart, setPulseCart] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const mesa = useMemo(() => getMesaFromURL(), []);
  const isDeliveryFlow = useMemo(() => getModoFromURL() === "delivery" && !getMesaFromURL(), []);
  const [modo, setModo] = useState<"delivery" | "retirada">("delivery");
  const isDelivery = isDeliveryFlow && modo === "delivery";

  // carrinho
  useEffect(() => {
    if (!tenantId) return;
    setCart(loadCart(tenantId));
    return subscribeCart(() => setCart(loadCart(tenantId)));
  }, [tenantId]);

  // dados
  useEffect(() => {
    if (!tenantId) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      const [catRes, prodRes, addRes, cfgRes] = await Promise.all([
        supabase.from("categorias").select("id,nome,ordem").eq("tenant_id", tenantId).eq("ativo", true).order("ordem"),
        supabase.from("produtos").select("id,nome,descricao,preco,imagem_url,categoria_id,destaque,vendidos_hoje").eq("tenant_id", tenantId).eq("ativo", true).order("nome"),
        supabase.from("adicionais").select("id,produto_id,nome,preco,obrigatorio").eq("tenant_id", tenantId),
        supabase.rpc("get_configuracoes_publicas", { _tenant: tenantId }),
      ]);
      if (cancelled) return;
      setCategorias((catRes.data as Categoria[]) ?? []);
      setProdutos((prodRes.data as Produto[]) ?? []);
      setAdicionais((addRes.data as Adicional[]) ?? []);
      const cfgRow = Array.isArray(cfgRes.data) ? cfgRes.data[0] : cfgRes.data;
      setConfig(cfgRow ? ({ ...(cfgRow as object), pix_recebedor: null } as unknown as Configuracoes) : null);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [tenantId]);

  // scroll spy
  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;
    const onScroll = () => {
      for (const cat of categorias) {
        const el = sectionRefs.current[cat.id];
        if (!el) continue;
        const top = el.getBoundingClientRect().top;
        if (top <= 130 && top + el.offsetHeight > 130) {
          setActiveCat(cat.id);
          break;
        }
      }
    };
    root.addEventListener("scroll", onScroll, { passive: true });
    return () => root.removeEventListener("scroll", onScroll);
  }, [categorias]);

  function jumpTo(catId: string) {
    setActiveCat(catId);
    const el = sectionRefs.current[catId];
    const root = scrollRef.current;
    if (el && root) {
      root.scrollTo({ top: el.offsetTop - 110, behavior: "smooth" });
    }
  }

  function addToCart(item: CartItem) {
    if (!tenantId) return;
    const next = [...cart, item];
    saveCart(tenantId, next);
    setPulseCart(true);
    setTimeout(() => setPulseCart(false), 600);
    toast.success("Item adicionado", { duration: 1400 });
  }

  function removeFromCart(idx: number) {
    if (!tenantId) return;
    const next = cart.filter((_, i) => i !== idx);
    saveCart(tenantId, next);
  }

  const tempoEstimado = useMemo(() => {
    if (!config) return 25;
    return config.tempo_estimado_minutos + (config.modo_rush_ativo ? config.tempo_rush_adicional : 0);
  }, [config]);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return produtos;
    return produtos.filter((p) =>
      p.nome.toLowerCase().includes(q) || (p.descricao ?? "").toLowerCase().includes(q),
    );
  }, [produtos, busca]);

  // categorias com items
  const categoriasComItems = useMemo(() => {
    const result: { cat: Categoria | { id: string; nome: string; ordem: number }; items: Produto[] }[] = [];
    const semCat = filtrados.filter((p) => !p.categoria_id);
    for (const c of categorias) {
      const items = filtrados.filter((p) => p.categoria_id === c.id);
      if (items.length) result.push({ cat: c, items });
    }
    if (semCat.length) result.push({ cat: { id: "outros", nome: "Outros", ordem: 999 }, items: semCat });
    return result;
  }, [categorias, filtrados]);

  if (tenantLoading || loading) {
    return (
      <main className="min-h-screen bg-canvas p-4 space-y-4">
        <Skeleton className="h-44 w-full rounded-2xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
      </main>
    );
  }

  if (!tenant) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-canvas px-6 text-center">
        <div>
          <h1 className="font-display text-2xl">Restaurante não encontrado</h1>
          <p className="text-muted-foreground mt-2">Verifique o endereço e tente novamente.</p>
        </div>
      </main>
    );
  }

  if (isDelivery && config && !config.delivery_ativo) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-canvas px-6 text-center">
        <div className="max-w-sm">
          <h1 className="font-display font-extrabold text-2xl tracking-tight">Delivery indisponível</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            {tenant.nome} não está aceitando pedidos de entrega no momento.
          </p>
          <a href={`/${tenant.slug}`} className="inline-block mt-6 px-5 py-3 rounded-xl bg-brasa text-white font-semibold text-sm active:scale-95 transition-transform">
            Ver cardápio
          </a>
        </div>
      </main>
    );
  }

  const total = cartTotal(cart);
  const count = cartCount(cart);
  const openItem = openId ? produtos.find((p) => p.id === openId) ?? null : null;
  const pedidoMinimo = config?.pedido_minimo_delivery ?? 0;
  const abaixoMinimo = isDelivery && pedidoMinimo > 0 && total > 0 && total < pedidoMinimo;
  const taxaEntregaAtiva = isDelivery ? config?.taxa_entrega ?? 0 : 0;

  return (
    <main className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-md min-h-screen bg-canvas relative overflow-hidden">
        <div ref={scrollRef} className="h-screen overflow-y-auto scrollbar-none pb-32">
          {/* HERO */}
          <div className="relative h-52 overflow-hidden text-white" style={{ background: "linear-gradient(165deg, #FF5A1F 0%, #B5320A 60%, #4A1303 100%)" }}>
            <div className="absolute inset-0" style={{ background: "radial-gradient(circle at 75% 30%, rgba(199,242,59,0.25), transparent 55%)" }} />
            <div
              className="absolute right-[-30px] bottom-[-40px] font-display font-extrabold leading-none tracking-tighter opacity-[0.08] select-none"
              style={{ fontSize: 200 }}
            >
              BRASA
            </div>
            <div className="relative px-5 pt-5 flex justify-between items-start">
              <div className="flex items-center gap-2.5">
                {tenant.logo_url ? (
                  <img src={tenant.logo_url} alt={tenant.nome} className="w-9 h-9 rounded-lg object-cover bg-white/10" />
                ) : (
                  <div className="w-9 h-9 rounded-lg bg-white/15 backdrop-blur flex items-center justify-center font-display font-bold text-base">
                    {tenant.nome.charAt(0)}
                  </div>
                )}
              </div>
              <div className="inline-flex items-center gap-1.5 bg-white/20 backdrop-blur px-3 py-1.5 rounded-full text-[11px] font-semibold tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-limao" />
                {isDelivery ? "DELIVERY" : config?.modo_rush_ativo ? "ALTA DEMANDA" : "ABERTO"}
                {isDelivery && config && ` · ~${config.tempo_estimado_minutos + (config.modo_rush_ativo ? config.tempo_rush_adicional : 0)} MIN`}
                {!isDelivery && !config?.modo_rush_ativo && " · ATÉ 23H"}
              </div>
            </div>
            <div className="relative px-5 mt-6">
              <div className="text-[11px] font-bold tracking-wider uppercase opacity-80">
                {mesa ? "Você está em" : isDelivery ? "Delivery de" : "Bem-vindo a"}
              </div>
              <div className="font-display font-extrabold text-[34px] leading-none tracking-tight mt-1.5">
                {mesa ? `Mesa ${mesa}` : tenant.nome}
              </div>
              <div className="mt-1.5 text-[13px] opacity-85">
                {mesa ? `${tenant.nome}` : isDelivery ? `Peça e receba em casa${config && config.taxa_entrega > 0 ? ` · taxa ${formatBRL(config.taxa_entrega)}` : " · sem taxa"}` : "Faça seu pedido pelo cardápio"}
                {!isDelivery && tenant.endereco ? ` · ${tenant.endereco}` : ""}
              </div>
              {/* Status pills */}
              <div className="relative mt-3.5 flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-limao/20 text-limao text-[11px] font-semibold backdrop-blur">
                  <span className="w-1.5 h-1.5 rounded-full bg-limao" />
                  Aberto agora
                </span>
                {config && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 text-white text-[11px] font-semibold backdrop-blur">
                    <Clock className="w-3 h-3" strokeWidth={2} />
                    {config.tempo_estimado_minutos + (config.modo_rush_ativo ? config.tempo_rush_adicional : 0)} min
                  </span>
                )}
                {tenant.endereco && !mesa && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 text-white text-[11px] font-semibold backdrop-blur">
                    <Star className="w-3 h-3 fill-limao text-limao" strokeWidth={2} />
                    Avaliado
                  </span>
                )}
              </div>
            </div>
          </div>

          {config?.modo_rush_ativo && (
            <div className="mx-5 mt-3 flex items-center gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-[12.5px] text-foreground">
              <span className="inline-flex h-2 w-2 rounded-full bg-warning brasa-pulse" />
              <span>
                <span className="font-semibold">Alta demanda agora.</span> Pedidos podem demorar +{config.tempo_rush_adicional} min.
              </span>
            </div>
          )}

          {/* Toggle Delivery / Retirada (somente no fluxo de delivery) */}
          {isDeliveryFlow && (
            <div className="mx-5 mt-3 flex bg-muted rounded-2xl p-1 gap-0.5">
              {(["delivery", "retirada"] as const).map((m) => {
                const ativo = modo === m;
                const taxa = config?.taxa_entrega ?? 0;
                const label = m === "delivery"
                  ? `Delivery${taxa > 0 ? ` · ${formatBRL(taxa)}` : " · grátis"}`
                  : "Retirar · grátis";
                return (
                  <button
                    key={m}
                    onClick={() => setModo(m)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[12.5px] font-semibold transition-colors ${
                      ativo ? "bg-white text-foreground shadow-warm-sm" : "text-muted-foreground"
                    }`}
                  >
                    {m === "delivery" ? <Bike className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Pedido mínimo banner */}
          {abaixoMinimo && (
            <div className="mx-5 mt-3 flex items-center gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-[12.5px] text-foreground">
              <Info className="w-3.5 h-3.5 text-warning shrink-0" />
              <span>
                Faltam <strong className="tabular-nums">{formatBRL(pedidoMinimo - total)}</strong> pro pedido mínimo de delivery
              </span>
            </div>
          )}

          {/* SEARCH + TABS sticky */}
          <div className="sticky top-0 z-10 bg-canvas px-5 pt-3.5 pb-1 shadow-[0_6px_12px_-8px_rgba(11,11,15,0.06)]">
            <div className="flex items-center gap-2 px-3.5 py-2.5 bg-white border border-black/5 rounded-2xl">
              <Search className="w-4 h-4 text-muted-foreground" strokeWidth={2} />
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar no cardápio…"
                className="flex-1 bg-transparent outline-none text-sm placeholder:text-muted-foreground"
              />
              {busca && (
                <button onClick={() => setBusca("")} className="text-muted-foreground" aria-label="Limpar">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {categoriasComItems.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto scrollbar-none py-3 -mr-5 pr-5">
                {categoriasComItems.map(({ cat }) => {
                  const ativo = activeCat === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => jumpTo(cat.id)}
                      className={`flex-shrink-0 px-3.5 py-2 rounded-full border-[1.5px] font-semibold text-[13px] whitespace-nowrap transition-colors ${
                        ativo
                          ? "bg-inverse text-canvas border-inverse"
                          : "bg-white text-foreground border-black/5"
                      }`}
                    >
                      {cat.nome}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* SEÇÕES */}
          <div className="px-5 pt-2 pb-32">
            {tenantId && mesa && (
              <div className="mt-5">
                <ComandaAoVivo tenantId={tenantId} mesaNumero={mesa} />
              </div>
            )}
            {categoriasComItems.map(({ cat, items }) => (
              <section
                key={cat.id}
                ref={(el) => { sectionRefs.current[cat.id] = el; }}
                style={{ scrollMarginTop: 130 }}
                className="mt-5"
              >
                <div className="flex items-baseline gap-2.5 mb-3">
                  <h2 className="font-display font-extrabold text-[22px] tracking-tight leading-tight whitespace-nowrap">
                    {cat.nome}
                  </h2>
                  <div className="flex-1 h-[1.5px] bg-black/5 rounded" />
                  <span className="font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                    {items.length} {items.length === 1 ? "item" : "itens"}
                  </span>
                </div>

                <div className="flex flex-col gap-2.5">
                  {items.map((p, idx) => (
                    <ProductRow
                      key={p.id}
                      produto={p}
                      idx={idx}
                      onClick={() => setOpenId(p.id)}
                    />
                  ))}
                </div>
              </section>
            ))}

            {categoriasComItems.length === 0 && (
              <div className="text-center py-16 text-muted-foreground">
                <p>{busca ? "Nenhum item encontrado" : "Cardápio em montagem"}</p>
              </div>
            )}

            <div className="mt-8 p-4 bg-black/[0.04] rounded-2xl text-[11.5px] text-muted-foreground text-center leading-relaxed">
              {mesa ? (
                <>
                  Cardápio vinculado à <strong className="text-foreground">Mesa {mesa}</strong> · seu pedido vai direto para a cozinha.
                  <br />
                  Tem alergias? Avise um(a) atendente antes de pedir.
                </>
              ) : (
                <>Pedidos enviados direto para o restaurante. Tem alergias? Avise um(a) atendente.</>
              )}
            </div>
          </div>
        </div>

        {/* CART BAR */}
        {count > 0 && !cartOpen && !openId && !sentOpen && (
          <button
            onClick={() => setCartOpen(true)}
            className={`absolute left-3.5 right-3.5 bottom-3.5 flex items-center gap-2.5 px-4 py-3.5 bg-inverse text-canvas rounded-2xl shadow-[0_12px_32px_-8px_rgba(11,11,15,0.45)] active:scale-[0.98] transition-transform ${pulseCart ? "animate-cart-pulse" : ""}`}
          >
            <div className="w-8 h-8 rounded-full bg-brasa flex items-center justify-center font-display font-bold text-sm">
              {count}
            </div>
            <div className="flex-1 text-left">
              <div className="font-display font-bold text-[15px] tracking-tight">Ver pedido</div>
              <div className="text-[11px] opacity-70">
                {cart.length} {cart.length === 1 ? "item" : "itens"} na comanda
              </div>
            </div>
            <div className="font-display font-extrabold text-lg tabular-nums whitespace-nowrap">
              {formatBRL(total)}
            </div>
            <ChevronRight className="w-4.5 h-4.5" />
          </button>
        )}

        {/* SHEETS */}
        {openItem && (
          <ItemSheet
            item={openItem}
            adicionais={adicionais.filter((a) => a.produto_id === openItem.id)}
            onClose={() => setOpenId(null)}
            onAdd={(it) => { addToCart(it); setOpenId(null); }}
          />
        )}

        {cartOpen && !isDelivery && (
          <CartSheet
            cart={cart}
            mesa={mesa}
            tenantNome={tenant.nome}
            onClose={() => setCartOpen(false)}
            onRemove={removeFromCart}
            onSend={async () => {
              await enviarPedido({
                tenantId: tenantId!,
                cart,
                modo: mesa ? "mesa" : "balcao",
                mesa,
                taxaExtra: mesa ? cartTotal(cart) * 0.10 : 0,
                cliente: null,
                onSuccess: (id) => {
                  saveCart(tenantId!, []);
                  setCartOpen(false);
                  setSentOpen(true);
                  try { localStorage.setItem("ultimo_pedido_id", id); } catch {}
                  setTimeout(() => {
                    navigate({ to: "/acompanhar/$pedidoId", params: { pedidoId: id } });
                  }, 2500);
                },
              });
            }}
          />
        )}

        {cartOpen && isDeliveryFlow && tenantId && (
          <CheckoutDeliverySheet
            cart={cart}
            tenantId={tenantId}
            tenantNome={tenant.nome}
            taxaEntrega={taxaEntregaAtiva}
            chavePix={config?.pix_recebedor ?? null}
            descontoPixPercent={config?.desconto_pix_percent ?? 0}
            pedidoMinimo={pedidoMinimo}
            modo={modo}
            tenantEndereco={tenant.endereco ?? null}
            onClose={() => setCartOpen(false)}
            onRemove={removeFromCart}
            onConfirm={async ({ cliente, enderecoFmt, forma, troco, cpf }) => {
              await enviarPedido({
                tenantId,
                cart,
                modo: modo === "retirada" ? "balcao" : "delivery",
                mesa: null,
                taxaExtra: taxaEntregaAtiva,
                cliente: {
                  nome: cliente.nome,
                  telefone: cliente.telefone,
                  endereco: modo === "retirada" ? "Retirada no local" : enderecoFmt,
                  forma_pagamento:
                    forma === "pix"
                      ? `PIX${cpf ? ` · CPF ${cpf}` : ""}`
                      : forma === "cartao"
                        ? `Cartão (na ${modo === "retirada" ? "retirada" : "entrega"})${cpf ? ` · CPF ${cpf}` : ""}`
                        : `Dinheiro${troco ? ` · troco para ${formatBRL(troco)}` : ""}${cpf ? ` · CPF ${cpf}` : ""}`,
                },
                onSuccess: (id) => {
                  saveCart(tenantId, []);
                  setCartOpen(false);
                  setSentOpen(true);
                  try { localStorage.setItem("ultimo_pedido_id", id); } catch {}
                  setTimeout(() => {
                    navigate({ to: "/acompanhar/$pedidoId", params: { pedidoId: id } });
                  }, 2500);
                },
              });
            }}
          />
        )}

        {sentOpen && <SentSheet tempoEstimado={tempoEstimado} onClose={() => setSentOpen(false)} />}
      </div>

      <style>{`
        .scrollbar-none::-webkit-scrollbar { display: none; }
        .scrollbar-none { scrollbar-width: none; }
        @keyframes cart-pulse {
          0%, 100% { transform: scale(1); }
          30% { transform: scale(1.06); }
          60% { transform: scale(0.97); }
        }
        .animate-cart-pulse { animation: cart-pulse 0.6s ease-out; }
        @keyframes sheet-in {
          from { transform: translateY(100%); }
          to   { transform: translateY(0); }
        }
        .sheet-in { animation: sheet-in 220ms cubic-bezier(0.2, 0.8, 0.2, 1); }
        @keyframes back-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        .back-in { animation: back-in 180ms ease; }
        @media (prefers-reduced-motion: reduce) {
          .animate-cart-pulse, .sheet-in, .back-in { animation: none !important; }
        }
      `}</style>
      {tenantId && mesa ? (
        <BotaoChamarGarcom tenantId={tenantId} mesaNumero={mesa} />
      ) : tenant?.whatsapp ? (
        <BotaoWhatsApp
          numero={tenant.whatsapp}
          mensagem={mensagemDuvida()}
          variante="fixo"
          label="Falar com a gente"
        />
      ) : null}
    </main>
  );
}

function ProductRow({ produto, idx, onClick }: { produto: Produto; idx: number; onClick: () => void }) {
  const isHot = produto.vendidos_hoje >= 5 || produto.destaque;
  return (
    <button
      onClick={onClick}
      className="flex gap-3 p-3 bg-white border border-black/5 rounded-2xl text-left shadow-warm-sm active:scale-[0.99] transition-transform"
      style={{ animation: `card-in 320ms ease-out backwards`, animationDelay: `${Math.min(idx * 40, 320)}ms` }}
    >
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex items-center gap-1.5 flex-wrap mb-1">
          {isHot && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-brasa text-white rounded text-[10px] font-bold tracking-wider uppercase">
              <Flame className="w-2.5 h-2.5" /> Popular
            </span>
          )}
          {produto.destaque && !isHot && (
            <span className="px-1.5 py-0.5 bg-limao text-inverse rounded text-[10px] font-semibold uppercase tracking-wider">Destaque</span>
          )}
        </div>
        <div className="font-display font-bold text-[16px] tracking-tight leading-tight">{produto.nome}</div>
        {produto.descricao && (
          <div className="text-[12.5px] text-muted-foreground leading-snug mt-1 line-clamp-2">{produto.descricao}</div>
        )}
        <div className="font-display font-extrabold text-[17px] tracking-tight text-brasa mt-2 whitespace-nowrap tabular-nums">
          <span className="text-[11px] text-muted-foreground font-semibold mr-0.5">R$</span>
          {Number(produto.preco).toFixed(2).replace(".", ",")}
        </div>
      </div>
      <div className="flex-shrink-0 w-22 h-22 rounded-xl bg-muted flex items-center justify-center relative overflow-hidden" style={{ width: 88, height: 88 }}>
        {produto.imagem_url ? (
          <img src={produto.imagem_url} alt={produto.nome} className="w-full h-full object-cover" />
        ) : (
          <Utensils className="w-6 h-6 text-muted-foreground/50" />
        )}
        <div className="absolute right-1.5 bottom-1.5 w-7 h-7 rounded-full bg-inverse text-white flex items-center justify-center shadow-warm-sm">
          <Plus className="w-3.5 h-3.5" strokeWidth={3} />
        </div>
      </div>
    </button>
  );
}

function ItemSheet({
  item, adicionais, onClose, onAdd,
}: {
  item: Produto;
  adicionais: Adicional[];
  onClose: () => void;
  onAdd: (it: CartItem) => void;
}) {
  const obrigatorios = adicionais.filter((a) => a.obrigatorio);
  const opcionais = adicionais.filter((a) => !a.obrigatorio);

  const [escolhaObrig, setEscolhaObrig] = useState<string | null>(null);
  const [opcionaisSel, setOpcionaisSel] = useState<Set<string>>(new Set());
  const [qtd, setQtd] = useState(1);
  const [obs, setObs] = useState("");

  const selecionados: Adicional[] = [
    ...(escolhaObrig ? adicionais.filter((a) => a.id === escolhaObrig) : []),
    ...opcionais.filter((a) => opcionaisSel.has(a.id)),
  ];
  const extra = selecionados.reduce((s, a) => s + Number(a.preco), 0);
  const total = (Number(item.preco) + extra) * qtd;
  const podeAdicionar = obrigatorios.length === 0 || escolhaObrig !== null;

  function confirmar() {
    onAdd({
      produto_id: item.id,
      nome: item.nome,
      preco_unitario: Number(item.preco),
      quantidade: qtd,
      observacao: obs || undefined,
      imagem_url: item.imagem_url,
      adicionais: selecionados.map((a) => ({ nome: a.nome, preco: Number(a.preco) })),
    });
  }

  return (
    <div onClick={onClose} className="absolute inset-0 z-30 bg-inverse/50 flex items-end back-in">
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-t-3xl w-full max-h-[92%] flex flex-col overflow-hidden shadow-warm-lg sheet-in"
      >
        <button
          onClick={onClose}
          className="absolute top-3.5 right-3.5 z-10 w-9 h-9 rounded-full bg-white/95 flex items-center justify-center shadow-warm-sm"
          aria-label="Fechar"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="h-44 relative flex items-center justify-center text-white overflow-hidden" style={{ background: "linear-gradient(135deg, #FF5A1F, #B5320A)" }}>
          {item.imagem_url ? (
            <img src={item.imagem_url} alt={item.nome} className="w-full h-full object-cover" />
          ) : (
            <Utensils className="w-14 h-14 opacity-40" />
          )}
          {item.destaque && (
            <span className="absolute top-3.5 left-3.5 px-2.5 py-1 bg-white text-brasa rounded text-[11px] font-bold tracking-wider uppercase">
              Destaque
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 scrollbar-none">
          <h1 className="font-display font-extrabold text-2xl tracking-tight leading-tight">{item.nome}</h1>
          {item.descricao && <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{item.descricao}</p>}
          <div className="font-display font-extrabold text-[22px] text-brasa mt-2.5 tracking-tight tabular-nums whitespace-nowrap">
            <span className="text-[13px] text-muted-foreground font-semibold mr-0.5">R$</span>
            {Number(item.preco).toFixed(2).replace(".", ",")}
          </div>

          {obrigatorios.length > 0 && (
            <ModGroup
              titulo="Escolha uma opção"
              required
              opcoes={obrigatorios.map((a) => ({ id: a.id, label: a.nome, extra: Number(a.preco) }))}
              tipo="single"
              selecionados={escolhaObrig ? [escolhaObrig] : []}
              onToggle={(id) => setEscolhaObrig(id)}
            />
          )}

          {opcionais.length > 0 && (
            <ModGroup
              titulo="Adicionais"
              opcoes={opcionais.map((a) => ({ id: a.id, label: a.nome, extra: Number(a.preco) }))}
              tipo="multi"
              selecionados={Array.from(opcionaisSel)}
              onToggle={(id) => {
                const next = new Set(opcionaisSel);
                if (next.has(id)) next.delete(id); else next.add(id);
                setOpcionaisSel(next);
              }}
            />
          )}

          <div className="mt-5">
            <div className="font-display font-bold text-[15px] tracking-tight mb-2">Alguma observação?</div>
            <textarea
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              placeholder="Ex: sem cebola, ponto da carne…"
              className="w-full p-3 border-[1.5px] border-black/5 rounded-xl text-[13px] resize-none outline-none min-h-[60px] bg-white focus:border-brasa transition-colors"
            />
          </div>
        </div>

        <div className="px-4 py-3 border-t border-black/5 bg-white flex gap-2.5 items-center">
          <div className="inline-flex items-center gap-2.5 p-1.5 bg-canvas rounded-xl">
            <button
              onClick={() => setQtd(Math.max(1, qtd - 1))}
              className="w-8 h-8 rounded-lg bg-white flex items-center justify-center shadow-warm-sm active:scale-95"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="font-display font-bold text-base min-w-5 text-center tabular-nums">{qtd}</span>
            <button
              onClick={() => setQtd(qtd + 1)}
              className="w-8 h-8 rounded-lg bg-white flex items-center justify-center shadow-warm-sm active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            disabled={!podeAdicionar}
            onClick={confirmar}
            className={`flex-1 flex items-center justify-between gap-2 px-4 py-3.5 rounded-2xl font-bold text-sm transition-colors ${
              podeAdicionar
                ? "bg-brasa text-white active:scale-[0.98]"
                : "bg-muted text-muted-foreground cursor-not-allowed"
            }`}
          >
            <span>Adicionar</span>
            <span className="font-display font-extrabold text-base tabular-nums whitespace-nowrap">
              {formatBRL(total)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

function ModGroup({
  titulo, required, opcoes, tipo, selecionados, onToggle,
}: {
  titulo: string;
  required?: boolean;
  opcoes: { id: string; label: string; extra: number }[];
  tipo: "single" | "multi";
  selecionados: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div className="mt-5">
      <div className="flex justify-between items-baseline mb-2.5">
        <div className="font-display font-bold text-[15px] tracking-tight">{titulo}</div>
        {required && (
          <span className="px-1.5 py-0.5 bg-inverse text-canvas rounded text-[10px] font-bold tracking-wider">
            OBRIG.
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        {opcoes.map((opt) => {
          const sel = selecionados.includes(opt.id);
          return (
            <button
              key={opt.id}
              onClick={() => onToggle(opt.id)}
              className={`flex items-center gap-3 px-3.5 py-3 border-[1.5px] rounded-xl text-left transition-colors ${
                sel ? "bg-brasa/5 border-brasa" : "bg-white border-black/5"
              }`}
            >
              <div
                className={`w-5 h-5 ${tipo === "single" ? "rounded-full" : "rounded"} border-2 flex items-center justify-center flex-shrink-0 ${
                  sel ? "bg-brasa border-brasa" : "bg-white border-black/15"
                }`}
              >
                {sel && (tipo === "single" ? <span className="w-2 h-2 rounded-full bg-white" /> : <Check className="w-3 h-3 text-white" strokeWidth={4} />)}
              </div>
              <div className="flex-1 font-semibold text-sm">{opt.label}</div>
              {opt.extra > 0 && (
                <div className="font-mono text-xs text-brasa font-semibold whitespace-nowrap">
                  + {formatBRL(opt.extra)}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CartSheet({
  cart, mesa, tenantNome, onClose, onRemove, onSend,
}: {
  cart: CartItem[];
  mesa: string | null;
  tenantNome: string;
  onClose: () => void;
  onRemove: (idx: number) => void;
  onSend: () => void;
}) {
  const subtotal = cartTotal(cart);
  const taxa = mesa ? subtotal * 0.10 : 0;
  const total = subtotal + taxa;

  return (
    <div onClick={onClose} className="absolute inset-0 z-30 bg-inverse/50 flex items-end back-in">
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-t-3xl w-full max-h-[88%] flex flex-col overflow-hidden shadow-warm-lg sheet-in"
      >
        <div className="px-5 pt-5 pb-3 border-b border-black/5 flex justify-between items-center">
          <div>
            <h2 className="font-display font-extrabold text-[22px] tracking-tight leading-tight">Seu pedido</h2>
            <div className="text-xs text-muted-foreground mt-0.5">
              {mesa ? `Mesa ${mesa}` : tenantNome} · {cart.length} {cart.length === 1 ? "item" : "itens"}
            </div>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-full bg-canvas flex items-center justify-center" aria-label="Fechar">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 scrollbar-none">
          {cart.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground">
              <p>Carrinho vazio</p>
            </div>
          ) : cart.map((entry, idx) => {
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
          })}
        </div>

        {cart.length > 0 && (
          <div className="px-5 py-4 border-t border-black/5 bg-canvas/60">
            <div className="flex justify-between py-0.5 text-[13px]">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="tabular-nums whitespace-nowrap">{formatBRL(subtotal)}</span>
            </div>
            {taxa > 0 && (
              <div className="flex justify-between py-0.5 text-[13px]">
                <span className="text-muted-foreground">Taxa de serviço (10%)</span>
                <span className="tabular-nums whitespace-nowrap">{formatBRL(taxa)}</span>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-2 mt-1.5 border-t border-dashed border-black/10">
              <span className="font-display font-bold text-[15px]">Total</span>
              <span className="font-display font-extrabold text-2xl tracking-tight tabular-nums whitespace-nowrap leading-tight">
                <span className="text-[13px] text-muted-foreground font-semibold mr-0.5">R$</span>
                {total.toFixed(2).replace(".", ",")}
              </span>
            </div>
            <button
              onClick={onSend}
              className="w-full flex items-center justify-center gap-2 px-4 py-4 mt-3 bg-brasa text-white rounded-2xl font-bold text-[15px] shadow-warm-md active:scale-[0.98] transition-transform"
            >
              <ChefHat className="w-4.5 h-4.5" />
              {mesa ? "Enviar para a cozinha" : "Confirmar pedido"}
            </button>
            <div className="text-center mt-2 text-[11px] text-muted-foreground">
              {mesa ? "Você só paga quando pedir a conta · sem cadastro" : "Pedido enviado direto ao restaurante"}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SentSheet({ tempoEstimado, onClose }: { tempoEstimado: number; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center" style={{ background: "#FF5A1F" }}>
      <div className="px-7 py-10 text-center text-white flex flex-col items-center justify-center h-full relative">
        <div className="absolute inset-0" style={{ background: "radial-gradient(circle at 50% 30%, rgba(199,242,59,0.2), transparent 60%)" }} />
        <div className="relative w-24 h-24 rounded-full bg-white flex items-center justify-center mb-6 shadow-[0_18px_48px_-12px_rgba(0,0,0,0.4)]">
          <Check className="w-14 h-14 text-brasa" strokeWidth={3} />
        </div>
        <div className="relative text-[11px] font-bold tracking-[0.16em] uppercase opacity-90 mb-2">
          Pedido enviado
        </div>
        <h1 className="relative font-display font-extrabold text-[42px] tracking-tight leading-none mb-3.5 text-white">
          Tá no fogo!
        </h1>
        <p className="relative text-[15px] opacity-90 max-w-[280px] leading-relaxed">
          A cozinha já está preparando. Tempo estimado: <strong>{tempoEstimado} min</strong>.
        </p>
        <div className="relative mt-7 px-4 py-3.5 bg-black/25 backdrop-blur rounded-2xl flex items-center gap-3 max-w-[300px] w-full">
          <BellRing className="w-5 h-5 text-limao flex-shrink-0" />
          <div className="flex-1 text-left text-[12.5px] leading-snug">
            Avisaremos aqui quando seu pedido sair da cozinha.
          </div>
        </div>
        <button
          onClick={onClose}
          className="relative mt-7 px-7 py-3.5 bg-white text-brasa rounded-full font-bold text-sm inline-flex items-center gap-2 active:scale-95 transition-transform"
        >
          Pedir mais alguma coisa <ArrowRight className="w-4 h-4" />
        </button>
      </div>
      <style>{`
        @keyframes card-in {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
