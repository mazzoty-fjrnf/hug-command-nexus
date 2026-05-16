import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, Clock, Soup, PackageCheck, Bike, Star, WifiOff, Ban } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatBRL } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { BotaoWhatsApp } from "@/components/cardapio/BotaoWhatsApp";
import { mensagemPedido } from "@/lib/whatsapp";

export const Route = createFileRoute("/acompanhar/$pedidoId")({
  component: AcompanharPedido,
  head: () => ({
    meta: [
      { title: "Acompanhar pedido — Comanda" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1" },
    ],
  }),
});

type Pedido = {
  id: string;
  numero: number;
  status: string;
  modo: string;
  total: number;
  cliente_nome: string | null;
  tenant_id: string;
  criado_em: string;
};

const ETAPAS_RETIRADA = [
  { key: "novo", label: "Recebido", icon: Check },
  { key: "preparo", label: "Em preparo", icon: Soup },
  { key: "pronto", label: "Pronto para retirada", icon: PackageCheck },
];

const ETAPAS_DELIVERY = [
  { key: "novo", label: "Recebido", icon: Check },
  { key: "preparo", label: "Em preparo", icon: Soup },
  { key: "pronto", label: "Saiu para entrega", icon: Bike },
];

function AcompanharPedido() {
  const { pedidoId } = Route.useParams();
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [tenantSlug, setTenantSlug] = useState<string | null>(null);
  const [tenantWhatsapp, setTenantWhatsapp] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tempoEstimado, setTempoEstimado] = useState(25);
  const [now, setNow] = useState<number>(0);
  const [estrelas, setEstrelas] = useState(0);
  const [comentario, setComentario] = useState("");
  const [avaliado, setAvaliado] = useState(false);
  const [online, setOnline] = useState<boolean>(typeof navigator === "undefined" ? true : navigator.onLine);
  const [reconectando, setReconectando] = useState(false);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Online/offline listener
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  // Fetch + polling fallback (RLS bloqueia SELECT anônimo direto, usa RPC)
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function fetchPedido(initial: boolean) {
      try {
        const { data, error } = await supabase.rpc("get_pedido_publico" as never, { _id: pedidoId } as never);
        if (cancelled) return;
        if (error) throw error;
        const row = Array.isArray(data) ? (data[0] as Pedido | undefined) : (data as Pedido | undefined);
        if (row) {
          setPedido(row);
          if (initial) {
            const { data: cfg } = await supabase
              .from("configuracoes")
              .select("tempo_estimado_minutos,tempo_rush_adicional,modo_rush_ativo")
              .eq("tenant_id", row.tenant_id)
              .maybeSingle();
            if (cfg && !cancelled) {
              setTempoEstimado((cfg.tempo_estimado_minutos as number) + (cfg.modo_rush_ativo ? (cfg.tempo_rush_adicional as number) : 0));
            }
            const { data: t } = await supabase
              .from("tenants")
              .select("slug,whatsapp")
              .eq("id", row.tenant_id)
              .maybeSingle();
            if (t && !cancelled) {
              setTenantSlug((t as { slug: string }).slug);
              setTenantWhatsapp(((t as unknown as { whatsapp: string | null }).whatsapp) ?? null);
            }
          }
        } else if (initial) {
          setPedido(null);
        }
        setReconectando(false);
      } catch {
        if (!cancelled) setReconectando(true);
      } finally {
        if (initial && !cancelled) setLoading(false);
      }
      if (!cancelled) {
        timer = setTimeout(() => fetchPedido(false), 4000);
      }
    }

    fetchPedido(true);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [pedidoId]);

  async function enviarAvaliacao() {
    if (!pedido || estrelas === 0) return;
    const { error } = await supabase.from("avaliacoes").insert({
      tenant_id: pedido.tenant_id,
      pedido_id: pedido.id,
      estrelas,
      comentario: comentario || null,
    });
    if (error) { toast.error("Erro ao salvar avaliação"); return; }
    setAvaliado(true);
    toast.success("Obrigado pelo feedback!");
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-canvas p-4 space-y-4">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </main>
    );
  }

  if (!pedido) {
    return (
      <main className="min-h-screen bg-canvas flex items-center justify-center px-6 text-center">
        <div>
          <h1 className="font-display text-2xl">Pedido não encontrado</h1>
          <Link to="/" className="text-brasa underline mt-3 inline-block">Voltar</Link>
        </div>
      </main>
    );
  }

  const criadoMs = new Date(pedido.criado_em).getTime();
  const previstoMs = criadoMs + tempoEstimado * 60_000;
  const restanteSeg = Math.max(0, Math.floor((previstoMs - now) / 1000));
  const min = String(Math.floor(restanteSeg / 60)).padStart(2, "0");
  const sec = String(restanteSeg % 60).padStart(2, "0");

  const isDelivery = pedido.modo === "delivery";
  const ETAPAS = isDelivery ? ETAPAS_DELIVERY : ETAPAS_RETIRADA;
  const statusIndex = ETAPAS.findIndex((e) =>
    pedido.status === "novo" ? e.key === "novo"
      : pedido.status === "preparo" ? e.key === "preparo"
      : pedido.status === "pronto" || pedido.status === "entregue" || pedido.status === "finalizado" ? e.key === "pronto"
      : false
  );
  const isFinalizado = pedido.status === "finalizado" || pedido.status === "entregue";
  const isCancelado = pedido.status === "cancelado";

  return (
    <main className="min-h-screen bg-canvas pb-12">
      <div className="mx-auto max-w-md px-4 pt-6 space-y-5">
        {(!online || reconectando) && !isCancelado && (
          <div className="bg-warning/15 text-warning-foreground rounded-2xl px-4 py-3 flex items-center gap-2.5 text-sm">
            <WifiOff className="w-4 h-4 text-warning" />
            <span>{!online ? "Sem conexão · " : ""}Tentando reconectar…</span>
          </div>
        )}

        <div className="text-center">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Pedido</p>
          <h1 className="font-display text-3xl font-mono">#{String(pedido.numero).padStart(4, "0")}</h1>
          {pedido.cliente_nome && <p className="text-sm text-muted-foreground mt-1">{pedido.cliente_nome}</p>}
        </div>

        {isCancelado && (
          <div className="bg-error/10 border border-error/30 rounded-2xl p-6 text-center space-y-2">
            <div className="w-14 h-14 mx-auto rounded-full bg-error/15 flex items-center justify-center">
              <Ban className="w-7 h-7 text-error" />
            </div>
            <h2 className="font-display font-extrabold text-xl text-error">Pedido cancelado</h2>
            <p className="text-sm text-muted-foreground">Este pedido foi cancelado e não será preparado. Procure um(a) atendente em caso de dúvida.</p>
          </div>
        )}

        {!isFinalizado && !isCancelado && (
          <div className="bg-white rounded-2xl shadow-warm-sm p-6 text-center">
            <p className="text-xs uppercase tracking-wider text-muted-foreground flex items-center justify-center gap-1.5">
              <Clock className="w-3.5 h-3.5" /> Tempo estimado
            </p>
            <p className="font-display text-5xl font-mono mt-2 tabular-nums">{min}:{sec}</p>
          </div>
        )}

        {!isCancelado && (
        <div className="bg-white rounded-2xl shadow-warm-sm p-5">
          <div className="space-y-5">
            {ETAPAS.map((etapa, idx) => {
              const Icon = etapa.icon;
              const ativo = idx <= statusIndex;
              const atual = idx === statusIndex && !isFinalizado;
              return (
                <div key={etapa.key} className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${ativo ? "bg-brasa text-white" : "bg-canvas text-muted-foreground"} ${atual ? "ring-4 ring-brasa/20" : ""}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1">
                    <p className={`font-medium ${ativo ? "text-foreground" : "text-muted-foreground"}`}>{etapa.label}</p>
                  </div>
                  {ativo && <Check className="w-4 h-4 text-success" />}
                </div>
              );
            })}
          </div>
        </div>
        )}

        <div className="bg-white rounded-2xl shadow-warm-sm p-5 flex justify-between items-center">
          <span className="text-sm text-muted-foreground">Total</span>
          <span className="font-mono text-lg">{formatBRL(Number(pedido.total))}</span>
        </div>

        {tenantWhatsapp && (pedido.modo === "delivery" || pedido.modo === "retirada") && (
          <BotaoWhatsApp
            numero={tenantWhatsapp}
            mensagem={mensagemPedido({
              numero: pedido.numero,
              total: Number(pedido.total),
              modo: pedido.modo,
            })}
            variante="inline"
            label="Falar com o restaurante"
          />
        )}

        {isFinalizado && !avaliado && (
          <div className="bg-white rounded-2xl shadow-warm-sm p-5 space-y-4">
            <div className="text-center">
              <h2 className="font-display text-xl">Como foi seu pedido?</h2>
              <p className="text-sm text-muted-foreground">Sua opinião nos ajuda a melhorar</p>
            </div>
            <div className="flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} onClick={() => setEstrelas(n)} className="p-1 active:scale-90 transition-transform">
                  <Star className={`w-9 h-9 ${n <= estrelas ? "fill-warning text-warning" : "text-muted-foreground"}`} />
                </button>
              ))}
            </div>
            <Textarea placeholder="Comentário (opcional)" value={comentario} onChange={(e) => setComentario(e.target.value)} rows={3} />
            <Button onClick={enviarAvaliacao} disabled={estrelas === 0} className="w-full bg-brasa hover:bg-brasa/90 text-white rounded-xl h-12">
              Enviar avaliação
            </Button>
          </div>
        )}

        {avaliado && (
          <div className="bg-success/10 text-success rounded-2xl p-5 text-center font-medium">
            Obrigado pela avaliação!
          </div>
        )}

        <div className="text-center pt-4">
          {tenantSlug ? (
            <Link to="/$slug" params={{ slug: tenantSlug }} className="text-sm text-muted-foreground underline">
              Voltar ao cardápio
            </Link>
          ) : (
            <Link to="/" className="text-sm text-muted-foreground underline">Voltar</Link>
          )}
        </div>
      </div>
    </main>
  );
}
