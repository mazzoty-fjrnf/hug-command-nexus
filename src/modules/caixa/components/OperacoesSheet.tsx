import { useState } from "react";
import { toast } from "sonner";
import { ArrowDownToLine, ArrowUpFromLine, Receipt, ChevronLeft } from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from "@/components/ui/drawer";
import { cn } from "@/lib/utils";
import { ValorNumpad } from "./ValorNumpad";
import { CategoriaChips } from "./CategoriaChips";
import { registrarMovimentacao } from "../services/caixa.service";
import { OPERACAO_LABEL, type CategoriaDespesa, type OperacaoVisivel } from "../domain";

type Mode = "pdv" | "admin";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  mode: Mode;
  tenantId: string;
  userId: string;
  onSaved?: () => void;
};

type CardOp = {
  op: OperacaoVisivel;
  icon: typeof ArrowDownToLine;
  ring: string;
  iconBg: string;
  iconColor: string;
  desc: string;
};

const CARDS: CardOp[] = [
  {
    op: "reforco",
    icon: ArrowDownToLine,
    ring: "hover:border-success/60",
    iconBg: "bg-success/15",
    iconColor: "text-success",
    desc: "+ entra",
  },
  {
    op: "sangria",
    icon: ArrowUpFromLine,
    ring: "hover:border-destructive/60",
    iconBg: "bg-destructive/15",
    iconColor: "text-destructive",
    desc: "− sai",
  },
  {
    op: "despesa",
    icon: Receipt,
    ring: "hover:border-warning/60",
    iconBg: "bg-warning/20",
    iconColor: "text-warning",
    desc: "− paga",
  },
];

export function OperacoesSheet({
  open,
  onOpenChange,
  mode,
  tenantId,
  userId,
  onSaved,
}: Props) {
  const [op, setOp] = useState<OperacaoVisivel | null>(null);
  const [categoria, setCategoria] = useState<CategoriaDespesa | null>(null);

  const cards = mode === "pdv" ? CARDS.slice(0, 2) : CARDS;

  function reset() {
    setOp(null);
    setCategoria(null);
  }

  function handleOpen(v: boolean) {
    if (!v) reset();
    onOpenChange(v);
  }

  async function salvar(valor: number, motivo: string) {
    if (!op) return;
    try {
      await registrarMovimentacao({
        tenantId,
        userId,
        tipo:
          op === "reforco" ? "suprimento" : op === "sangria" ? "sangria" : "saida",
        valor,
        motivo: motivo || null,
        categoria: op === "despesa" ? categoria : null,
        usuarioId: userId,
      } as never);
      toast.success(`${OPERACAO_LABEL[op]} registrado`);
      onSaved?.();
      reset();
      onOpenChange(false);
    } catch (e) {
      toast.error("Erro ao registrar");
      // eslint-disable-next-line no-console
      console.error(e);
    }
  }

  const variant =
    op === "reforco" ? "success" : op === "sangria" ? "destructive" : "warning";
  const okLabel = op ? `Confirmar ${OPERACAO_LABEL[op].toLowerCase()}` : "Confirmar";

  return (
    <Drawer open={open} onOpenChange={handleOpen}>
      <DrawerContent className="bg-surface max-h-[92vh]">
        <div className="mx-auto w-full max-w-md px-5 pb-6">
          {!op ? (
            <>
              <DrawerHeader className="px-0 pt-2 pb-4 text-left">
                <DrawerTitle className="font-display text-xl">
                  Operações de caixa
                </DrawerTitle>
                <DrawerDescription className="font-sans text-sm">
                  Escolha uma operação para registrar agora.
                </DrawerDescription>
              </DrawerHeader>

              <div
                className={cn(
                  "grid gap-3",
                  cards.length === 2 ? "grid-cols-2" : "grid-cols-3",
                )}
              >
                {cards.map((c) => {
                  const Icon = c.icon;
                  return (
                    <button
                      key={c.op}
                      type="button"
                      onClick={() => setOp(c.op)}
                      className={cn(
                        "h-32 rounded-2xl bg-canvas border border-transparent flex flex-col items-start justify-between p-4 text-left transition-colors motion-safe:active:scale-[0.98] motion-safe:transition-transform duration-[80ms]",
                        c.ring,
                      )}
                    >
                      <span
                        className={cn(
                          "h-10 w-10 rounded-xl flex items-center justify-center",
                          c.iconBg,
                          c.iconColor,
                        )}
                      >
                        <Icon size={22} strokeWidth={2} />
                      </span>
                      <div>
                        <div className="font-display text-base font-bold text-foreground">
                          {OPERACAO_LABEL[c.op]}
                        </div>
                        <div className="font-sans text-xs text-muted-foreground mt-0.5">
                          {c.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {mode === "pdv" && (
                <p className="mt-4 text-xs text-muted-foreground font-sans text-center">
                  Despesas ficam no painel admin.
                </p>
              )}
            </>
          ) : (
            <>
              <DrawerHeader className="px-0 pt-2 pb-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={reset}
                    aria-label="Voltar"
                    className="h-9 w-9 rounded-lg hover:bg-muted flex items-center justify-center"
                  >
                    <ChevronLeft size={20} strokeWidth={2} />
                  </button>
                  <DrawerTitle className="font-display text-xl">
                    {OPERACAO_LABEL[op]}
                  </DrawerTitle>
                </div>
              </DrawerHeader>

              <ValorNumpad
                variant={variant}
                okLabel={okLabel}
                size={mode === "admin" ? "lg" : "md"}
                motivoObrigatorio={op === "despesa"}
                extraValid={op !== "despesa" || !!categoria}
                placeholderMotivo={
                  op === "despesa"
                    ? "Ex.: NF-1234 fornecedor"
                    : op === "reforco"
                      ? "Ex.: Troco abertura"
                      : "Ex.: Pagamento de motoboy"
                }
                topSlot={
                  op === "despesa" ? (
                    <CategoriaChips selecionada={categoria} onChange={setCategoria} />
                  ) : null
                }
                onConfirm={salvar}
              />
            </>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
