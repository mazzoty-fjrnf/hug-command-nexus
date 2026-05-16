import { createFileRoute, Link } from "@tanstack/react-router";
import { ChefHat, ClipboardList, LayoutDashboard, QrCode, Utensils } from "lucide-react";

export const Route = createFileRoute("/demo")({
  head: () => ({
    meta: [
      { title: "Demo · Comanda" },
      { name: "description", content: "Atalhos rápidos para todas as áreas do restaurante demo." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DemoHubPage,
});

type Atalho = {
  titulo: string;
  descricao: string;
  to: string;
  search?: Record<string, string>;
  icon: React.ComponentType<{ className?: string }>;
  destaque?: boolean;
};

const atalhos: Atalho[] = [
  {
    titulo: "Admin",
    descricao: "Painel de gestão, cardápio, equipe e relatórios.",
    to: "/demo/admin/login",
    icon: LayoutDashboard,
    destaque: true,
  },
  {
    titulo: "Garçom",
    descricao: "Mesas, comandas e pedidos no salão.",
    to: "/demo/garcom",
    icon: ClipboardList,
  },
  {
    titulo: "PDV / Caixa",
    descricao: "Lançamento de pedidos no balcão e fechamento.",
    to: "/demo/pdv",
    icon: Utensils,
  },
  {
    titulo: "KDS · Cozinha",
    descricao: "Tela de produção por estação.",
    to: "/demo/kds",
    icon: ChefHat,
  },
  {
    titulo: "Cardápio do cliente",
    descricao: "Menu público acessado via QR Code da mesa.",
    to: "/",
    search: { tenant: "demo" },
    icon: QrCode,
  },
];

function DemoHubPage() {
  return (
    <main className="min-h-screen bg-canvas px-6 py-16">
      <div className="mx-auto max-w-3xl">
        <header className="mb-10">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Restaurante demo
          </p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            Atalhos da demo
          </h1>
          <p className="mt-3 max-w-xl text-base text-muted-foreground">
            Escolha uma área para abrir. O login do admin usa{" "}
            <span className="font-mono">admin@default.app</span>.
          </p>
        </header>

        <ul className="grid gap-4 sm:grid-cols-2">
          {atalhos.map((a) => {
            const Icon = a.icon;
            return (
              <li key={a.titulo}>
                <Link
                  to={a.to}
                  search={a.search as never}
                  className={`group flex h-full items-start gap-4 rounded-2xl bg-surface p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${
                    a.destaque ? "ring-1 ring-primary/30" : ""
                  }`}
                >
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                      a.destaque
                        ? "bg-primary text-primary-foreground"
                        : "bg-canvas text-foreground"
                    }`}
                  >
                    <Icon className="h-6 w-6" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-bold text-foreground">
                      {a.titulo}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">{a.descricao}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
