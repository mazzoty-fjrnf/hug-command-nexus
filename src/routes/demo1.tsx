import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ChefHat,
  ClipboardList,
  LayoutDashboard,
  QrCode,
  Receipt,
  Utensils,
  Users,
  ArrowRight,
  Copy,
  ExternalLink,
  Zap,
  Check,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { simularPedidoCompleto } from "@/lib/demo-seed.functions";
import {
  getPedidoTimeline,
  type TimelineEvento,
} from "@/lib/demo-timeline.functions";
import { reiniciarDemo } from "@/lib/demo-reset.functions";

export const Route = createFileRoute("/demo1")({
  head: () => ({
    meta: [
      { title: "Demo 1 · Fluxo completo · Comanda" },
      {
        name: "description",
        content: "Hub de testes do fluxo cliente → cozinha → garçom → caixa.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Demo1Page,
});

const SLUG = "demo";
const MESAS_DISPONIVEIS = Array.from({ length: 12 }, (_, i) => String(i + 1));

type Atalho = {
  passo: number;
  titulo: string;
  descricao: string;
  to: string;
  params?: Record<string, string>;
  search?: Record<string, string>;
  icon: React.ComponentType<{ className?: string }>;
  papel?: string;
  publico?: boolean;
};

function buildFluxo(mesa: string): Atalho[] {
  return [
    {
      passo: 1,
      titulo: `Cliente · Cardápio da mesa ${mesa}`,
      descricao:
        "Abre o cardápio como se tivesse escaneado o QR. Monte o carrinho e envie o pedido.",
      to: "/$slug/mesa/$numero",
      params: { slug: SLUG, numero: mesa },
      icon: QrCode,
      publico: true,
    },
    {
      passo: 2,
      titulo: "Cozinha · KDS",
      descricao:
        "O pedido cai aqui em tempo real. Marque os itens como prontos por estação.",
      to: "/$slug/kds",
      params: { slug: SLUG },
      icon: ChefHat,
      papel: "cozinha / admin",
    },
    {
      passo: 3,
      titulo: "Garçom · Salão",
      descricao:
        "Veja chamadas de mesa, leve o pedido pronto e peça a conta pelo app do garçom.",
      to: "/$slug/garcom",
      params: { slug: SLUG },
      icon: ClipboardList,
      papel: "garçom / admin",
    },
    {
      passo: 4,
      titulo: "Admin · Pedidos / Comandas",
      descricao:
        "Acompanhe o kanban de pedidos, feche a comanda da mesa e veja o histórico.",
      to: "/$slug/admin/pedidos",
      params: { slug: SLUG },
      icon: LayoutDashboard,
      papel: "admin",
    },
    {
      passo: 5,
      titulo: "PDV · Caixa",
      descricao:
        "Registre o pagamento (dinheiro, PIX, cartão) e finalize a venda.",
      to: "/$slug/pdv",
      params: { slug: SLUG },
      icon: Receipt,
      papel: "caixa / admin",
    },
  ];
}

const extras: Atalho[] = [
  {
    passo: 0,
    titulo: "Cardápio público (sem mesa)",
    descricao: "Modo balcão/delivery do tenant demo.",
    to: "/$slug",
    params: { slug: SLUG },
    icon: Utensils,
    publico: true,
  },
  {
    passo: 0,
    titulo: "Admin · Início",
    descricao: "Dashboard administrativo completo.",
    to: "/$slug/admin",
    params: { slug: SLUG },
    icon: LayoutDashboard,
    papel: "admin",
  },
  {
    passo: 0,
    titulo: "Admin · Mesas",
    descricao: "Configuração de mesas e QR Codes.",
    to: "/$slug/admin/mesas",
    params: { slug: SLUG },
    icon: Users,
    papel: "admin",
  },
];

function Demo1Page() {
  const [mesa, setMesa] = useState("1");
  const [copiado, setCopiado] = useState(false);
  const [simLoading, setSimLoading] = useState(false);
  const [simErro, setSimErro] = useState<string | null>(null);
  const [simResultado, setSimResultado] = useState<{
    pedidoId: string;
    numero: number;
    mesa: string;
    total: number;
    itens: number;
  } | null>(null);
  const [timeline, setTimeline] = useState<TimelineEvento[] | null>(null);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  const navigate = useNavigate();
  const simular = useServerFn(simularPedidoCompleto);
  const carregarTimeline = useServerFn(getPedidoTimeline);
  const resetar = useServerFn(reiniciarDemo);

  const reiniciar = async () => {
    if (
      !confirm(
        "Limpar todos os pedidos, comandas e pagamentos do tenant demo?",
      )
    )
      return;
    setResetLoading(true);
    setResetMsg(null);
    try {
      await resetar({ data: undefined });
      // limpa estado da sessão
      setSimResultado(null);
      setSimErro(null);
      setTimeline(null);
      setMesa("1");
      setCopiado(false);
      setResetMsg("Demo zerada. Pronto para começar.");
      // volta para /demo1 (sem reload)
      navigate({ to: "/demo1" });
      setTimeout(() => setResetMsg(null), 2400);
    } catch (e) {
      setResetMsg(e instanceof Error ? e.message : "Falha ao reiniciar");
    } finally {
      setResetLoading(false);
    }
  };

  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  const urlCliente = `${origin}/${SLUG}/mesa/${mesa}`;
  const fluxo = useMemo(() => buildFluxo(mesa), [mesa]);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(urlCliente);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1600);
    } catch {
      /* noop */
    }
  };

  const rodarSimulacao = async () => {
    setSimLoading(true);
    setSimErro(null);
    setSimResultado(null);
    setTimeline(null);
    try {
      const r = await simular({ data: { mesaNumero: mesa } });
      setSimResultado({
        pedidoId: r.pedidoId,
        numero: r.numero,
        mesa: r.mesa,
        total: r.total,
        itens: r.itens,
      });
      setTimelineLoading(true);
      try {
        const t = await carregarTimeline({ data: { pedidoId: r.pedidoId } });
        setTimeline(t.eventos);
      } finally {
        setTimelineLoading(false);
      }
    } catch (e) {
      setSimErro(e instanceof Error ? e.message : "Falha na simulação");
    } finally {
      setSimLoading(false);
    }
  };

  const recarregarTimeline = async () => {
    if (!simResultado) return;
    setTimelineLoading(true);
    try {
      const t = await carregarTimeline({
        data: { pedidoId: simResultado.pedidoId },
      });
      setTimeline(t.eventos);
    } finally {
      setTimelineLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-canvas px-6 py-12">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
              Restaurante demo · mesa {mesa}
            </p>
            <h1 className="font-display text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
              Fluxo completo de teste
            </h1>
            <p className="mt-3 max-w-2xl text-base text-muted-foreground">
              Cliente abre o cardápio → cozinha vê no KDS → garçom entrega →
              comanda fechada → pagamento registrado.
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={reiniciar}
              disabled={resetLoading}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-canvas px-4 font-display text-sm font-bold text-foreground shadow-sm transition-transform active:scale-[0.97] disabled:opacity-60"
            >
              {resetLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RotateCcw className="h-4 w-4" />
              )}
              {resetLoading ? "Reiniciando…" : "Reiniciar demo"}
            </button>
            {resetMsg && (
              <span className="font-mono text-xs text-muted-foreground">
                {resetMsg}
              </span>
            )}
          </div>
        </header>

        {/* Simulador cliente: mesa + QR + link */}
        <section className="mb-8 rounded-2xl bg-surface p-6 shadow-sm">
          <div className="grid gap-6 sm:grid-cols-[auto_1fr]">
            <div className="flex flex-col items-center gap-2">
              <div className="rounded-xl bg-white p-3 shadow-sm">
                <QRCodeSVG
                  value={urlCliente}
                  size={160}
                  level="M"
                  marginSize={0}
                  fgColor="#0B0B0F"
                />
              </div>
              <p className="font-mono text-xs text-muted-foreground">
                Aponte a câmera do celular
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <div>
                <label className="font-display text-sm font-bold text-foreground">
                  Mesa de teste
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {MESAS_DISPONIVEIS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setMesa(n)}
                      className={`h-11 w-11 rounded-xl font-mono text-sm font-bold transition-all ${
                        mesa === n
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "bg-canvas text-foreground hover:bg-canvas/70"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="font-display text-sm font-bold text-foreground">
                  Link do cardápio
                </p>
                <div className="mt-2 flex items-center gap-2 rounded-xl bg-canvas px-3 py-2 font-mono text-xs text-foreground">
                  <span className="truncate">{urlCliente}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Link
                    to="/$slug/mesa/$numero"
                    params={{ slug: SLUG, numero: mesa }}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 font-display text-sm font-bold text-primary-foreground shadow-sm transition-transform active:scale-[0.97]"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Abrir cardápio
                  </Link>
                  <a
                    href={urlCliente}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-canvas px-4 font-display text-sm font-bold text-foreground transition-transform active:scale-[0.97]"
                  >
                    Nova aba
                  </a>
                  <button
                    type="button"
                    onClick={copiar}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-canvas px-4 font-display text-sm font-bold text-foreground transition-transform active:scale-[0.97]"
                  >
                    <Copy className="h-4 w-4" />
                    {copiado ? "Copiado" : "Copiar"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Simulação em 1 clique */}
        <section className="mb-8 rounded-2xl bg-[#0B0B0F] p-6 text-[#FBF8F4] shadow-md">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#C7F23B]">
                Atalho de teste
              </p>
              <h2 className="mt-1 font-display text-xl font-bold">
                Gerar pedido completo em 1 clique
              </h2>
              <p className="mt-1 text-sm text-[#FBF8F4]/70">
                Cria pedido na mesa {mesa} com 3 itens aleatórios, percorre
                novo → preparo → pronto → finalizado, fecha a comanda e
                registra pagamento em PIX.
              </p>
            </div>
            <button
              type="button"
              onClick={rodarSimulacao}
              disabled={simLoading}
              className="inline-flex h-14 items-center justify-center gap-2 rounded-xl bg-primary px-6 font-display text-base font-bold text-primary-foreground shadow-sm transition-transform active:scale-[0.97] disabled:opacity-60"
            >
              {simLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Zap className="h-5 w-5" />
              )}
              {simLoading ? "Simulando…" : "Simular fluxo completo"}
            </button>
          </div>

          {simErro && (
            <p className="mt-4 rounded-xl bg-[#E5304A]/20 px-4 py-3 font-mono text-sm text-[#FBF8F4]">
              Erro: {simErro}
            </p>
          )}

          {simResultado && (
            <div className="mt-4 rounded-xl bg-[#FBF8F4]/5 p-4">
              <div className="flex items-center gap-2 font-display text-sm font-bold text-[#C7F23B]">
                <Check className="h-4 w-4" />
                Pedido #{simResultado.numero} simulado · mesa{" "}
                {simResultado.mesa} · {simResultado.itens} itens · R${" "}
                {simResultado.total
                  .toFixed(2)
                  .replace(".", ",")
                  .replace(/\B(?=(\d{3})+(?!\d))/g, ".")}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  to="/$slug/kds"
                  params={{ slug: SLUG }}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-3 font-display text-sm font-bold text-primary-foreground"
                >
                  Ver no KDS <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/$slug/admin/pedidos"
                  params={{ slug: SLUG }}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#FBF8F4]/10 px-3 font-display text-sm font-bold text-[#FBF8F4]"
                >
                  Pedidos no admin
                </Link>
                <Link
                  to="/$slug/admin"
                  params={{ slug: SLUG }}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#FBF8F4]/10 px-3 font-display text-sm font-bold text-[#FBF8F4]"
                >
                  Dashboard
                </Link>
              </div>
            </div>
          )}
        </section>

        {/* Timeline do pedido simulado */}
        {simResultado && (
          <section className="mb-8 rounded-2xl bg-surface p-6 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
                  Relatório · pedido #{simResultado.numero}
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-foreground">
                  Linha do tempo do pedido
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Cada etapa registrada com horário, do envio ao pagamento.
                </p>
              </div>
              <button
                type="button"
                onClick={recarregarTimeline}
                disabled={timelineLoading}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-canvas px-3 font-display text-sm font-bold text-foreground transition-transform active:scale-[0.97] disabled:opacity-60"
              >
                {timelineLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                Atualizar
              </button>
            </div>

            {timeline && timeline.length > 0 ? (
              <ol className="mt-6 space-y-0">
                {timeline.map((ev, i) => (
                  <TimelineLinha
                    key={ev.chave}
                    ev={ev}
                    ultimo={i === timeline.length - 1}
                  />
                ))}
              </ol>
            ) : (
              <p className="mt-6 font-mono text-sm text-muted-foreground">
                {timelineLoading ? "Carregando eventos…" : "Sem eventos ainda."}
              </p>
            )}
          </section>
        )}

        <div className="mb-8 rounded-2xl bg-surface p-5 shadow-sm">
          <p className="font-display text-sm font-bold text-foreground">
            Login das áreas internas (uma vez só, fica salvo na sessão)
          </p>
          <div className="mt-2 grid gap-1 font-mono text-sm text-foreground">
            <span>
              e-mail: <strong>admin@default.app</strong>
            </span>
            <span>
              tenant: <strong>demo</strong>
            </span>
          </div>
        </div>

        <ol className="space-y-3">
          {fluxo.map((a) => (
            <li key={a.titulo}>
              <AtalhoCard atalho={a} />
            </li>
          ))}
        </ol>

        <section className="mt-10">
          <h2 className="mb-3 font-display text-lg font-bold text-foreground">
            Outros atalhos
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {extras.map((a) => (
              <li key={a.titulo}>
                <AtalhoCard atalho={a} compact />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}

function AtalhoCard({ atalho, compact }: { atalho: Atalho; compact?: boolean }) {
  const Icon = atalho.icon;
  return (
    <Link
      to={atalho.to}
      params={atalho.params as never}
      search={atalho.search as never}
      className="group flex items-start gap-4 rounded-2xl bg-surface p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
    >
      {atalho.passo > 0 && !compact && (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-sm font-bold text-primary-foreground">
          {atalho.passo}
        </span>
      )}
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-canvas text-foreground`}
      >
        <Icon className="h-6 w-6" />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-base font-bold text-foreground">
          {atalho.titulo}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">{atalho.descricao}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          {atalho.publico && (
            <span className="rounded-full bg-[var(--success,#00A656)]/10 px-2 py-0.5 font-mono text-[var(--success,#00A656)]">
              público
            </span>
          )}
          {atalho.papel && (
            <span className="rounded-full bg-canvas px-2 py-0.5 font-mono text-muted-foreground">
              login: {atalho.papel}
            </span>
          )}
        </div>
      </div>
      <ArrowRight className="mt-2 h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1" />
    </Link>
  );
}

function TimelineLinha({
  ev,
  ultimo,
}: {
  ev: TimelineEvento;
  ultimo: boolean;
}) {
  const d = new Date(ev.ts);
  const hora = d.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const data = d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  });
  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      {!ultimo && (
        <span
          aria-hidden
          className="absolute left-[11px] top-6 h-full w-px bg-canvas"
        />
      )}
      <span className="relative z-10 mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary">
        <Check className="h-3.5 w-3.5 text-primary-foreground" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 className="font-display text-base font-bold text-foreground">
            {ev.rotulo}
          </h3>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {data} · {hora}
          </span>
        </div>
        <p className="mt-0.5 text-sm text-muted-foreground">{ev.descricao}</p>
      </div>
    </li>
  );
}
