import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Toaster, toast } from "sonner";
import {
  Search,
  Minus,
  Plus,
  Trash2,
  Percent,
  Wallet,
  History as HistoryIcon,
  Store,
  UtensilsCrossed,
  Bike,
  X,
  Check,
  ArrowLeft,
  ClipboardList,
  Clock,
  MessageSquarePlus,
  Printer,
  Split,
} from "lucide-react";
import { formatBRL } from "@/lib/format";
import { abrirComanda, onPedidoCriado } from "@/lib/comandas";
import { tq } from "@/lib/tenant-query";
import { requireTenantAndRole } from "@/lib/tenant-guard";
import { OperacoesSheet } from "@/modules/caixa/components/OperacoesSheet";

export const Route = createFileRoute("/$slug/pdv")({
  beforeLoad: ({ params }) => requireTenantAndRole(params.slug, ["admin", "caixa"]),
  component: PdvPage,
});

type Categoria = { id: string; nome: string; ordem: number };
type Produto = {
  id: string;
  nome: string;
  preco: number;
  imagem_url: string | null;
  categoria_id: string | null;
  ativo: boolean;
};

type ItemComanda = {
  uid: string;
  produto_id: string;
  nome: string;
  preco: number;
  quantidade: number;
  observacao: string;
};

type Modo = "balcao" | "mesa" | "delivery";

type Pagamento = { forma: string; valor: number; parcelas?: number; recebido?: number };

type Sessao = {
  userId: string;
  tenantId: string;
  chavePix: string | null;
};

