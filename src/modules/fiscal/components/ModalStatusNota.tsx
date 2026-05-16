import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { NotaFiscalStatus } from "./NotaFiscalStatus";
import { useStatusNota } from "../hooks/useStatusNota";
import type { StatusNota } from "../types/fiscal.types";

interface Props {
  nota_id: string;
  open: boolean;
  onClose: () => void;
}

const STATUS_FINAL: StatusNota[] = ["emitida", "cancelada", "erro"];

export function ModalStatusNota({ nota_id, open, onClose }: Props) {
  const { nota } = useStatusNota(open ? nota_id : null);
  const finalizada = nota ? STATUS_FINAL.includes(nota.status) : false;

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        className="modal-in w-full sm:max-w-2xl bg-card border-l border-border p-0 flex flex-col gap-0 overflow-hidden"
      >
        <SheetHeader className="px-6 py-4 border-b border-border text-left">
          <SheetTitle className="font-display text-lg">Nota Fiscal</SheetTitle>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-6 bg-canvas">
          <NotaFiscalStatus nota_id={nota_id} modo="modal" />
        </div>

        {finalizada && (
          <div className="px-6 py-4 border-t border-border bg-card">
            <button
              type="button"
              onClick={onClose}
              className="w-full h-12 rounded-[--radius-md] bg-brasa hover:bg-brasa/90 text-brasa-foreground font-medium font-sans"
            >
              Fechar
            </button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
