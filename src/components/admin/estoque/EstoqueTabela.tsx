import { Plus, Minus, MoreHorizontal, ArchiveRestore, RefreshCw, AlertTriangle, Pencil, Archive } from "lucide-react";
import type { EstoqueItem, TipoMovimentacao, StatusEstoque } from "@/modules/estoque/types/estoque.types";
import { calcularStatus, statusLabel, CATEGORIA_LABEL, UNIDADE_LABEL } from "@/modules/estoque/types/estoque.types";
import { useMemo } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

export function EstoqueTabela({
  itens,
  onSelect,
  onMovimentar,
  onArquivar,
  onRestaurar,
}: {
  itens: EstoqueItem[];
  onSelect: (item: EstoqueItem) => void;
  onMovimentar: (item: EstoqueItem, tipo: TipoMovimentacao) => void;
  onArquivar: (item: EstoqueItem) => void;
  onRestaurar: (item: EstoqueItem) => void;
}) {
  if (itens.length === 0) {
    return (
      <div className="bg-surface rounded-2xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
        Nenhum item encontrado.
      </div>
    );
  }
  return (
    <div className="bg-surface rounded-2xl shadow-warm-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs uppercase tracking-wider text-muted-foreground border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-medium w-20">Código</th>
              <th className="text-left px-4 py-3 font-medium">Item</th>
              <th className="text-left px-4 py-3 font-medium w-20">Un</th>
              <th className="text-right px-4 py-3 font-medium w-24">Atual</th>
              <th className="text-right px-4 py-3 font-medium w-24">Mínimo</th>
              <th className="text-left px-4 py-3 font-medium w-28">Status</th>
              <th className="text-left px-4 py-3 font-medium w-40">Última mov.</th>
              <th className="px-4 py-3 w-44" />
            </tr>
          </thead>
          <tbody>
            {itens.map((it) => (
              <Row
                key={it.id}
                item={it}
                onSelect={onSelect}
                onMovimentar={onMovimentar}
                onArquivar={onArquivar}
                onRestaurar={onRestaurar}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Row({
  item,
  onSelect,
  onMovimentar,
  onArquivar,
  onRestaurar,
}: {
  item: EstoqueItem;
  onSelect: (item: EstoqueItem) => void;
  onMovimentar: (item: EstoqueItem, tipo: TipoMovimentacao) => void;
  onArquivar: (item: EstoqueItem) => void;
  onRestaurar: (item: EstoqueItem) => void;
}) {
  const status = useMemo(
    () => calcularStatus(item.quantidade_atual, item.quantidade_minima),
    [item.quantidade_atual, item.quantidade_minima],
  );

  const stripColor: Record<StatusEstoque, string> = {
    critico: "bg-destructive",
    atencao: "bg-warning",
    saudavel: "bg-success",
  };

  const qtdColor: Record<StatusEstoque, string> = {
    critico: "text-destructive font-bold",
    atencao: "text-warning font-semibold",
    saudavel: "text-success font-medium",
  };

  return (
    <tr
      className={[
        "group border-b border-border last:border-0 transition-colors cursor-pointer",
        item.ativo ? "hover:bg-muted/40" : "opacity-60 hover:bg-muted/30",
      ].join(" ")}
      onClick={() => onSelect(item)}
    >
      <td className="px-4 py-3 relative">
        <span className={["absolute left-0 top-2 bottom-2 w-[3px] rounded-r", stripColor[status]].join(" ")} />
        <span className="font-mono text-xs text-muted-foreground">
          {item.codigo ?? "—"}
        </span>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="font-medium text-foreground">{item.nome}</span>
          <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
            {CATEGORIA_LABEL[item.categoria]}
          </span>
          {!item.ativo && (
            <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
              Arquivado
            </span>
          )}
        </div>
      </td>
      <td className="px-4 py-3 text-muted-foreground">{UNIDADE_LABEL[item.unidade]}</td>
      <td className={["px-4 py-3 text-right font-mono tabular", qtdColor[status]].join(" ")}>
        {fmtQtd(item.quantidade_atual)}
      </td>
      <td className="px-4 py-3 text-right font-mono tabular text-muted-foreground">
        {fmtQtd(item.quantidade_minima)}
      </td>
      <td className="px-4 py-3">
        <StatusPill status={status} />
      </td>
      <td className="px-4 py-3 text-xs text-muted-foreground">
        {item.ultima_movimentacao_em ? fmtRelativo(item.ultima_movimentacao_em) : "Sem movimentações"}
      </td>
      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
        {item.ativo ? (
          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={() => onMovimentar(item, "entrada")}
              className="h-8 px-2.5 rounded-lg inline-flex items-center gap-1 text-xs font-medium text-success hover:bg-success/10 transition-colors"
              title="Entrada"
            >
              <Plus size={14} strokeWidth={2.5} />
              <span className="hidden md:inline">Entrada</span>
            </button>
            <button
              type="button"
              onClick={() => onMovimentar(item, "saida")}
              className="h-8 px-2.5 rounded-lg inline-flex items-center gap-1 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors"
              title="Saída"
            >
              <Minus size={14} strokeWidth={2.5} />
              <span className="hidden md:inline">Saída</span>
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                >
                  <MoreHorizontal size={16} strokeWidth={2} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onSelect(item)}>
                  <Pencil size={14} className="mr-2" /> Editar
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onMovimentar(item, "ajuste_inventario")}>
                  <RefreshCw size={14} className="mr-2" /> Ajuste de inventário
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onMovimentar(item, "correcao")}>
                  <AlertTriangle size={14} className="mr-2" /> Correção
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => onArquivar(item)} className="text-destructive focus:text-destructive">
                  <Archive size={14} className="mr-2" /> Arquivar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => onRestaurar(item)}
              className="h-8 px-3 rounded-lg inline-flex items-center gap-1 text-xs font-medium text-foreground hover:bg-muted"
            >
              <ArchiveRestore size={14} strokeWidth={2} /> Restaurar
            </button>
          </div>
        )}
      </td>
    </tr>
  );
}

function StatusPill({ status }: { status: StatusEstoque }) {
  const cls =
    status === "critico"
      ? "bg-destructive/15 text-destructive"
      : status === "atencao"
        ? "bg-warning/15 text-warning"
        : "bg-success/15 text-success";
  return (
    <span className={["inline-flex items-center px-2 h-6 rounded-full text-xs font-medium", cls].join(" ")}>
      {statusLabel(status)}
    </span>
  );
}

function fmtQtd(n: number): string {
  return n.toLocaleString("pt-BR", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 1,
    maximumFractionDigits: 3,
  });
}

function fmtRelativo(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  const diffH = Math.floor(diffMin / 60);
  const diffD = Math.floor(diffH / 24);

  const hhmm = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (diffMin < 1) return "agora";
  if (diffMin < 60) return `há ${diffMin} min`;
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return `hoje às ${hhmm}`;
  const yest = new Date(now);
  yest.setDate(yest.getDate() - 1);
  if (d.toDateString() === yest.toDateString()) return `ontem às ${hhmm}`;
  if (diffD < 7) return `há ${diffD} dias`;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}
