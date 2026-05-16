import { useEffect, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Archive,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  AlertTriangle,
  Loader2,
  FileSpreadsheet,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import type {
  CategoriaEstoque,
  EstoqueItem,
  TipoMovimentacao,
  UnidadeMedida,
} from "@/modules/estoque/types/estoque.types";
import {
  CATEGORIA_LABEL,
  UNIDADE_LABEL,
} from "@/modules/estoque/types/estoque.types";
import {
  criarItem,
  editarItem,
  listarMovimentacoes,
} from "@/modules/estoque/services/estoque.service";
import { useMovimentacoes } from "@/modules/estoque/hooks/useMovimentacoes";
import {
  exportarHistoricoCSV,
  exportarHistoricoPDF,
} from "@/modules/estoque/utils/exportHistorico";

type FormState = {
  codigo: string;
  nome: string;
  categoria: CategoriaEstoque;
  unidade: UnidadeMedida;
  quantidade_atual: string;
  quantidade_minima: string;
  quantidade_ideal: string;
  custo_unitario: string;
  fornecedor: string;
};

const EMPTY: FormState = {
  codigo: "",
  nome: "",
  categoria: "ingrediente",
  unidade: "un",
  quantidade_atual: "0",
  quantidade_minima: "0",
  quantidade_ideal: "",
  custo_unitario: "",
  fornecedor: "",
};

export function EstoqueItemDrawer({
  open,
  item,
  tenantId,
  onClose,
  onSaved,
  onArchive,
}: {
  open: boolean;
  item: EstoqueItem | null;
  tenantId: string;
  onClose: () => void;
  onSaved: (item: EstoqueItem) => void;
  onArchive: (item: EstoqueItem) => void;
}) {
  const isEdit = item != null;
  const [form, setForm] = useState<FormState>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [exportando, setExportando] = useState<"csv" | "pdf" | null>(null);

  async function handleExport(formato: "csv" | "pdf") {
    if (!item) return;
    setExportando(formato);
    try {
      const todas = await listarMovimentacoes(item.id, 500);
      if (todas.length === 0) {
        toast.info("Sem movimentações para exportar.");
        return;
      }
      if (formato === "csv") exportarHistoricoCSV(item, todas);
      else exportarHistoricoPDF(item, todas);
      toast.success(`Histórico exportado (${formato.toUpperCase()}).`);
    } catch (err) {
      toast.error((err as Error).message ?? "Erro ao exportar histórico.");
    } finally {
      setExportando(null);
    }
  }

  useEffect(() => {
    if (open) {
      setForm(
        item
          ? {
              codigo: item.codigo ?? "",
              nome: item.nome,
              categoria: item.categoria,
              unidade: item.unidade,
              quantidade_atual: String(item.quantidade_atual),
              quantidade_minima: String(item.quantidade_minima),
              quantidade_ideal: item.quantidade_ideal != null ? String(item.quantidade_ideal) : "",
              custo_unitario: item.custo_unitario != null ? String(item.custo_unitario) : "",
              fornecedor: item.fornecedor ?? "",
            }
          : EMPTY,
      );
    }
  }, [open, item]);

  const movs = useMovimentacoes(open && item ? item.id : null);

  async function handleSave() {
    const nome = form.nome.trim();
    if (!nome) {
      toast.error("Nome é obrigatório.");
      return;
    }
    const qMin = numOrZero(form.quantidade_minima);
    const qAtual = numOrZero(form.quantidade_atual);
    const qIdeal = form.quantidade_ideal ? numOrZero(form.quantidade_ideal) : null;
    const custo = form.custo_unitario ? numOrZero(form.custo_unitario) : null;
    const codigo = form.codigo.trim() || null;
    const fornecedor = form.fornecedor.trim() || null;

    setBusy(true);
    try {
      let saved: EstoqueItem;
      if (isEdit && item) {
        saved = await editarItem(item.id, {
          codigo,
          nome,
          categoria: form.categoria,
          unidade: form.unidade,
          quantidade_minima: qMin,
          quantidade_ideal: qIdeal,
          custo_unitario: custo,
          fornecedor,
        });
        toast.success("Item atualizado.");
      } else {
        saved = await criarItem({
          tenant_id: tenantId,
          codigo,
          nome,
          categoria: form.categoria,
          unidade: form.unidade,
          quantidade_atual: qAtual,
          quantidade_minima: qMin,
          quantidade_ideal: qIdeal,
          custo_unitario: custo,
          fornecedor,
        });
        toast.success("Item cadastrado.");
      }
      onSaved(saved);
      onClose();
    } catch (err) {
      toast.error((err as Error).message ?? "Erro ao salvar item.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
        <SheetContent side="right" className="w-full sm:max-w-[480px] flex flex-col gap-0 p-0">
          <SheetHeader className="px-6 pt-6 pb-3 border-b border-border">
            <SheetTitle className="font-display text-xl">
              {isEdit ? item?.nome : "Novo item de estoque"}
            </SheetTitle>
            {isEdit && item?.codigo && (
              <p className="text-xs font-mono text-muted-foreground mt-1">{item.codigo}</p>
            )}
          </SheetHeader>

          <Tabs defaultValue="dados" className="flex-1 flex flex-col overflow-hidden">
            <TabsList className="mx-6 mt-3 grid grid-cols-2 w-auto bg-muted">
              <TabsTrigger value="dados">Dados</TabsTrigger>
              <TabsTrigger value="historico" disabled={!isEdit}>
                Histórico
              </TabsTrigger>
            </TabsList>

            <TabsContent value="dados" className="flex-1 overflow-y-auto px-6 py-4 space-y-4 mt-0">
              <Field label="Código (SKU)" hint="Ex: TOM-001. Único por restaurante.">
                <input
                  type="text"
                  value={form.codigo}
                  maxLength={40}
                  onChange={(e) => setForm((f) => ({ ...f, codigo: e.target.value }))}
                  className="w-full h-11 px-3 rounded-xl border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-brasa/30"
                  placeholder="opcional"
                />
              </Field>
              <Field label="Nome *">
                <input
                  type="text"
                  value={form.nome}
                  maxLength={120}
                  onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
                  className="w-full h-11 px-3 rounded-xl border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-brasa/30"
                  required
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Categoria *">
                  <select
                    value={form.categoria}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, categoria: e.target.value as CategoriaEstoque }))
                    }
                    className="w-full h-11 px-3 rounded-xl border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-brasa/30"
                  >
                    {(Object.keys(CATEGORIA_LABEL) as CategoriaEstoque[]).map((c) => (
                      <option key={c} value={c}>
                        {CATEGORIA_LABEL[c]}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Unidade *">
                  <select
                    value={form.unidade}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, unidade: e.target.value as UnidadeMedida }))
                    }
                    className="w-full h-11 px-3 rounded-xl border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-brasa/30"
                  >
                    {(Object.keys(UNIDADE_LABEL) as UnidadeMedida[]).map((u) => (
                      <option key={u} value={u}>
                        {UNIDADE_LABEL[u]}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              {isEdit ? (
                <Field
                  label="Quantidade atual"
                  hint="Para alterar, use os botões Entrada ou Saída."
                >
                  <div className="h-11 px-3 rounded-xl bg-muted text-sm font-mono tabular flex items-center text-muted-foreground">
                    {item?.quantidade_atual} {UNIDADE_LABEL[form.unidade]}
                  </div>
                </Field>
              ) : (
                <Field label="Quantidade atual *" hint="Saldo inicial. Gera uma entrada de auditoria.">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.quantidade_atual}
                    onChange={(e) => setForm((f) => ({ ...f, quantidade_atual: e.target.value }))}
                    className="w-full h-11 px-3 rounded-xl border border-border bg-surface text-sm font-mono tabular focus:outline-none focus:ring-2 focus:ring-brasa/30"
                  />
                </Field>
              )}

              <div className="grid grid-cols-2 gap-3">
                <Field label="Mínimo *" hint="Abaixo disso o item entra em alerta.">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.quantidade_minima}
                    onChange={(e) => setForm((f) => ({ ...f, quantidade_minima: e.target.value }))}
                    className="w-full h-11 px-3 rounded-xl border border-border bg-surface text-sm font-mono tabular focus:outline-none focus:ring-2 focus:ring-brasa/30"
                  />
                </Field>
                <Field label="Ideal">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.quantidade_ideal}
                    onChange={(e) => setForm((f) => ({ ...f, quantidade_ideal: e.target.value }))}
                    className="w-full h-11 px-3 rounded-xl border border-border bg-surface text-sm font-mono tabular focus:outline-none focus:ring-2 focus:ring-brasa/30"
                    placeholder="opcional"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Custo unitário (R$)">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.custo_unitario}
                    onChange={(e) => setForm((f) => ({ ...f, custo_unitario: e.target.value }))}
                    className="w-full h-11 px-3 rounded-xl border border-border bg-surface text-sm font-mono tabular focus:outline-none focus:ring-2 focus:ring-brasa/30"
                    placeholder="opcional"
                  />
                </Field>
                <Field label="Fornecedor">
                  <input
                    type="text"
                    value={form.fornecedor}
                    maxLength={120}
                    onChange={(e) => setForm((f) => ({ ...f, fornecedor: e.target.value }))}
                    className="w-full h-11 px-3 rounded-xl border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-brasa/30"
                    placeholder="opcional"
                  />
                </Field>
              </div>
            </TabsContent>

            <TabsContent value="historico" className="flex-1 overflow-y-auto px-6 py-4 mt-0">
              {movs && movs.length > 0 && (
                <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-border/60">
                  <span className="text-xs text-muted-foreground">
                    Mostrando as últimas {movs.length}{" "}
                    {movs.length === 1 ? "movimentação" : "movimentações"}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleExport("csv")}
                      disabled={exportando !== null}
                      className="h-8 px-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface text-xs font-medium hover:border-brasa/40 disabled:opacity-50 transition-colors"
                    >
                      {exportando === "csv" ? (
                        <Loader2 size={12} strokeWidth={2} className="animate-spin" />
                      ) : (
                        <FileSpreadsheet size={12} strokeWidth={2} />
                      )}
                      CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExport("pdf")}
                      disabled={exportando !== null}
                      className="h-8 px-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface text-xs font-medium hover:border-brasa/40 disabled:opacity-50 transition-colors"
                    >
                      {exportando === "pdf" ? (
                        <Loader2 size={12} strokeWidth={2} className="animate-spin" />
                      ) : (
                        <FileText size={12} strokeWidth={2} />
                      )}
                      PDF
                    </button>
                  </div>
                </div>
              )}
              {!movs ? (
                <div className="text-sm text-muted-foreground flex items-center gap-2 py-8">
                  <Loader2 size={14} className="animate-spin" /> Carregando histórico…
                </div>
              ) : movs.length === 0 ? (
                <div className="text-sm text-muted-foreground text-center py-12">
                  Nenhuma movimentação registrada.
                </div>
              ) : (
                <ul className="space-y-3">
                  {movs.map((m) => {
                    const meta = TIPO_META[m.tipo];
                    return (
                      <li key={m.id} className="flex gap-3 items-start">
                        <span
                          className={[
                            "w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0",
                            meta.bg,
                          ].join(" ")}
                        >
                          <meta.icon size={14} strokeWidth={2} className={meta.color} />
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-mono tabular font-semibold text-sm text-foreground">
                              {m.quantidade}{" "}
                              <span className="text-muted-foreground font-normal">
                                {UNIDADE_LABEL[(item?.unidade ?? "un") as UnidadeMedida]}
                              </span>
                            </span>
                            <span className="text-xs font-mono text-muted-foreground shrink-0">
                              {fmtData(m.criado_em)}
                            </span>
                          </div>
                          {m.motivo && (
                            <p className="text-xs text-muted-foreground mt-0.5">{m.motivo}</p>
                          )}
                          <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                            {m.quantidade_anterior} → {m.quantidade_posterior}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </TabsContent>
          </Tabs>

          <div className="px-6 py-4 border-t border-border flex items-center justify-between gap-2">
            {isEdit ? (
              <button
                type="button"
                onClick={() => setConfirmArchive(true)}
                className="h-11 px-3 rounded-xl text-sm font-medium text-destructive border border-destructive/30 hover:bg-destructive/10 inline-flex items-center gap-2"
              >
                <Archive size={14} strokeWidth={2} /> Arquivar
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-11 px-4 rounded-xl text-sm font-medium text-muted-foreground hover:bg-muted"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={busy}
                className="h-11 px-5 rounded-xl bg-brasa text-brasa-foreground text-sm font-semibold shadow-warm-sm disabled:opacity-40 inline-flex items-center gap-2 active:scale-[0.97] transition-transform"
              >
                {busy && <Loader2 size={14} className="animate-spin" />}
                {isEdit ? "Salvar" : "Cadastrar"}
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmArchive} onOpenChange={setConfirmArchive}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Arquivar {item?.nome}?</AlertDialogTitle>
            <AlertDialogDescription>
              O item sai da lista padrão, mas o histórico de movimentações é preservado.
              Você pode restaurá-lo a qualquer momento.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (item) onArchive(item);
                setConfirmArchive(false);
                onClose();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Arquivar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

const TIPO_META: Record<TipoMovimentacao, { icon: typeof ArrowDownLeft; color: string; bg: string }> = {
  entrada: { icon: ArrowDownLeft, color: "text-success", bg: "bg-success/10" },
  saida: { icon: ArrowUpRight, color: "text-destructive", bg: "bg-destructive/10" },
  ajuste_inventario: { icon: RefreshCw, color: "text-info", bg: "bg-info/10" },
  correcao: { icon: AlertTriangle, color: "text-warning", bg: "bg-warning/10" },
};

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1.5">{label}</label>
      {children}
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}

function numOrZero(s: string): number {
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

function fmtData(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const hhmm = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return `hoje ${hhmm}`;
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return `ontem ${hhmm}`;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}
