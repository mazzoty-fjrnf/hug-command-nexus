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
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useMemo, useState } from "react";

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
const MESA = "1";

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

const fluxo: Atalho[] = [
  {
    passo: 1,
    titulo: "Cliente · Cardápio da mesa",
    descricao:
      "Abre o cardápio da mesa 1 como se tivesse escaneado o QR. Monte o carrinho e envie o pedido.",
    to: "/$slug/mesa/$numero",
    params: { slug: SLUG, numero: MESA },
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
  return (
    <main className="min-h-screen bg-canvas px-6 py-12">
      <div className="mx-auto max-w-4xl">
        <header className="mb-10">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Restaurante demo · mesa {MESA}
          </p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            Fluxo completo de teste
          </h1>
          <p className="mt-3 max-w-2xl text-base text-muted-foreground">
            Cliente abre o cardápio → cozinha vê no KDS → garçom entrega →
            comanda fechada → pagamento registrado. Siga os passos abaixo na
            ordem.
          </p>

          <div className="mt-6 rounded-2xl bg-surface p-5 shadow-sm">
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
            <p className="mt-2 text-xs text-muted-foreground">
              Use a mesma conta para abrir KDS, garçom, PDV e admin sem precisar
              relogar entre as etapas.
            </p>
          </div>
        </header>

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
