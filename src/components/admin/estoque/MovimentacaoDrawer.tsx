import { useEffect, useMemo, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import type {
  EstoqueItem,
  TipoMovimentacao,
} from "@/modules/estoque/types/estoque.types";
import { UNIDADE_LABEL, calcularStatus } from "@/modules/estoque/types/estoque.types";

const MOTIVOS: Record<TipoMovimentacao, string[]> = {
  entrada: ["Compra", "Transferência", "Devolução", "Outro"],
  saida: ["Consumo", "Vencimento", "Perda", "Outro"],
  ajuste_inventario: ["Contagem periódica", "Inventário", "Outro"],
  correcao: ["Erro de lançamento", "Outro"],
};

const TITULOS: Record<TipoMovimentacao, string> = {
  entrada: "Registrar entrada",
  saida: "Registrar saída",
  ajuste_inventario: "Ajuste de inventário",
  correcao: "Correção de estoque",
};

export type MovimentacaoIntent = { item: EstoqueItem; tipo: TipoMovimentacao };

export function MovimentacaoDrawer({
  intent,
  onClose,
  onConfirm,
}: {
  intent: MovimentacaoIntent | null;
  onClose: () => void;
  onConfirm: (input: {
    item: EstoqueItem;
    tipo: TipoMovimentacao;
    quantidade: number;
    motivo: string | null;
    novoSaldo: number;
  }) => Promise<void>;
}) {
  const [quantidade, setQuantidade] = useState("");
  const [motivo, setMotivo] = useState("");
  const [observacao, setObservacao] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (intent) {
      setQuantidade("");
      setMotivo(MOTIVOS[intent.tipo][0]);
      setObservacao("");
    }
  }, [intent]);

  const item = intent?.item ?? null;
  const tipo = intent?.tipo ?? "entrada";

  const qtdNum = Number(quantidade.replace(",", "."));
  const qtdValida = Number.isFinite(qtdNum) && qtdNum > 0;

  const novoSaldo = useMemo(() => {
    if (!item || !qtdValida) return null;
    switch (tipo) {
      case "entrada":
        return item.quantidade_atual + qtdNum;
      case "saida":
        return item.quantidade_atual - qtdNum;
      case "ajuste_inventario":
      case "correcao":
        return qtdNum;
    }
  }, [item, tipo, qtdNum, qtdValida]);

  const saidaInvalida =
    tipo === "saida" && item != null && qtdValida && qtdNum > item.quantidade_atual;

  const statusResultante = useMemo(() => {
    if (!item || novoSaldo == null) return null;
    return calcularStatus(novoSaldo, item.quantidade_minima);
  }, [item, novoSaldo]);

  const previewColor =
    statusResultante === "critico"
      ? "text-destructive"
      : statusResultante === "atencao"
        ? "text-warning"
        : "text-success";

  async function handleConfirm() {
    if (!item || !qtdValida || saidaInvalida || novoSaldo == null) return;
    setBusy(true);
    const motivoFinal = [motivo, observacao.trim()].filter(Boolean).join(" — ") || null;
    try {
      await onConfirm({ item, tipo, quantidade: qtdNum, motivo: motivoFinal, novoSaldo });
      onClose();
    } finally {
      setBusy(false);
    }
  }

  const headIcon = {
    entrada: <ArrowDownLeft size={18} strokeWidth={2} className="text-success" />,
    saida: <ArrowUpRight size={18} strokeWidth={2} className="text-destructive" />,
    ajuste_inventario: <RefreshCw size={18} strokeWidth={2} className="text-info" />,
    correcao: <AlertTriangle size={18} strokeWidth={2} className="text-warning" />,
  }[tipo];

  return (
    <Sheet open={intent != null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-[420px] flex flex-col gap-0 p-0">
        <SheetHeader className="px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center gap-2">
            {headIcon}
            <SheetTitle className="font-display text-xl">{TITULOS[tipo]}</SheetTitle>
          </div>
          {item && (
            <p className="text-sm text-muted-foreground mt-1">
              {item.nome}
              {item.codigo && (
                <span className="font-mono ml-2 text-xs">{item.codigo}</span>
              )}
            </p>
          )}
        </SheetHeader>

        {item && (
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            <div className="bg-canvas rounded-xl px-4 py-3">
              <div className="text-xs uppercase tracking-wider text-muted-foreground mb-1">
                Saldo atual
              </div>
              <div className="font-display font-bold text-2xl tabular text-foreground">
                {fmt(item.quantidade_atual)}{" "}
                <span className="text-base font-normal text-muted-foreground">
                  {UNIDADE_LABEL[item.unidade]}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">
                {tipo === "ajuste_inventario" || tipo === "correcao"
                  ? "Novo saldo *"
                  : "Quantidade *"}
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={quantidade}
                onChange={(e) => setQuantidade(e.target.value)}
                autoFocus
                placeholder="0,000"
                className={[
                  "w-full h-14 px-4 rounded-xl border text-2xl font-mono tabular focus:outline-none focus:ring-2 focus:ring-brasa/30",
                  saidaInvalida
                    ? "border-destructive bg-destructive/5"
                    : "border-border bg-surface",
                ].join(" ")}
              />
              {saidaInvalida && (
                <p className="text-xs text-destructive mt-1.5">
                  Quantidade insuficiente. Disponível: {fmt(item.quantidade_atual)}{" "}
                  {UNIDADE_LABEL[item.unidade]}
                </p>
              )}
              {qtdValida && !saidaInvalida && novoSaldo != null && (
                <p className={["text-xs mt-1.5 font-mono tabular", previewColor].join(" ")}>
                  Novo saldo: {fmt(novoSaldo)} {UNIDADE_LABEL[item.unidade]}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">Motivo</label>
              <select
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-brasa/30"
              >
                {MOTIVOS[tipo].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">Observação</label>
              <textarea
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                rows={2}
                maxLength={200}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-sm resize-none focus:outline-none focus:ring-2 focus:ring-brasa/30"
                placeholder="Opcional"
              />
            </div>
          </div>
        )}

        <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-4 rounded-xl text-sm font-medium text-muted-foreground hover:bg-muted"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!qtdValida || saidaInvalida || busy}
            className="h-11 px-5 rounded-xl bg-brasa text-brasa-foreground text-sm font-semibold shadow-warm-sm disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-2 active:scale-[0.97] transition-transform"
          >
            {busy && <Loader2 size={14} className="animate-spin" />}
            Confirmar
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function fmt(n: number) {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}