function PdvPage() {
  const { slug } = Route.useParams();
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [catAtiva, setCatAtiva] = useState<string | "todas">("todas");
  const [busca, setBusca] = useState("");

  const [modo, setModo] = useState<Modo>("balcao");
  const [cliente, setCliente] = useState("");
  const [mesa, setMesa] = useState("");
  const [endereco, setEndereco] = useState("");
  const [obs, setObs] = useState("");
  const [itens, setItens] = useState<ItemComanda[]>([]);
  const [desconto, setDesconto] = useState(0);
  const [proximoNumero, setProximoNumero] = useState<number>(1);

  const [showPag, setShowPag] = useState(false);
  const [showDesc, setShowDesc] = useState(false);
  const [showCaixa, setShowCaixa] = useState(false);
  const [showHist, setShowHist] = useState(false);
  const [showMesas, setShowMesas] = useState(false);
  const [mesaPre, setMesaPre] = useState<string | null>(null);
  const [mesasAbertasCount, setMesasAbertasCount] = useState(0);
  const [showDividir, setShowDividir] = useState(false);
  const [pulseUid, setPulseUid] = useState<string | null>(null);
  const [showObsGeral, setShowObsGeral] = useState(false);
  const [obsAbertaUids, setObsAbertaUids] = useState<Set<string>>(new Set());
  const catalogoRef = useRef<HTMLDivElement>(null);
  const [topFade, setTopFade] = useState(false);
  const [bottomFade, setBottomFade] = useState(false);

  const onCatalogoScroll = () => {
    const el = catalogoRef.current;
    if (!el) return;
    setTopFade(el.scrollTop > 4);
    setBottomFade(el.scrollTop + el.clientHeight < el.scrollHeight - 4);
  };
  useEffect(() => { onCatalogoScroll(); }, [produtos.length, catAtiva, busca]);

  // Bootstrap sessão / catálogo
  useEffect(() => {
    (async () => {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return;
      const { data: u } = await supabase
        .from("usuarios")
        .select("id,tenant_id")
        .eq("email", s.session.user.email!)
        .maybeSingle();
      if (!u) return;
      let tenantId = u.tenant_id as string | null;
      // master sem tenant: usa tenant demo para visualizar/operar o PDV
      if (!tenantId) {
        const { data: t } = await supabase
          .from("tenants")
          .select("id")
          .eq("slug", "demo")
          .maybeSingle();
        tenantId = (t?.id as string) ?? null;
      }
      if (!tenantId) return;
      const { data: cfg } = await tq(tenantId)
        .select("configuracoes", "pix_recebedor")
        .maybeSingle();
      setSessao({ userId: u.id, tenantId, chavePix: cfg?.pix_recebedor ?? null });

      const [{ data: cats }, { data: prods }] = await Promise.all([
        tq(tenantId)
          .select("categorias", "id,nome,ordem")
          .eq("ativo", true)
          .order("ordem"),
        tq(tenantId)
          .select("produtos", "id,nome,preco,imagem_url,categoria_id,ativo")
          .eq("ativo", true)
          .order("nome"),
      ]);
      setCategorias((cats as Categoria[]) ?? []);
      setProdutos((prods as Produto[]) ?? []);

      const { data: maxRow } = await tq(tenantId)
        .select("pedidos", "numero")
        .order("numero", { ascending: false })
        .limit(1)
        .maybeSingle();
      setProximoNumero(((maxRow?.numero as number) ?? 0) + 1);
    })();
  }, []);

  // Contagem de mesas com comanda aberta — alimenta o badge do botão "Mesas"
  useEffect(() => {
    if (!sessao?.tenantId) return;
    const tenantId = sessao.tenantId;
    const carregar = async () => {
      const { count } = await supabase
        .from("comandas_mesa")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("status", "aberta");
      setMesasAbertasCount(count ?? 0);
    };
    carregar();
    const ch = supabase
      .channel(`pdv-mesas-count-${tenantId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "comandas_mesa", filter: `tenant_id=eq.${tenantId}` },
        () => carregar(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [sessao?.tenantId]);

  const produtosFiltrados = useMemo(() => {
    return produtos.filter((p) => {
      if (catAtiva !== "todas" && p.categoria_id !== catAtiva) return false;
      if (busca && !p.nome.toLowerCase().includes(busca.toLowerCase())) return false;
      return true;
    });
  }, [produtos, catAtiva, busca]);

  const subtotal = useMemo(
    () => itens.reduce((s, i) => s + i.preco * i.quantidade, 0),
    [itens],
  );
  const total = Math.max(0, subtotal - desconto);

  const adicionar = (p: Produto) => {
    setItens((prev) => {
      const existing = prev.find((i) => i.produto_id === p.id && !i.observacao);
      if (existing) {
        const next = prev.map((i) =>
          i === existing ? { ...i, quantidade: i.quantidade + 1 } : i,
        );
        setPulseUid(existing.uid);
        return next;
      }
      const novo: ItemComanda = {
        uid: crypto.randomUUID(),
        produto_id: p.id,
        nome: p.nome,
        preco: p.preco,
        quantidade: 1,
        observacao: "",
      };
      setPulseUid(novo.uid);
      return [...prev, novo];
    });
    setTimeout(() => setPulseUid(null), 320);
  };

  const alterarQtd = (uid: string, delta: number) =>
    setItens((prev) =>
      prev
        .map((i) => (i.uid === uid ? { ...i, quantidade: i.quantidade + delta } : i))
        .filter((i) => i.quantidade > 0),
    );

  const remover = (uid: string) =>
    setItens((prev) => prev.filter((i) => i.uid !== uid));

  const setObsItem = (uid: string, v: string) =>
    setItens((prev) => prev.map((i) => (i.uid === uid ? { ...i, observacao: v } : i)));

  const limpar = () => {
    setItens([]);
    setObs("");
    setDesconto(0);
    setCliente("");
    setMesa("");
    setEndereco("");
    setModo("balcao");
  };

  const validarComanda = (): string | null => {
    if (itens.length === 0) return "Adicione pelo menos um item";
    if (modo !== "balcao" && !cliente.trim()) return "Informe o nome do cliente";
    if (modo === "mesa" && !mesa.trim()) return "Informe o número da mesa";
    if (modo === "delivery" && !endereco.trim()) return "Informe o endereço de entrega";
    return null;
  };

  const criarPedido = async (
    statusInicial: "novo",
    pagamento?: { formaResumo: string; pagamentos: Pagamento[] },
  ) => {
    if (!sessao) return null;
    const erro = validarComanda();
    if (erro) {
      toast.error(erro);
      return null;
    }

    // Refresh do número
    const { data: maxRow } = await tq(sessao.tenantId)
      .select("pedidos", "numero")
      .order("numero", { ascending: false })
      .limit(1)
      .maybeSingle();
    const numero = ((maxRow?.numero as number) ?? 0) + 1;


    // Modo mesa: garante comanda aberta antes de criar o pedido
    let comandaId: string | null = null;
    if (modo === "mesa") {
      try {
        const comanda = await abrirComanda(sessao.tenantId, mesa.trim(), sessao.userId);
        comandaId = comanda.id;
      } catch {
        toast.error("Não foi possível abrir a comanda da mesa");
        return null;
      }
    }

    const { data: pedido, error } = await tq(sessao.tenantId)
      .insert("pedidos", {
        numero,
        modo,
        status: statusInicial,
        origem: "pdv",
        cliente_nome: cliente.trim() || null,
        mesa_numero: modo === "mesa" ? mesa : null,
        comanda_id: comandaId,
        cliente_endereco: modo === "delivery" ? endereco : null,
        observacoes: obs || null,
        forma_pagamento: pagamento?.formaResumo ?? null,
        total,
        desconto,
      })
      .select("id,numero")
      .single();

    if (error || !pedido) {
      toast.error("Erro ao criar pedido");
      return null;
    }

    const itensPayload = itens.map((i) => ({
      pedido_id: pedido.id,
      produto_id: i.produto_id,
      nome: i.nome,
      quantidade: i.quantidade,
      preco_unitario: i.preco,
      subtotal: i.preco * i.quantidade,
      observacao: i.observacao || null,
    }));
    await tq(sessao.tenantId).insert("itens_pedido", itensPayload);

    if (comandaId) {
      await onPedidoCriado({ comandaId, total });
    }

    if (pagamento?.pagamentos.length) {
      // registrar como entradas no caixa
      await tq(sessao.tenantId).insert(
        "movimentacoes_caixa",
        pagamento.pagamentos.map((p) => ({
          tipo: "entrada",
          valor: p.valor,
          motivo: `Pedido #${pedido.numero} · ${p.forma}`,
          usuario_id: sessao.userId,
        })),
      );
    }

    setProximoNumero(numero + 1);
    return pedido;
  };

  const enviarCozinha = async () => {
    const p = await criarPedido("novo");
    if (p) {
      toast.success(`Pedido #${p.numero} enviado pra cozinha`);
      limpar();
    }
  };

  const onCobrar = () => {
    const erro = validarComanda();
    if (erro) {
      toast.error(erro);
      return;
    }
    setShowPag(true);
  };

  return (
    <div
      className="h-screen w-screen flex overflow-hidden"
      style={{ background: "#FBF8F4", fontFamily: "var(--font-sans)" }}
    >
      <Toaster position="top-center" richColors />

      {/* PAINEL ESQUERDO — CATÁLOGO */}
      <section className="flex-1 flex flex-col min-w-0" style={{ flexBasis: "60%" }}>
        <header
          className="px-6 py-4 flex items-center gap-3 bg-white border-b"
          style={{ borderColor: "rgba(11,11,15,0.06)" }}
        >
          <Link
            to="/$slug/admin"
            params={{ slug }}
            className="h-11 w-11 rounded-xl flex items-center justify-center hover:bg-stone-100 transition-colors"
            aria-label="Voltar"
          >
            <ArrowLeft size={20} />
          </Link>
          <img src="/brand/horizontal-color-light.svg" alt="ComandaNaMão" className="h-7 w-auto" />
          <span className="ml-2 text-sm text-stone-500">PDV · Balcão</span>

          <div className="ml-auto relative w-80">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
            />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar produto…"
              className="w-full h-11 pl-10 pr-3 rounded-xl bg-stone-100 border-0 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]/40"
            />
          </div>
        </header>

        {/* Categorias */}
        <div className="px-6 pt-4 pb-3 bg-white border-b overflow-x-auto" style={{ borderColor: "rgba(11,11,15,0.06)" }}>
          <div className="flex items-center gap-2 min-w-min">
            <CatChip label="Todas" ativa={catAtiva === "todas"} onClick={() => setCatAtiva("todas")} />
            {categorias.map((c) => (
              <CatChip
                key={c.id}
                label={c.nome}
                ativa={catAtiva === c.id}
                onClick={() => setCatAtiva(c.id)}
              />
            ))}
          </div>
        </div>

        {/* Grid produtos */}
        <div className="relative flex-1 min-h-0">
          <div
            ref={catalogoRef}
            onScroll={onCatalogoScroll}
            className="no-scrollbar h-full overflow-y-auto p-6"
          >
            {produtosFiltrados.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-stone-400">
                <Search size={36} className="mb-2 opacity-50" />
                <p>Nenhum produto encontrado</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-3">
                {produtosFiltrados.map((p) => (
                  <ProdutoTile key={p.id} produto={p} onClick={() => adicionar(p)} />
                ))}
              </div>
            )}
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-6 transition-opacity"
            style={{
              opacity: topFade ? 1 : 0,
              background: "linear-gradient(to bottom, #FBF8F4, rgba(251,248,244,0))",
            }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-6 transition-opacity"
            style={{
              opacity: bottomFade ? 1 : 0,
              background: "linear-gradient(to top, #FBF8F4, rgba(251,248,244,0))",
            }}
          />
        </div>
      </section>

      {/* PAINEL DIREITO — COMANDA */}
      <aside
        className="flex flex-col border-l bg-white"
        style={{ flexBasis: 360, minWidth: 320, maxWidth: 400, borderColor: "rgba(11,11,15,0.06)" }}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: "rgba(11,11,15,0.06)" }}>
          <div className="flex items-center gap-2">
            <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 18 }}>
              Comanda
            </h2>
            <span
              className="tabular px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 text-xs"
              style={{ fontFamily: "var(--font-mono)" }}
              aria-label="Próximo número do pedido"
            >
              #{String(proximoNumero).padStart(4, "0")}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => { setMesaPre(null); setShowMesas(true); }}
              className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-semibold transition-colors"
              style={{
                background: mesasAbertasCount > 0 ? "#FF5A1F" : "#F5F4F0",
                color: mesasAbertasCount > 0 ? "#FFFFFF" : "#0B0B0F",
              }}
              aria-label={`Mesas abertas (${mesasAbertasCount})`}
              title="Ver mesas abertas e fechar contas"
            >
              <ClipboardList size={14} strokeWidth={2.2} />
              <span>Mesas</span>
              <span
                className="tabular px-1.5 py-0.5 rounded-md text-[10px]"
                style={{
                  fontFamily: "var(--font-mono)",
                  background: mesasAbertasCount > 0 ? "rgba(255,255,255,0.22)" : "#E7E5DF",
                  color: mesasAbertasCount > 0 ? "#FFFFFF" : "#0B0B0F",
                  minWidth: 18,
                  textAlign: "center",
                }}
              >
                {mesasAbertasCount}
              </span>
            </button>
            <IconBtn aria-label="Histórico" onClick={() => setShowHist(true)}>
              <HistoryIcon size={16} />
            </IconBtn>
            <IconBtn aria-label="Sangria/Suprimento" onClick={() => setShowCaixa(true)}>
              <Wallet size={16} />
            </IconBtn>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-2.5 space-y-2.5">
          {/* Cliente — sempre no topo */}
          <Field label="Nome do cliente" required={modo !== "balcao"}>
            <input
              value={cliente}
              onChange={(e) => setCliente(e.target.value)}
              className="input-pdv"
              placeholder={modo === "balcao" ? "Opcional · ex.: Maria" : "Ex.: Maria"}
            />
          </Field>

          {/* Modo */}
          <div className="flex gap-2">
            <ModoChip ativo={modo === "balcao"} onClick={() => setModo("balcao")} Icon={Store} label="Balcão" />
            <ModoChip ativo={modo === "mesa"} onClick={() => setModo("mesa")} Icon={UtensilsCrossed} label="Mesa" />
            <ModoChip ativo={modo === "delivery"} onClick={() => setModo("delivery")} Icon={Bike} label="Delivery" />
          </div>

          {modo === "mesa" && (
            <>
              <Field label="Número da mesa" required>
                <input
                  value={mesa}
                  onChange={(e) => setMesa(e.target.value)}
                  className="input-pdv"
                  placeholder="Ex.: 12"
                />
              </Field>
              <div
                className="rounded-xl px-3 py-2.5 flex items-start gap-2"
                style={{ background: "#FBF8F4", border: "1px solid rgba(11,11,15,0.06)" }}
              >
                <ClipboardList size={14} className="mt-0.5 text-stone-500" strokeWidth={2.2} />
                <div className="flex-1">
                  <p className="text-[11px] leading-snug text-stone-600">
                    Itens da mesa vão acumulando na <strong>comanda</strong>. Para encerrar e
                    cobrar, abra <strong>Mesas</strong> no topo.
                  </p>
                  {mesa.trim() && (
                    <button
                      type="button"
                      onClick={() => { setMesaPre(mesa.trim()); setShowMesas(true); }}
                      className="mt-1.5 inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold"
                      style={{ background: "#0B0B0F", color: "#FBF8F4" }}
                    >
                      Cobrar / fechar mesa {mesa.trim()}
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          {modo === "delivery" && (
            <Field label="Endereço" required>
              <input
                value={endereco}
                onChange={(e) => setEndereco(e.target.value)}
                className="input-pdv"
                placeholder="Rua, número, bairro"
              />
            </Field>
          )}

          {/* Itens */}
          <div className="pt-1 flex flex-col">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] uppercase tracking-widest text-stone-500">Itens</span>
              {itens.length > 0 && (
                <button
                  onClick={limpar}
                  className="text-[11px] text-stone-500 hover:text-[#E5304A] transition-colors"
                >
                  Limpar tudo
                </button>
              )}
            </div>
            {itens.length === 0 ? (
              <div className="rounded-2xl bg-stone-50 border border-dashed border-stone-200 px-6 py-10 flex flex-col items-center justify-center text-center">
                <UtensilsCrossed size={32} className="text-stone-300 mb-2" strokeWidth={1.5} />
                <p className="text-xs font-semibold text-stone-700">Toque em um produto para começar</p>
                <p className="text-[11px] text-stone-500 mt-0.5">Os itens aparecem aqui assim que você adicionar</p>
              </div>
            ) : (
              <ul className="divide-y divide-stone-100">
                {itens.map((i) => (
                  <li
                    key={i.uid}
                    className={`group px-1 py-1.5 transition-transform ${pulseUid === i.uid ? "scale-[1.01]" : ""}`}
                  >
                    <div className="flex items-center gap-2">
                      {/* Nome + preço unitário */}
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-semibold leading-tight break-words">{i.nome}</div>
                        <div
                          className="text-[10px] text-stone-500 tabular leading-tight"
                          style={{ fontFamily: "var(--font-mono)" }}
                        >
                          {formatBRL(i.preco)} cada
                        </div>
                      </div>

                      {/* Stepper minimalista */}
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          className="h-6 w-6 rounded-full border border-stone-200 flex items-center justify-center text-stone-600 hover:border-stone-400 active:scale-[0.95] transition"
                          onClick={() => alterarQtd(i.uid, -1)}
                          aria-label="Menos"
                        >
                          <Minus size={12} />
                        </button>
                        <span
                          className="w-5 text-center text-[13px] font-bold tabular"
                          style={{ fontFamily: "var(--font-display)" }}
                        >
                          {i.quantidade}
                        </span>
                        <button
                          className="h-6 w-6 rounded-full border border-stone-200 flex items-center justify-center text-stone-600 hover:border-stone-400 active:scale-[0.95] transition"
                          onClick={() => alterarQtd(i.uid, 1)}
                          aria-label="Mais"
                        >
                          <Plus size={12} />
                        </button>
                      </div>

                      {/* Total */}
                      <div
                        className="text-[13px] font-bold tabular shrink-0 w-16 text-right"
                        style={{ fontFamily: "var(--font-display)" }}
                      >
                        {formatBRL(i.preco * i.quantidade)}
                      </div>

                      {/* Ações — sempre visíveis */}
                      <div className="flex items-center shrink-0">
                        <button
                          onClick={() => {
                            setObsAbertaUids((prev) => {
                              const next = new Set(prev);
                              if (next.has(i.uid)) {
                                next.delete(i.uid);
                                if (i.observacao) setObsItem(i.uid, "");
                              } else {
                                next.add(i.uid);
                              }
                              return next;
                            });
                          }}
                          className={`h-7 w-7 rounded-md flex items-center justify-center transition-colors ${
                            i.observacao || obsAbertaUids.has(i.uid)
                              ? "text-[#FF5A1F]"
                              : "text-stone-400 hover:text-stone-700"
                          }`}
                          aria-label={i.observacao ? "Editar observação" : "Adicionar observação"}
                        >
                          <MessageSquarePlus size={14} />
                        </button>
                        <button
                          onClick={() => remover(i.uid)}
                          className="h-7 w-7 rounded-md hover:text-[#E5304A] flex items-center justify-center text-stone-400 transition-colors"
                          aria-label="Remover"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {(obsAbertaUids.has(i.uid) || i.observacao) && (
                      <input
                        value={i.observacao}
                        onChange={(e) => setObsItem(i.uid, e.target.value)}
                        placeholder="Ex.: sem cebola, ponto da carne…"
                        autoFocus={obsAbertaUids.has(i.uid) && !i.observacao}
                        className="mt-1.5 w-full h-8 px-2.5 rounded-lg bg-stone-50 border border-stone-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]/30"
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Observação geral do pedido — colapsável */}
          {!showObsGeral && !obs ? (
            <button
              type="button"
              onClick={() => setShowObsGeral(true)}
              className="inline-flex items-center gap-2 h-9 px-3 rounded-lg text-sm text-stone-600 hover:bg-stone-100 hover:text-[#FF5A1F] transition-colors self-start"
            >
              <Plus size={16} /> Adicionar observação geral do pedido
            </button>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs uppercase tracking-widest text-stone-500">
                  Observação geral do pedido
                </span>
                {!obs && (
                  <button
                    type="button"
                    onClick={() => setShowObsGeral(false)}
                    aria-label="Fechar observação"
                    className="h-7 w-7 rounded-md hover:bg-stone-100 flex items-center justify-center text-stone-400"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              <textarea
                value={obs}
                onChange={(e) => setObs(e.target.value)}
                rows={2}
                className="input-pdv resize-none"
                placeholder="Vale para todos os itens. Ex: embalar separado, sem gelo…"
              />
            </div>
          )}

        </div>

        {/* Resumo + ações */}
        <div className="border-t bg-white px-4 py-2 space-y-1.5" style={{ borderColor: "rgba(11,11,15,0.06)" }}>
          <button
            onClick={() => setShowDesc(true)}
            className="inline-flex items-center gap-1.5 h-7 px-2 rounded-md text-[11px] text-stone-700 hover:bg-stone-100 hover:text-[#FF5A1F] transition-colors self-start"
            style={desconto > 0 ? { color: "#FF5A1F" } : undefined}
          >
            <Percent size={12} />
            {desconto > 0 ? `Editar desconto · ${formatBRL(desconto)}` : "Aplicar desconto"}
          </button>
          <Linha label="Subtotal" valor={subtotal} />
          {desconto > 0 && (
            <Linha label="Desconto" valor={-desconto} cor="#E5304A" />
          )}
          <div className="flex items-center justify-between pt-1.5 border-t" style={{ borderColor: "rgba(11,11,15,0.06)" }}>
            <span className="text-[10px] text-stone-500 uppercase tracking-widest">Total</span>
            <span
              className="tabular"
              style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 20 }}
            >
              {formatBRL(total)}
            </span>
          </div>

          <button
            onClick={onCobrar}
            disabled={itens.length === 0}
            className="w-full h-10 rounded-lg text-white font-bold text-sm active:scale-[0.98] transition-transform disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            style={{ background: "#FF5A1F" }}
          >
            <span>Cobrar</span>
            <span className="tabular" style={{ fontFamily: "var(--font-display)" }}>
              {formatBRL(total)}
            </span>
            <span aria-hidden>→</span>
          </button>
          <button
            onClick={enviarCozinha}
            disabled={itens.length === 0}
            className="w-full h-7 rounded-md text-[11px] font-semibold text-stone-700 hover:bg-stone-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Enviar pra cozinha sem cobrar
          </button>
          <div className="grid grid-cols-3 gap-1">
            <button
              onClick={() => {
                if (itens.length === 0) return;
                window.print();
              }}
              disabled={itens.length === 0}
              className="h-7 rounded-md text-[10px] font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900 transition-colors disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1"
            >
              <Printer size={11} /> Imprimir
            </button>
            <button
              onClick={() => setShowDividir(true)}
              disabled={itens.length === 0}
              className="h-7 rounded-md text-[10px] font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900 transition-colors disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1"
            >
              <Split size={11} /> Dividir
            </button>
            <button
              onClick={() => {
                if (itens.length === 0) return;
                if (confirm("Cancelar a comanda e remover todos os itens?")) limpar();
              }}
              disabled={itens.length === 0}
              className="h-7 rounded-md text-[10px] font-medium text-stone-600 hover:bg-stone-100 hover:text-[#E5304A] transition-colors disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1"
            >
              <X size={11} /> Cancelar
            </button>
          </div>
        </div>
      </aside>

      {showPag && sessao && (
        <PagamentoModal
          total={total}
          chavePix={sessao.chavePix}
          onClose={() => setShowPag(false)}
          onConfirm={async (resumo, pags) => {
            const p = await criarPedido("novo", { formaResumo: resumo, pagamentos: pags });
            if (p) {
              toast.success(`Pedido #${p.numero} cobrado`);
              setShowPag(false);
              limpar();
            }
          }}
        />
      )}

      {showDesc && (
        <DescontoModal
          subtotal={subtotal}
          atual={desconto}
          onClose={() => setShowDesc(false)}
          onApply={(v) => {
            setDesconto(v);
            setShowDesc(false);
            if (sessao && v > 0) {
              tq(sessao.tenantId).insert("movimentacoes_caixa", {
                tipo: "desconto",
                valor: v,
                motivo: `Desconto manual no PDV`,
                usuario_id: sessao.userId,
              });
            }
          }}
        />
      )}

      {sessao && (
        <OperacoesSheet
          open={showCaixa}
          onOpenChange={setShowCaixa}
          mode="pdv"
          tenantId={sessao.tenantId}
          userId={sessao.userId}
        />
      )}

      {showHist && sessao && (
        <HistoricoDrawer tenantId={sessao.tenantId} onClose={() => setShowHist(false)} />
      )}

      {showMesas && sessao && (
        <MesasAbertasDrawer
          tenantId={sessao.tenantId}
          userId={sessao.userId}
          chavePix={sessao.chavePix}
          mesaInicial={mesaPre}
          onClose={() => { setShowMesas(false); setMesaPre(null); }}
        />
      )}

      {showDividir && (
        <DividirModal total={total} onClose={() => setShowDividir(false)} />
      )}

      <style>{`
        .input-pdv {
          width: 100%;
          height: 44px;
          padding: 0 14px;
          border-radius: 12px;
          background: #F5F4F0;
          border: 1px solid transparent;
          font-size: 14px;
          outline: none;
          transition: all 150ms ease-out;
        }
        textarea.input-pdv { padding: 10px 14px; height: auto; }
        .input-pdv:focus {
          background: #fff;
          border-color: #FF5A1F;
          box-shadow: 0 0 0 3px rgba(255,90,31,0.15);
        }
        .tabular { font-variant-numeric: tabular-nums; font-feature-settings: "tnum"; }
        .no-scrollbar { scrollbar-width: none; -ms-overflow-style: none; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  );
}

/* ---------- subcomponentes ---------- */

function CatChip({ label, ativa, onClick }: { label: string; ativa: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="h-10 px-4 rounded-full text-sm font-medium whitespace-nowrap transition-colors"
      style={
        ativa
          ? { background: "#0B0B0F", color: "#fff" }
          : { background: "#F5F4F0", color: "#0B0B0F" }
      }
    >
      {label}
    </button>
  );
}

function ProdutoTile({ produto, onClick }: { produto: Produto; onClick: () => void }) {
  const [pressed, setPressed] = useState(false);
  const [imgErrored, setImgErrored] = useState(false);
  const showPlaceholder = !produto.imagem_url || imgErrored;
  return (
    <button
      onClick={() => {
        setPressed(true);
        onClick();
        setTimeout(() => setPressed(false), 200);
      }}
      className="rounded-2xl bg-white text-left overflow-hidden transition-all"
      style={{
        boxShadow: pressed
          ? "0 0 0 3px rgba(255,90,31,0.35)"
          : "0 1px 3px rgba(20,12,8,0.05), 0 4px 12px rgba(255,90,31,0.04)",
        transform: pressed ? "scale(0.98)" : "translateY(0)",
      }}
    >
      <div className="relative w-full aspect-square bg-stone-100 flex items-center justify-center overflow-hidden">
        {!showPlaceholder && (
          <img
            src={produto.imagem_url ?? undefined}
            alt={produto.nome}
            loading="lazy"
            decoding="async"
            onError={() => setImgErrored(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        {showPlaceholder && (
          <span style={{ fontFamily: "var(--font-display)", color: "#C5BFB5", fontSize: 28 }}>
            {produto.nome.slice(0, 2).toUpperCase()}
          </span>
        )}
      </div>
      <div className="p-3">
        <div
          className="text-sm leading-tight line-clamp-2 min-h-[2.5em]"
          style={{ fontFamily: "var(--font-display)", fontWeight: 700 }}
        >
          {produto.nome}
        </div>
        <div
          className="mt-1 tabular"
          style={{ fontFamily: "var(--font-display)", fontWeight: 800, color: "#FF5A1F", fontSize: 16 }}
        >
          {formatBRL(produto.preco)}
        </div>
      </div>
    </button>
  );
}

function ModoChip({
  ativo,
  onClick,
  Icon,
  label,
}: {
  ativo: boolean;
  onClick: () => void;
  Icon: typeof Store;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className="flex-1 h-12 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold transition-colors"
      style={
        ativo
          ? { background: "#FF5A1F", color: "#fff" }
          : { background: "#F5F4F0", color: "#0B0B0F" }
      }
    >
      <Icon size={16} strokeWidth={2} />
      {label}
    </button>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-xs uppercase tracking-widest text-stone-500 mb-1.5">
        {label}
        {required && <span className="text-[#E5304A] ml-1">*</span>}
      </span>
      {children}
    </label>
  );
}

function Linha({ label, valor, cor }: { label: string; valor: number; cor?: string }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-stone-500">{label}</span>
      <span className="tabular font-medium" style={{ fontFamily: "var(--font-mono)", color: cor }}>
        {formatBRL(valor)}
      </span>
    </div>
  );
}

function IconBtn({
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { children: React.ReactNode }) {
  return (
    <button
      {...props}
      className="h-11 w-11 rounded-xl bg-stone-100 hover:bg-stone-200 flex items-center justify-center transition-colors"
    >
      {children}
    </button>
  );
}

/* ---------- modais ---------- */

function ModalShell({
  title,
  onClose,
  children,
  width = 480,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  width?: number;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div
        className="bg-white rounded-3xl shadow-2xl flex flex-col max-h-[90vh] w-full"
        style={{ maxWidth: width }}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: "rgba(11,11,15,0.06)" }}>
          <h3 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 20 }}>{title}</h3>
          <button
            onClick={onClose}
            className="h-10 w-10 rounded-xl hover:bg-stone-100 flex items-center justify-center"
          >
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}

const FORMAS: { key: string; label: string }[] = [
  { key: "pix", label: "Pix" },
  { key: "debito", label: "Débito" },
  { key: "credito", label: "Crédito" },
  { key: "dinheiro", label: "Dinheiro" },
];

function PagamentoModal({
  total,
  chavePix,
  onClose,
  onConfirm,
}: {
  total: number;
  chavePix: string | null;
  onClose: () => void;
  onConfirm: (resumo: string, pagamentos: Pagamento[]) => void;
}) {
  const [selecionadas, setSelecionadas] = useState<string[]>(["pix"]);
  const [valores, setValores] = useState<Record<string, number>>({ pix: total });
  const [recebido, setRecebido] = useState<number>(0);
  const [parcelas, setParcelas] = useState<number>(1);

  const toggleForma = (k: string) => {
    setSelecionadas((prev) => {
      const next = prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k];
      // distribui o total igualmente
      const v: Record<string, number> = {};
      const por = next.length ? +(total / next.length).toFixed(2) : 0;
      next.forEach((f, idx) => {
        v[f] = idx === next.length - 1 ? +(total - por * (next.length - 1)).toFixed(2) : por;
      });
      setValores(v);
      return next;
    });
  };

  const setValor = (k: string, v: number) => setValores((prev) => ({ ...prev, [k]: v }));
  const somaPagamentos = selecionadas.reduce((s, k) => s + (valores[k] || 0), 0);
  const troco = recebido > total ? recebido - total : 0;
  const faltante = +(total - somaPagamentos).toFixed(2);

  const confirmar = () => {
    if (selecionadas.length === 0) return toast.error("Selecione uma forma de pagamento");
    if (Math.abs(faltante) > 0.05) return toast.error(`Faltam ${formatBRL(faltante)}`);
    if (selecionadas.includes("dinheiro") && recebido < (valores.dinheiro || 0)) {
      return toast.error("Valor recebido insuficiente");
    }

    const pagamentos: Pagamento[] = selecionadas.map((k) => {
      const p: Pagamento = { forma: k, valor: valores[k] || 0 };
      if (k === "credito") p.parcelas = parcelas;
      if (k === "dinheiro") p.recebido = recebido;
      return p;
    });
    const resumo = selecionadas
      .map((k) => FORMAS.find((f) => f.key === k)?.label ?? k)
      .join(" + ");
    onConfirm(resumo, pagamentos);
  };

  return (
    <ModalShell title="Cobrar pedido" onClose={onClose} width={520}>
      <div className="text-center mb-6">
        <div className="text-xs uppercase tracking-widest text-stone-500">Total a cobrar</div>
        <div
          className="tabular mt-1"
          style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 48, color: "#0B0B0F" }}
        >
          {formatBRL(total)}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-5">
        {FORMAS.map((f) => {
          const ativa = selecionadas.includes(f.key);
          return (
            <button
              key={f.key}
              onClick={() => toggleForma(f.key)}
              className="h-16 rounded-2xl font-semibold transition-all flex items-center justify-center gap-2 active:scale-[0.98]"
              style={
                ativa
                  ? { background: "#FF5A1F", color: "#fff" }
                  : { background: "#F5F4F0", color: "#0B0B0F" }
              }
            >
              {ativa && <Check size={16} />}
              {f.label}
            </button>
          );
        })}
      </div>

      {selecionadas.length > 0 && (
        <div className="space-y-3 mb-5">
          <div className="text-xs uppercase tracking-widest text-stone-500">Valores</div>
          {selecionadas.map((k) => (
            <div key={k} className="flex items-center gap-3">
              <span className="w-24 text-sm">{FORMAS.find((f) => f.key === k)?.label}</span>
              <input
                type="number"
                value={valores[k] ?? 0}
                onChange={(e) => setValor(k, Number(e.target.value))}
                step="0.01"
                className="input-pdv flex-1 tabular"
                style={{ fontFamily: "var(--font-mono)" }}
              />
            </div>
          ))}
          {Math.abs(faltante) > 0.05 && (
            <div className="text-xs text-[#E5304A]">
              {faltante > 0 ? `Faltam ${formatBRL(faltante)}` : `Excede ${formatBRL(-faltante)}`}
            </div>
          )}
        </div>
      )}

      {selecionadas.includes("credito") && (
        <Field label="Parcelas">
          <select
            value={parcelas}
            onChange={(e) => setParcelas(Number(e.target.value))}
            className="input-pdv"
          >
            {[1, 2, 3, 4, 5, 6, 10, 12].map((n) => (
              <option key={n} value={n}>
                {n}x
              </option>
            ))}
          </select>
        </Field>
      )}

      {selecionadas.includes("dinheiro") && (
        <div className="space-y-3 mt-3">
          <Field label="Valor recebido">
            <input
              type="number"
              step="0.01"
              value={recebido}
              onChange={(e) => setRecebido(Number(e.target.value))}
              className="input-pdv tabular"
              style={{ fontFamily: "var(--font-mono)" }}
            />
          </Field>
          {troco > 0 && (
            <div
              className="rounded-xl p-3 flex items-center justify-between"
              style={{ background: "rgba(0,166,86,0.1)" }}
            >
              <span className="text-sm font-semibold" style={{ color: "#00A656" }}>
                Troco
              </span>
              <span
                className="tabular"
                style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 24, color: "#00A656" }}
              >
                {formatBRL(troco)}
              </span>
            </div>
          )}
        </div>
      )}

      {selecionadas.includes("pix") && chavePix && (
        <div className="mt-3 rounded-xl bg-stone-50 p-3">
          <div className="text-xs uppercase tracking-widest text-stone-500 mb-1">Chave Pix</div>
          <div className="text-sm font-semibold break-all" style={{ fontFamily: "var(--font-mono)" }}>
            {chavePix}
          </div>
        </div>
      )}

      <button
        onClick={confirmar}
        className="mt-6 w-full h-14 rounded-xl bg-[#0B0B0F] text-white font-bold text-base active:scale-[0.98]"
      >
        Confirmar pagamento
      </button>
    </ModalShell>
  );
}

function DescontoModal({
  subtotal,
  atual,
  onClose,
  onApply,
}: {
  subtotal: number;
  atual: number;
  onClose: () => void;
  onApply: (valor: number) => void;
}) {
  const [tipo, setTipo] = useState<"valor" | "percentual">("valor");
  const [valor, setValor] = useState<number>(atual);
  const final = tipo === "valor" ? valor : +((subtotal * valor) / 100).toFixed(2);

  return (
    <ModalShell title="Aplicar desconto" onClose={onClose}>
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setTipo("valor")}
          className="flex-1 h-12 rounded-xl font-semibold"
          style={tipo === "valor" ? { background: "#0B0B0F", color: "#fff" } : { background: "#F5F4F0" }}
        >
          Valor (R$)
        </button>
        <button
          onClick={() => setTipo("percentual")}
          className="flex-1 h-12 rounded-xl font-semibold"
          style={tipo === "percentual" ? { background: "#0B0B0F", color: "#fff" } : { background: "#F5F4F0" }}
        >
          Percentual (%)
        </button>
      </div>
      <Field label={tipo === "valor" ? "Valor do desconto" : "Percentual"}>
        <input
          type="number"
          step="0.01"
          value={valor}
          onChange={(e) => setValor(Number(e.target.value))}
          className="input-pdv tabular"
          style={{ fontFamily: "var(--font-mono)" }}
        />
      </Field>
      <div className="mt-3 text-sm text-stone-600">
        Desconto aplicado: <strong className="text-[#FF5A1F]">{formatBRL(final)}</strong>
      </div>
      <div className="flex gap-2 mt-6">
        <button
          onClick={() => onApply(0)}
          className="flex-1 h-12 rounded-xl bg-stone-100 font-semibold"
        >
          Remover
        </button>
        <button
          onClick={() => onApply(final)}
          className="flex-1 h-12 rounded-xl bg-[#FF5A1F] text-white font-bold"
        >
          Aplicar
        </button>
      </div>
    </ModalShell>
  );
}

function CaixaModal({
  tenantId,
  userId,
  onClose,
}: {
  tenantId: string;
  userId: string;
  onClose: () => void;
}) {
  const [tipo, setTipo] = useState<"sangria" | "suprimento">("sangria");
  const [valor, setValor] = useState<number>(0);
  const [motivo, setMotivo] = useState("");

  const salvar = async () => {
    if (valor <= 0) return toast.error("Informe um valor válido");
    const { error } = await tq(tenantId).insert("movimentacoes_caixa", {
      tipo,
      valor,
      motivo: motivo || null,
      usuario_id: userId,
    });
    if (error) return toast.error("Erro ao registrar");
    toast.success(`${tipo === "sangria" ? "Sangria" : "Suprimento"} registrado`);
    onClose();
  };

  return (
    <ModalShell title="Movimentação de caixa" onClose={onClose}>
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setTipo("sangria")}
          className="flex-1 h-12 rounded-xl font-semibold"
          style={tipo === "sangria" ? { background: "#E5304A", color: "#fff" } : { background: "#F5F4F0" }}
        >
          Sangria
        </button>
        <button
          onClick={() => setTipo("suprimento")}
          className="flex-1 h-12 rounded-xl font-semibold"
          style={tipo === "suprimento" ? { background: "#00A656", color: "#fff" } : { background: "#F5F4F0" }}
        >
          Suprimento
        </button>
      </div>
      <Field label="Valor">
        <input
          type="number"
          step="0.01"
          value={valor}
          onChange={(e) => setValor(Number(e.target.value))}
          className="input-pdv tabular"
          style={{ fontFamily: "var(--font-mono)" }}
        />
      </Field>
      <div className="mt-3">
        <Field label="Motivo">
          <textarea
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            rows={3}
            className="input-pdv resize-none"
            placeholder="Ex.: Pagamento de fornecedor"
          />
        </Field>
      </div>
      <button
        onClick={salvar}
        className="mt-6 w-full h-14 rounded-xl bg-[#0B0B0F] text-white font-bold"
      >
        Registrar
      </button>
    </ModalShell>
  );
}

type PedidoHist = {
  id: string;
  numero: number;
  cliente_nome: string | null;
  mesa_numero: string | null;
  modo: string | null;
  total: number;
  forma_pagamento: string | null;
  criado_em: string;
  comanda_id: string | null;
};

type ComandaFechadaHist = {
  id: string;
  mesa_numero: string;
  total: number;
  pessoas: number;
  aberta_em: string;
  fechada_em: string | null;
};

type ItemHist = { id: string; nome: string; quantidade: number; preco_unitario: number; subtotal: number; observacao: string | null };
type MovHist = { id: string; tipo: string; valor: number; motivo: string | null; criado_em: string };

function HistoricoDrawer({ tenantId, onClose }: { tenantId: string; onClose: () => void }) {
  const [tab, setTab] = useState<"pedidos" | "mesas">("pedidos");
  const [pedidos, setPedidos] = useState<PedidoHist[] | null>(null);
  const [comandas, setComandas] = useState<ComandaFechadaHist[] | null>(null);
  const [expandido, setExpandido] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const inicio = new Date();
      inicio.setHours(0, 0, 0, 0);
      const [pRes, cRes] = await Promise.all([
        tq(tenantId)
          .select("pedidos", "id,numero,cliente_nome,mesa_numero,modo,total,forma_pagamento,criado_em,comanda_id")
          .gte("criado_em", inicio.toISOString())
          .order("criado_em", { ascending: false }),
        tq(tenantId)
          .select("comandas_mesa", "id,mesa_numero,total,pessoas,aberta_em,fechada_em")
          .eq("status", "fechada")
          .gte("fechada_em", inicio.toISOString())
          .order("fechada_em", { ascending: false }),
      ]);
      setPedidos((pRes.data as PedidoHist[]) ?? []);
      setComandas((cRes.data as ComandaFechadaHist[]) ?? []);
    })();
  }, [tenantId]);

  return (
    <div className="fixed inset-0 z-50 flex bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div
        className="ml-auto h-full w-full max-w-md bg-white shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: "rgba(11,11,15,0.06)" }}>
          <div>
            <h3 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 20 }}>
              Histórico do dia
            </h3>
            <p className="text-xs text-stone-500">
              {tab === "pedidos" ? `${pedidos?.length ?? 0} pedidos` : `${comandas?.length ?? 0} mesas fechadas`}
            </p>
          </div>
          <button
            onClick={onClose}
            className="h-10 w-10 rounded-xl hover:bg-stone-100 flex items-center justify-center"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-4 pt-3 flex gap-2">
          {(["pedidos", "mesas"] as const).map((t) => (
            <button
              key={t}
              onClick={() => { setTab(t); setExpandido(null); }}
              className="flex-1 h-10 rounded-xl text-sm font-semibold transition-colors"
              style={{
                background: tab === t ? "#0B0B0F" : "#F5F2EC",
                color: tab === t ? "#FBF8F4" : "#0B0B0F",
              }}
            >
              {t === "pedidos" ? "Pedidos" : "Mesas fechadas"}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {tab === "pedidos" ? (
            pedidos === null ? (
              <p className="text-sm text-stone-400 p-4">Carregando…</p>
            ) : pedidos.length === 0 ? (
              <p className="text-sm text-stone-400 p-4 text-center">Nenhum pedido hoje</p>
            ) : (
              pedidos.map((p) => (
                <PedidoHistCard key={p.id} pedido={p} tenantId={tenantId} expandido={expandido === p.id} onToggle={() => setExpandido(expandido === p.id ? null : p.id)} />
              ))
            )
          ) : comandas === null ? (
            <p className="text-sm text-stone-400 p-4">Carregando…</p>
          ) : comandas.length === 0 ? (
            <p className="text-sm text-stone-400 p-4 text-center">Nenhuma mesa fechada hoje</p>
          ) : (
            comandas.map((c) => (
              <ComandaHistCard key={c.id} comanda={c} tenantId={tenantId} expandido={expandido === c.id} onToggle={() => setExpandido(expandido === c.id ? null : c.id)} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function PedidoHistCard({ pedido, tenantId, expandido, onToggle }: { pedido: PedidoHist; tenantId: string; expandido: boolean; onToggle: () => void }) {
  const [itens, setItens] = useState<ItemHist[] | null>(null);
  useEffect(() => {
    if (!expandido || itens) return;
    (async () => {
      const { data } = await tq(tenantId)
        .select("itens_pedido", "id,nome,quantidade,preco_unitario,subtotal,observacao")
        .eq("pedido_id", pedido.id);
      setItens((data as ItemHist[]) ?? []);
    })();
  }, [expandido, itens, pedido.id, tenantId]);

  return (
    <div className="rounded-2xl bg-stone-50 overflow-hidden">
      <button onClick={onToggle} className="w-full p-4 text-left hover:bg-stone-100 transition-colors">
        <div className="flex items-start justify-between">
          <div>
            <div className="font-bold" style={{ fontFamily: "var(--font-mono)", fontSize: 14 }}>
              #{String(pedido.numero).padStart(4, "0")}
            </div>
            <div className="text-sm font-semibold mt-0.5">
              {pedido.cliente_nome ?? (pedido.mesa_numero ? `Mesa ${pedido.mesa_numero}` : "—")}
            </div>
            <div className="text-xs text-stone-500 mt-0.5">
              {new Date(pedido.criado_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
              {" · "}{pedido.modo ?? "—"}{" · "}{pedido.forma_pagamento ?? "—"}
            </div>
          </div>
          <div className="tabular font-bold" style={{ fontFamily: "var(--font-display)", fontSize: 18 }}>
            {formatBRL(pedido.total)}
          </div>
        </div>
      </button>
      {expandido && (
        <div className="px-4 pb-4 border-t pt-3 space-y-2" style={{ borderColor: "rgba(11,11,15,0.06)" }}>
          {itens === null ? (
            <p className="text-xs text-stone-400">Carregando itens…</p>
          ) : itens.length === 0 ? (
            <p className="text-xs text-stone-400">Sem itens</p>
          ) : (
            itens.map((i) => (
              <div key={i.id} className="flex items-start justify-between text-sm">
                <div className="flex-1">
                  <div><span className="font-semibold" style={{ fontFamily: "var(--font-mono)" }}>{i.quantidade}x</span> {i.nome}</div>
                  {i.observacao && <div className="text-xs text-stone-500 mt-0.5">{i.observacao}</div>}
                </div>
                <div className="tabular font-semibold ml-3" style={{ fontFamily: "var(--font-mono)" }}>{formatBRL(i.subtotal)}</div>
              </div>
            ))
          )}
          <Link
            to="/comprovante/$pedidoId"
            params={{ pedidoId: pedido.id }}
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-orange-600 hover:underline"
          >
            <Printer size={12} /> Ver comprovante
          </Link>
        </div>
      )}
    </div>
  );
}

function ComandaHistCard({ comanda, tenantId, expandido, onToggle }: { comanda: ComandaFechadaHist; tenantId: string; expandido: boolean; onToggle: () => void }) {
  const [pedidos, setPedidos] = useState<(PedidoHist & { itens?: ItemHist[] })[] | null>(null);
  const [movs, setMovs] = useState<MovHist[] | null>(null);

  useEffect(() => {
    if (!expandido || pedidos) return;
    (async () => {
      const [pRes, mRes] = await Promise.all([
        tq(tenantId)
          .select("pedidos", "id,numero,cliente_nome,mesa_numero,modo,total,forma_pagamento,criado_em,comanda_id")
          .eq("comanda_id", comanda.id)
          .order("criado_em", { ascending: true }),
        tq(tenantId)
          .select("movimentacoes_caixa", "id,tipo,valor,motivo,criado_em")
          .eq("comanda_id", comanda.id)
          .order("criado_em", { ascending: true }),
      ]);
      const lista = (pRes.data as PedidoHist[]) ?? [];
      const ids = lista.map((p) => p.id);
      let itensMap: Record<string, ItemHist[]> = {};
      if (ids.length > 0) {
        const { data: itensData } = await tq(tenantId)
          .select("itens_pedido", "id,pedido_id,nome,quantidade,preco_unitario,subtotal,observacao")
          .in("pedido_id", ids);
        for (const it of ((itensData as (ItemHist & { pedido_id: string })[]) ?? [])) {
          (itensMap[it.pedido_id] ||= []).push(it);
        }
      }
      setPedidos(lista.map((p) => ({ ...p, itens: itensMap[p.id] ?? [] })));
      setMovs((mRes.data as MovHist[]) ?? []);
    })();
  }, [expandido, pedidos, comanda.id, tenantId]);

  const duracaoMin = comanda.fechada_em
    ? Math.max(1, Math.round((new Date(comanda.fechada_em).getTime() - new Date(comanda.aberta_em).getTime()) / 60000))
    : null;

  return (
    <div className="rounded-2xl bg-stone-50 overflow-hidden">
      <button onClick={onToggle} className="w-full p-4 text-left hover:bg-stone-100 transition-colors">
        <div className="flex items-start justify-between">
          <div>
            <div className="font-bold" style={{ fontFamily: "var(--font-display)", fontSize: 16 }}>
              Mesa {comanda.mesa_numero}
            </div>
            <div className="text-xs text-stone-500 mt-0.5">
              {comanda.pessoas} {comanda.pessoas === 1 ? "pessoa" : "pessoas"}
              {duracaoMin ? ` · ${duracaoMin} min` : ""}
              {comanda.fechada_em ? ` · ${new Date(comanda.fechada_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : ""}
            </div>
          </div>
          <div className="tabular font-bold" style={{ fontFamily: "var(--font-display)", fontSize: 18 }}>
            {formatBRL(comanda.total)}
          </div>
        </div>
      </button>
      {expandido && (
        <div className="px-4 pb-4 border-t pt-3 space-y-4" style={{ borderColor: "rgba(11,11,15,0.06)" }}>
          {pedidos === null ? (
            <p className="text-xs text-stone-400">Carregando detalhes…</p>
          ) : (
            <>
              <div className="space-y-3">
                {pedidos.length === 0 && <p className="text-xs text-stone-400">Sem pedidos vinculados</p>}
                {pedidos.map((p) => (
                  <div key={p.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-stone-500">
                      <span style={{ fontFamily: "var(--font-mono)" }}>
                        #{String(p.numero).padStart(4, "0")} · {new Date(p.criado_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                      <Link
                        to="/comprovante/$pedidoId"
                        params={{ pedidoId: p.id }}
                        className="inline-flex items-center gap-1 font-semibold text-orange-600 hover:underline"
                      >
                        <Printer size={11} /> Comprovante
                      </Link>
                    </div>
                    {(p.itens ?? []).map((i) => (
                      <div key={i.id} className="flex items-start justify-between text-sm">
                        <div className="flex-1">
                          <div><span className="font-semibold" style={{ fontFamily: "var(--font-mono)" }}>{i.quantidade}x</span> {i.nome}</div>
                          {i.observacao && <div className="text-xs text-stone-500 mt-0.5">{i.observacao}</div>}
                        </div>
                        <div className="tabular font-semibold ml-3" style={{ fontFamily: "var(--font-mono)" }}>{formatBRL(i.subtotal)}</div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              {movs && movs.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">Pagamentos</div>
                  {movs.map((m) => (
                    <div key={m.id} className="flex items-start justify-between text-sm">
                      <div className="flex-1 text-stone-700">{m.motivo ?? m.tipo}</div>
                      <div className="tabular font-semibold ml-3" style={{ fontFamily: "var(--font-mono)" }}>{formatBRL(Number(m.valor))}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: "rgba(11,11,15,0.06)" }}>
                <span className="text-sm font-semibold">Total da mesa</span>
                <span className="tabular font-bold" style={{ fontFamily: "var(--font-display)", fontSize: 18 }}>
                  {formatBRL(comanda.total)}
                </span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- Mesas Abertas (Etapa 4) ---------- */

type ComandaAberta = {
  id: string;
  mesa_numero: string;
  total: number;
  aberta_em: string;
};

type PedidoComanda = {
  id: string;
  numero: number;
  status: string;
  total: number;
};

function MesasAbertasDrawer({
  tenantId,
  userId,
  chavePix,
  mesaInicial,
  onClose,
}: {
  tenantId: string;
  userId: string;
  chavePix: string | null;
  mesaInicial?: string | null;
  onClose: () => void;
}) {
  const [mesas, setMesas] = useState<ComandaAberta[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [selecionada, setSelecionada] = useState<ComandaAberta | null>(null);
  const [pedidos, setPedidos] = useState<PedidoComanda[]>([]);
  const [showPag, setShowPag] = useState(false);

  const carregar = async () => {
    setCarregando(true);
    const { data } = await tq(tenantId)
      .select("comandas_mesa", "id,mesa_numero,total,aberta_em")
      .eq("status", "aberta")
      .order("aberta_em", { ascending: true });
    setMesas((data as ComandaAberta[]) ?? []);
    setCarregando(false);
  };

  useEffect(() => {
    carregar();
    const ch = supabase
      .channel("pdv-mesas-abertas")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "comandas_mesa", filter: `tenant_id=eq.${tenantId}` },
        () => carregar(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId]);

  const abrirDetalhe = async (m: ComandaAberta) => {
    setSelecionada(m);
    const { data } = await supabase
      .from("pedidos")
      .select("id,numero,status,total")
      .eq("comanda_id", m.id)
      .order("criado_em", { ascending: true });
    setPedidos((data as PedidoComanda[]) ?? []);
  };

  // Auto-seleciona a mesa quando vier de "Cobrar / fechar mesa N"
  useEffect(() => {
    if (!mesaInicial || mesas.length === 0 || selecionada) return;
    const alvo = mesas.find((m) => String(m.mesa_numero).trim() === mesaInicial.trim());
    if (alvo) abrirDetalhe(alvo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mesaInicial, mesas]);

  const cobrar = async (resumo: string, pags: Pagamento[]) => {
    if (!selecionada) return;
    try {
      // Finaliza pedidos da comanda
      await supabase
        .from("pedidos")
        .update({ status: "finalizado", forma_pagamento: resumo })
        .eq("comanda_id", selecionada.id)
        .not("status", "in", "(finalizado,cancelado)");

      // Movimentações de caixa
      await tq(tenantId).insert(
        "movimentacoes_caixa",
        pags.map((p) => ({
          tipo: "entrada",
          valor: p.valor,
          motivo: `Mesa ${selecionada.mesa_numero} · ${p.forma}`,
          usuario_id: userId,
          comanda_id: selecionada.id,
        })),
      );

      // Fecha comanda (com validações)
      const { fecharComanda } = await import("@/lib/comandas");
      await fecharComanda(selecionada.id, userId);

      toast.success(`Mesa ${selecionada.mesa_numero} fechada`);
      setShowPag(false);
      setSelecionada(null);
      await carregar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao fechar mesa");
    }
  };

  const minutosAberta = (iso: string) =>
    Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));

  const fmtTempo = (m: number) =>
    m < 60 ? `${m}min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;

  return (
    <div className="fixed inset-0 z-40 bg-black/40 flex justify-end" onClick={onClose}>
      <div
        className="w-full max-w-md h-full bg-white shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "rgba(11,11,15,0.06)" }}>
          <div>
            <h3 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 18 }}>
              {selecionada ? `Mesa ${selecionada.mesa_numero}` : "Mesas abertas"}
            </h3>
            <p className="text-xs text-stone-500">
              {selecionada
                ? `${pedidos.length} pedido(s) · ${fmtTempo(minutosAberta(selecionada.aberta_em))} aberta`
                : `${mesas.length} mesa(s) com comanda aberta`}
            </p>
          </div>
          <button
            onClick={selecionada ? () => setSelecionada(null) : onClose}
            className="h-10 w-10 rounded-xl hover:bg-stone-100 flex items-center justify-center"
            aria-label="Fechar"
          >
            {selecionada ? <ArrowLeft size={18} /> : <X size={18} />}
          </button>
        </div>

        {/* Lista */}
        {!selecionada && (
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {carregando ? (
              <p className="text-center text-sm text-stone-400 py-8">Carregando…</p>
            ) : mesas.length === 0 ? (
              <p className="text-center text-sm text-stone-400 py-8">
                Nenhuma mesa aberta no momento
              </p>
            ) : (
              mesas.map((m) => (
                <button
                  key={m.id}
                  onClick={() => abrirDetalhe(m)}
                  className="w-full bg-stone-50 hover:bg-stone-100 transition-colors rounded-2xl p-4 text-left flex items-center gap-3 active:scale-[0.99]"
                >
                  <div
                    className="h-12 w-12 rounded-xl flex items-center justify-center text-white font-bold tabular shrink-0"
                    style={{ background: "#FF5A1F", fontFamily: "var(--font-display)" }}
                  >
                    {m.mesa_numero}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold">Mesa {m.mesa_numero}</div>
                    <div className="text-xs text-stone-500 inline-flex items-center gap-1 mt-0.5">
                      <Clock size={12} />
                      {fmtTempo(minutosAberta(m.aberta_em))} aberta
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className="font-bold tabular"
                      style={{ fontFamily: "var(--font-mono)", fontSize: 15 }}
                    >
                      {formatBRL(Number(m.total))}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {/* Detalhe da mesa */}
        {selecionada && (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {pedidos.length === 0 ? (
                <p className="text-center text-sm text-stone-400 py-8">Nenhum pedido</p>
              ) : (
                pedidos.map((p) => (
                  <div
                    key={p.id}
                    className="bg-stone-50 rounded-xl p-3 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-semibold" style={{ fontFamily: "var(--font-mono)" }}>
                        #{String(p.numero).padStart(4, "0")}
                      </div>
                      <div className="text-xs text-stone-500 capitalize">{p.status}</div>
                    </div>
                    <div
                      className="font-bold tabular"
                      style={{ fontFamily: "var(--font-mono)" }}
                    >
                      {formatBRL(Number(p.total))}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-4 border-t bg-white" style={{ borderColor: "rgba(11,11,15,0.06)" }}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs uppercase tracking-widest text-stone-500">Total</span>
                <span
                  className="font-bold tabular"
                  style={{ fontFamily: "var(--font-mono)", fontSize: 22 }}
                >
                  {formatBRL(Number(selecionada.total))}
                </span>
              </div>
              <button
                onClick={() => setShowPag(true)}
                disabled={Number(selecionada.total) <= 0}
                className="w-full h-14 rounded-xl bg-[#0B0B0F] text-white font-bold text-base active:scale-[0.98] transition-transform disabled:opacity-50"
              >
                Cobrar mesa
              </button>
            </div>
          </>
        )}

        {showPag && selecionada && (
          <PagamentoModal
            total={Number(selecionada.total)}
            chavePix={chavePix}
            onClose={() => setShowPag(false)}
            onConfirm={async (resumo, pags) => {
              await cobrar(resumo, pags);
            }}
          />
        )}
      </div>
    </div>
  );
}


function DividirModal({ total, onClose }: { total: number; onClose: () => void }) {
  const [n, setN] = useState(2);
  const porPessoa = n > 0 ? total / n : 0;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(11,11,15,0.5)" }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white rounded-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 20 }}>
            Dividir conta
          </h3>
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-md hover:bg-stone-100 flex items-center justify-center text-stone-500"
            aria-label="Fechar"
          >
            <X size={16} />
          </button>
        </div>
        <p className="text-xs uppercase tracking-widest text-stone-500 mb-1">Total da comanda</p>
        <p
          className="tabular mb-5"
          style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 24 }}
        >
          {formatBRL(total)}
        </p>
        <p className="text-xs uppercase tracking-widest text-stone-500 mb-2">Pessoas</p>
        <div className="flex items-center justify-center gap-4 mb-5">
          <button
            onClick={() => setN((v) => Math.max(1, v - 1))}
            className="h-12 w-12 rounded-full border border-stone-200 flex items-center justify-center text-stone-700 active:scale-[0.95]"
            aria-label="Menos"
          >
            <Minus size={18} />
          </button>
          <span
            className="tabular text-center"
            style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 40, minWidth: 64 }}
          >
            {n}
          </span>
          <button
            onClick={() => setN((v) => Math.min(50, v + 1))}
            className="h-12 w-12 rounded-full border border-stone-200 flex items-center justify-center text-stone-700 active:scale-[0.95]"
            aria-label="Mais"
          >
            <Plus size={18} />
          </button>
        </div>
        <div className="rounded-xl bg-stone-50 px-4 py-3 flex items-center justify-between">
          <span className="text-sm text-stone-600">Cada um paga</span>
          <span
            className="tabular"
            style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 22, color: "#FF5A1F" }}
          >
            {formatBRL(porPessoa)}
          </span>
        </div>
        <button
          onClick={onClose}
          className="w-full h-12 rounded-xl text-white font-bold text-sm mt-5"
          style={{ background: "#0B0B0F" }}
        >
          Fechar
        </button>
      </div>
    </div>
  );
}
