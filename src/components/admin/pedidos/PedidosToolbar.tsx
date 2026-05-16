import { Search, Calendar, Filter, Bike } from "lucide-react";

export type View = "kanban" | "table";
export type QuickFilter = "todos" | "atrasados" | "aguardando_pgto";

export function PedidosToolbar({
  query,
  setQuery,
  view,
  setView,
  quickFilter,
  setQuickFilter,
  atrasadosCount = 0,
  prontosCount = 0,
}: {
  query: string;
  setQuery: (v: string) => void;
  view: View;
  setView: (v: View) => void;
  quickFilter: QuickFilter;
  setQuickFilter: (q: QuickFilter) => void;
  total?: number;
  atrasadosCount?: number;
  prontosCount?: number;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* View switch ghost */}
      <div role="tablist" aria-label="Visualização" className="inline-flex items-center gap-1 pr-1">
        <GhostTab active={view === "kanban"} onClick={() => setView("kanban")}>Kanban</GhostTab>
        <GhostTab active={view === "table"} onClick={() => setView("table")}>Tabela</GhostTab>
      </div>

      {/* Busca pill */}
      <div className="relative flex-1 min-w-[220px] max-w-[420px]">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-fg-3" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar pedido, mesa, cliente…"
          aria-label="Buscar pedidos"
          className="w-full h-11 pl-10 pr-4 rounded-full bg-surface border border-border-subtle text-sm placeholder:text-fg-3 focus:outline-none focus:border-brasa focus:ring-2 focus:ring-brasa/15 transition-colors"
        />
      </div>

      {/* Pills de filtros (visual — sem submenu ainda) */}
      <PillBtn icon={<Calendar className="w-4 h-4" />}>Hoje</PillBtn>
      <PillBtn icon={<Filter className="w-4 h-4" />}>Todos status</PillBtn>
      <PillBtn icon={<Bike className="w-4 h-4" />}>Todos modos</PillBtn>

      <div className="ml-auto flex items-center gap-2">
        <QuickChip
          active={quickFilter === "atrasados"}
          onClick={() => setQuickFilter(quickFilter === "atrasados" ? "todos" : "atrasados")}
          count={atrasadosCount}
          tone="danger"
        >
          Atrasados
        </QuickChip>
        <QuickChip
          active={quickFilter === "aguardando_pgto"}
          onClick={() => setQuickFilter(quickFilter === "aguardando_pgto" ? "todos" : "aguardando_pgto")}
          count={prontosCount}
          tone="success"
        >
          Prontos p/ entrega
        </QuickChip>
      </div>
    </div>
  );
}

function GhostTab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={[
        "h-11 px-3 text-sm font-semibold transition-colors",
        active ? "text-brasa" : "text-fg-3 hover:text-fg-1",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function PillBtn({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      type="button"
      className="h-11 px-4 inline-flex items-center gap-2 rounded-full bg-surface border border-border-subtle text-sm font-medium text-fg-2 hover:border-tinta-900/30 transition-colors"
    >
      {icon}
      {children}
    </button>
  );
}

function QuickChip({
  active,
  onClick,
  count,
  tone,
  children,
}: {
  active: boolean;
  onClick: () => void;
  count: number;
  tone: "danger" | "success";
  children: React.ReactNode;
}) {
  const dotBg = tone === "danger" ? "bg-danger-600" : "bg-success-600";
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "h-11 pl-4 pr-2 inline-flex items-center gap-2 rounded-full border text-sm font-semibold transition-colors",
        active
          ? "bg-tinta-900 text-tinta-25 border-tinta-900"
          : "bg-surface text-fg-1 border-border-subtle hover:border-tinta-900/30",
      ].join(" ")}
    >
      {children}
      <span className={`inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-bold text-white ${dotBg}`}>
        {count}
      </span>
    </button>
  );
}
