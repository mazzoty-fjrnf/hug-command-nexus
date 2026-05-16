import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  ArrowLeft,
  Plus,
  Users,
  CheckCheck,
  Send,
  Minus,
  Search,
  StickyNote,
  Receipt,
  Lock,
  X,
  Trash2,
} from "lucide-react";
import { formatBRL } from "@/lib/format";
import { abrirComanda, onPedidoCriado, fecharComanda } from "@/lib/comandas";
import {
  carregarComandaCompleta,
  pedirConta,
  atualizarPessoasComanda,
} from "@/lib/garcom-mesas";
import { EmptyState } from "@/components/EmptyState";
import {
  HEX,
  fmtTime,
  normalize,
  type Sessao,
  type Categoria,
  type Produto,
  type Mesa,
  type ItemCarrinho,
  type ComandaAtual,
} from "./types";
import { ComandaAtualBlock } from "./ComandaAtualBlock";
import { ResumoPedidoSheet, ObservacaoDialog } from "./ResumoPedidoSheet";
import { AbrirMesaDialog } from "./AbrirMesaDialog";

export function TelaComanda({
  sessao,
  mesa,
  onVoltar,
  onMesaFechada,
}: {
  sessao: Sessao;
  mesa: Mesa;
  onVoltar: () => void;
  onMesaFechada: () => void;
}) {
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [loadingProds, setLoadingProds] = useState(true);
  const [catAtiva, setCatAtiva] = useState<string | "todas">("todas");
  const [busca, setBusca] = useState("");
  const [buscaDeb, setBuscaDeb] = useState("");
  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [comanda, setComanda] = useState<ComandaAtual | null>(null);
  const [abrirOpen, setAbrirOpen] = useState(mesa.status === "livre");
  const [resumoOpen, setResumoOpen] = useState(false);
  const [obsItem, setObsItem] = useState<ItemCarrinho | null>(null);
  const [pessoasOpen, setPessoasOpen] = useState(false);
  const [fechando, setFechando] = useState(false);

  // debounce busca
  useEffect(() => {
    const t = setTimeout(() => setBuscaDeb(busca), 200);
    return () => clearTimeout(t);
  }, [busca]);

  // carregar produtos + categorias
  useEffect(() => {
    (async () => {
      setLoadingProds(true);
      const [{ data: cats }, { data: prods }] = await Promise.all([
        supabase
          .from("categorias")
          .select("id,nome,ordem")
          .eq("tenant_id", sessao.tenantId)
          .eq("ativo", true)
          .order("ordem"),
        supabase
          .from("produtos")
          .select("id,nome,descricao,preco,categoria_id")
          .eq("tenant_id", sessao.tenantId)
          .eq("ativo", true)
          .order("nome"),
      ]);
      setCategorias((cats as Categoria[]) ?? []);
      setProdutos((prods as Produto[]) ?? []);
      setLoadingProds(false);
    })();
  }, [sessao.tenantId]);

  // carregar comanda existente
  const recarregarComanda = async () => {
    const c = await carregarComandaCompleta(sessao.tenantId, String(mesa.numero));
    setComanda(c);
  };
  useEffect(() => {
    if (mesa.status !== "livre") recarregarComanda();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mesa.numero]);

  const produtosFiltrados = useMemo(() => {
    const q = normalize(buscaDeb).trim();
    return produtos.filter((p) => {
      if (catAtiva !== "todas" && p.categoria_id !== catAtiva) return false;
      if (!q) return true;
      return normalize(p.nome).includes(q) || normalize(p.descricao ?? "").includes(q);
    });
  }, [produtos, catAtiva, buscaDeb]);

  const totalItens = carrinho.reduce((s, i) => s + i.quantidade, 0);
  const totalValor = carrinho.reduce((s, i) => s + i.preco * i.quantidade, 0);

  const adicionar = (p: Produto) => {
    setCarrinho((prev) => {
      const ex = prev.find((i) => i.produto_id === p.id && !i.observacao);
      if (ex) {
        return prev.map((i) =>
          i.uid === ex.uid ? { ...i, quantidade: i.quantidade + 1 } : i,
        );
      }
      return [
        ...prev,
        {
          uid:
            typeof crypto !== "undefined" && crypto.randomUUID
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random()}`,
          produto_id: p.id,
          nome: p.nome,
          preco: p.preco,
          quantidade: 1,
        },
      ];
    });
  };

  const alterarQtd = (uid: string, d: number) =>
    setCarrinho((prev) =>
      prev
        .map((i) => (i.uid === uid ? { ...i, quantidade: i.quantidade + d } : i))
        .filter((i) => i.quantidade > 0),
    );

  const removerItem = (uid: string) =>
    setCarrinho((prev) => prev.filter((i) => i.uid !== uid));

  const salvarObs = (obs: string) => {
    if (!obsItem) return;
    setCarrinho((prev) =>
      prev.map((i) => (i.uid === obsItem.uid ? { ...i, observacao: obs || undefined } : i)),
    );
    setObsItem(null);
  };

  const enviar = async () => {
    if (carrinho.length === 0) return;
    setEnviando(true);
    try {
      const { data: numRpc, error: errNum } = await supabase.rpc(
        "proximo_numero_pedido" as never,
        { _tenant: sessao.tenantId } as never,
      );
      if (errNum || numRpc == null) {
        toast.error("Não foi possível gerar o número do pedido");
        return;
      }
      const numero = Number(numRpc);
      const total = totalValor;

      let comandaId: string;
      try {
        const c = await abrirComanda(sessao.tenantId, String(mesa.numero), sessao.userId);
        comandaId = c.id;
      } catch {
        toast.error("Não foi possível abrir a comanda da mesa");
        return;
      }

      const pessoasAtual = comanda?.pessoas ?? 1;

      const { data: pedido, error } = await supabase
        .from("pedidos")
        .insert({
          tenant_id: sessao.tenantId,
          numero,
          modo: "mesa",
          status: "novo",
          origem: "garcom",
          mesa_numero: String(mesa.numero),
          comanda_id: comandaId,
          cliente_nome: `Mesa ${mesa.numero}`,
          observacoes: null,
          pessoas: pessoasAtual,
          total,
          desconto: 0,
        })
        .select("id,numero")
        .single();

      if (error || !pedido) {
        toast.error("Erro ao enviar pedido");
        return;
      }

      await supabase.from("itens_pedido").insert(
        carrinho.map((i) => ({
          pedido_id: pedido.id,
          tenant_id: sessao.tenantId,
          produto_id: i.produto_id,
          nome: i.nome,
          quantidade: i.quantidade,
          preco_unitario: i.preco,
          subtotal: i.preco * i.quantidade,
          observacao: i.observacao ?? null,
        })),
      );

      await onPedidoCriado({ comandaId, total });

      toast.success(
        <span className="inline-flex items-center gap-2">
          <CheckCheck size={16} style={{ color: HEX.limao }} />
          Pedido #{numero} enviado pra cozinha
        </span>,
        { duration: 1800 },
      );
      setCarrinho([]);
      setResumoOpen(false);
      await recarregarComanda();
    } finally {
      setEnviando(false);
    }
  };

  const handlePedirConta = async () => {
    if (!comanda) return;
    await pedirConta(comanda.id);
    toast.success("Conta pedida — cozinha avisada");
    await recarregarComanda();
  };

  const handleFecharMesa = async () => {
    if (!comanda) return;
    if (!confirm(`Fechar mesa ${mesa.numero}? Esta ação não pode ser desfeita.`)) return;
    setFechando(true);
    try {
      await fecharComanda(comanda.id, sessao.userId);
      toast.success(`Mesa ${mesa.numero} fechada`);
      onMesaFechada();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao fechar mesa");
    } finally {
      setFechando(false);
    }
  };

  const handleAbrirMesa = async (pessoas: number) => {
    try {
      const c = await abrirComanda(sessao.tenantId, String(mesa.numero), sessao.userId);
      await atualizarPessoasComanda(c.id, pessoas);
      setAbrirOpen(false);
      await recarregarComanda();
    } catch {
      toast.error("Não foi possível abrir a comanda");
    }
  };

  const pessoas = comanda?.pessoas ?? 2;

  return (
    <>
      <header
        className="sticky top-0 z-20 px-4 pt-[env(safe-area-inset-top)] pb-3 bg-white border-b"
        style={{ borderColor: "rgba(11,11,15,0.06)" }}
      >
        <div className="flex items-center gap-3 pt-3">
          <button
            onClick={onVoltar}
            className="h-11 w-11 -ml-2 rounded-xl flex items-center justify-center active:scale-[0.97]"
            aria-label="Voltar"
          >
            <ArrowLeft size={22} />
          </button>
          <div className="flex-1 min-w-0">
            <h1 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 20 }}>
              Mesa {mesa.numero}
            </h1>
            <p className="text-xs text-stone-400">
              {comanda ? (
                <>
                  {pessoas} pessoa{pessoas !== 1 ? "s" : ""} · aberta há {fmtTime(
                    Math.max(0, Math.floor((Date.now() - new Date(comanda.aberta_em).getTime()) / 60000)),
                  )}
                </>
              ) : (
                "Nova comanda"
              )}
            </p>
          </div>
          <button
            onClick={() => comanda && setPessoasOpen(true)}
            disabled={!comanda}
            className="h-11 px-3 rounded-xl flex items-center gap-2 active:scale-[0.97] disabled:opacity-50"
            style={{ background: "#F5F2EC" }}
            aria-label="Editar pessoas"
          >
            <Users size={16} />
            <span className="font-bold tabular-nums text-sm">{pessoas}</span>
          </button>
        </div>
      </header>

      {/* Comanda atual */}
      {comanda && <ComandaAtualBlock comanda={comanda} />}

      {/* Ações de fechamento */}
      {comanda && (
        <div className="px-4 pt-3 flex gap-2">
          <button
            onClick={handlePedirConta}
            className="flex-1 h-11 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.97]"
            style={{ background: "#FFF7E0", color: "#7A5A00" }}
          >
            <Receipt size={16} />
            Pedir conta
          </button>
          <button
            onClick={handleFecharMesa}
            disabled={fechando}
            className="flex-1 h-11 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.97] disabled:opacity-60"
            style={{ background: HEX.inverse, color: "white" }}
          >
            <Lock size={16} />
            Fechar mesa
          </button>
        </div>
      )}

      {/* Busca */}
      <div className="px-4 pt-3">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar produto…"
            className="w-full h-11 pl-10 pr-10 rounded-xl text-sm focus:outline-none focus:ring-2"
            style={{ background: "white", border: "1px solid rgba(11,11,15,0.08)" }}
          />
          {busca && (
            <button
              onClick={() => setBusca("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full flex items-center justify-center text-stone-400"
              aria-label="Limpar busca"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Categorias */}
      <div className="px-4 pt-3 pb-2 overflow-x-auto">
        <div className="flex gap-2 min-w-min">
          <CatChip label="Todos" ativo={catAtiva === "todas"} onClick={() => setCatAtiva("todas")} />
          {categorias.map((c) => (
            <CatChip key={c.id} label={c.nome} ativo={catAtiva === c.id} onClick={() => setCatAtiva(c.id)} />
          ))}
        </div>
      </div>

      {/* Produtos */}
      <div className="px-4 pt-2 pb-40 space-y-2">
        {loadingProds ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 rounded-2xl animate-pulse" style={{ background: "#EFEAE0" }} />
          ))
        ) : produtosFiltrados.length === 0 ? (
          <EmptyState
            icon={Search}
            title="Nenhum produto encontrado"
            description={buscaDeb ? `Sem resultados para "${buscaDeb}"` : "Sem produtos nesta categoria"}
          />
        ) : (
          produtosFiltrados.map((p) => (
            <div key={p.id} className="bg-white rounded-2xl p-3 flex items-center gap-3" style={{ borderRadius: 14 }}>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate" style={{ fontSize: 15 }}>{p.nome}</div>
                {p.descricao && (
                  <p className="text-xs text-stone-500 line-clamp-2 mt-0.5">{p.descricao}</p>
                )}
                <div className="mt-1 font-bold tabular-nums" style={{ fontFamily: "var(--font-mono)", fontSize: 14 }}>
                  {formatBRL(p.preco)}
                </div>
              </div>
              <button
                onClick={() => adicionar(p)}
                className="h-12 w-12 rounded-full flex items-center justify-center text-white shrink-0 active:scale-[0.94] transition-transform"
                style={{ background: HEX.brasa, boxShadow: "0 6px 14px -4px rgba(255,90,31,0.5)" }}
                aria-label={`Adicionar ${p.nome}`}
              >
                <Plus size={22} strokeWidth={2.5} />
              </button>
            </div>
          ))
        )}
      </div>

      {/* Carrinho expandido (lista) — mostra antes de enviar */}
      {carrinho.length > 0 && (
        <div className="fixed left-3 right-3 z-30" style={{ bottom: "calc(env(safe-area-inset-bottom) + 12px)" }}>
          <div
            className="p-2 pl-4"
            style={{ background: HEX.inverse, color: "white", borderRadius: 18, boxShadow: "0 14px 40px -10px rgba(0,0,0,0.45)" }}
          >
            <div className="max-h-48 overflow-y-auto pr-2 mb-2 space-y-1">
              {carrinho.map((i) => (
                <div key={i.uid} className="flex items-center gap-2 text-sm">
                  <span className="tabular-nums font-bold w-6 text-center">{i.quantidade}</span>
                  <div className="flex-1 min-w-0">
                    <div className="truncate">{i.nome}</div>
                    {i.observacao && <div className="text-[10px] text-stone-400 italic truncate">{i.observacao}</div>}
                  </div>
                  <button onClick={() => setObsItem(i)} className="h-7 w-7 rounded-full flex items-center justify-center" aria-label="Observação">
                    <StickyNote size={13} />
                  </button>
                  <button onClick={() => alterarQtd(i.uid, -1)} className="h-7 w-7 rounded-full flex items-center justify-center" style={{ background: "rgba(255,255,255,0.08)" }} aria-label="Diminuir">
                    <Minus size={12} />
                  </button>
                  <button onClick={() => alterarQtd(i.uid, +1)} className="h-7 w-7 rounded-full flex items-center justify-center" style={{ background: "rgba(255,255,255,0.08)" }} aria-label="Aumentar">
                    <Plus size={12} />
                  </button>
                  <button onClick={() => removerItem(i.uid)} className="h-7 w-7 rounded-full flex items-center justify-center text-red-300" aria-label="Remover">
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-[11px] uppercase tracking-wider text-stone-400">
                  {totalItens} {totalItens === 1 ? "item" : "itens"}
                </div>
                <div className="font-bold tabular-nums" style={{ fontFamily: "var(--font-mono)", fontSize: 16 }}>
                  {formatBRL(totalValor)}
                </div>
              </div>
              <button
                onClick={() => setResumoOpen(true)}
                disabled={enviando}
                className="h-12 px-5 rounded-2xl font-bold text-sm flex items-center gap-2 active:scale-[0.97] disabled:opacity-60"
                style={{ background: HEX.limao, color: HEX.inverse }}
              >
                <Send size={16} />
                Revisar e enviar
              </button>
            </div>
          </div>
        </div>
      )}

      <AbrirMesaDialog
        numero={mesa.numero}
        open={abrirOpen}
        onClose={() => {
          setAbrirOpen(false);
          if (!comanda) onVoltar();
        }}
        onConfirmar={handleAbrirMesa}
      />

      <PessoasDialog
        open={pessoasOpen}
        atual={pessoas}
        onClose={() => setPessoasOpen(false)}
        onSalvar={async (n) => {
          if (comanda) {
            await atualizarPessoasComanda(comanda.id, n);
            await recarregarComanda();
          }
          setPessoasOpen(false);
        }}
      />

      <ResumoPedidoSheet
        open={resumoOpen}
        onClose={() => setResumoOpen(false)}
        onConfirmar={enviar}
        carrinho={carrinho}
        total={totalValor}
        mesaNumero={mesa.numero}
        pessoas={pessoas}
        enviando={enviando}
      />

      {obsItem && (
        <ObservacaoDialog
          open
          itemNome={obsItem.nome}
          initialValue={obsItem.observacao ?? ""}
          onClose={() => setObsItem(null)}
          onSalvar={salvarObs}
        />
      )}
    </>
  );
}

function CatChip({ label, ativo, onClick }: { label: string; ativo: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="px-4 h-10 rounded-full text-sm font-semibold whitespace-nowrap transition-all active:scale-[0.97]"
      style={{
        background: ativo ? HEX.brasa : "white",
        color: ativo ? "white" : HEX.inverse,
        border: ativo ? "none" : "1px solid rgba(11,11,15,0.08)",
      }}
    >
      {label}
    </button>
  );
}

function PessoasDialog({
  open,
  atual,
  onClose,
  onSalvar,
}: {
  open: boolean;
  atual: number;
  onClose: () => void;
  onSalvar: (n: number) => void;
}) {
  const [n, setN] = useState(atual);
  useEffect(() => {
    if (open) setN(atual);
  }, [open, atual]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" style={{ background: "rgba(11,11,15,0.5)" }} onClick={onClose}>
      <div
        className="w-full sm:w-[380px] bg-white p-6 rounded-t-3xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 24px)" }}
      >
        <h3 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 20 }}>Pessoas na mesa</h3>
        <div className="flex items-center justify-center gap-4 my-6">
          <button onClick={() => setN((v) => Math.max(1, v - 1))} className="h-14 w-14 rounded-full font-bold text-2xl active:scale-[0.95]" style={{ background: "#F5F2EC" }}>−</button>
          <span className="tabular-nums" style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 48, minWidth: 80, textAlign: "center" }}>{n}</span>
          <button onClick={() => setN((v) => Math.min(50, v + 1))} className="h-14 w-14 rounded-full font-bold text-2xl active:scale-[0.95]" style={{ background: "#F5F2EC" }}>+</button>
        </div>
        <button
          onClick={() => onSalvar(n)}
          className="w-full h-14 rounded-2xl font-bold text-base"
          style={{ background: HEX.brasa, color: "white" }}
        >
          Salvar
        </button>
      </div>
    </div>
  );
}
