import { useState } from "react";
import { FileText, Loader2, X } from "lucide-react";
import { useEmitirNota } from "../hooks/useEmitirNota";
import { ModalStatusNota } from "./ModalStatusNota";
import type { ItemNota, NotaFiscal } from "../types/fiscal.types";

interface Props {
  comanda_id?: string;
  pedido_id?: string;
  valor_total: number;
  itens: ItemNota[];
  onSuccess?: (nota: NotaFiscal) => void;
}

/** Aplica máscara CPF/CNPJ progressiva. */
function mascaraDoc(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 14);
  if (d.length <= 11) {
    return d
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  }
  return d
    .replace(/(\d{2})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

function validaDoc(v: string) {
  const d = v.replace(/\D/g, "");
  return d.length === 11 || d.length === 14;
}

export function BotaoEmitirNota({
  comanda_id,
  pedido_id,
  valor_total,
  itens,
  onSuccess,
}: Props) {
  const [open, setOpen] = useState(false);
  const [doc, setDoc] = useState("");
  const [docErro, setDocErro] = useState<string | null>(null);
  const [notaId, setNotaId] = useState<string | null>(null);
  const { emitir, loading } = useEmitirNota();

  async function handleEmitir(comDoc: boolean) {
    if (comDoc && !validaDoc(doc)) {
      setDocErro("CPF/CNPJ inválido");
      return;
    }
    setDocErro(null);
    const nota = await emitir({
      comanda_id,
      pedido_id,
      valor_total,
      itens,
      cpf_cnpj: comDoc ? doc.replace(/\D/g, "") : undefined,
    });
    if (nota) {
      setNotaId(nota.id);
      setOpen(false);
      onSuccess?.(nota);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-11 px-4 rounded-xl bg-brasa hover:bg-brasa/90 text-brasa-foreground font-medium transition-all active:scale-[0.97] flex items-center gap-2"
      >
        <FileText className="w-4 h-4" />
        Emitir NF-e
      </button>

      {notaId && (
        <ModalStatusNota
          nota_id={notaId}
          open
          onClose={() => setNotaId(null)}
        />
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 bg-inverse/60 flex items-center justify-center p-4"
          onClick={() => !loading && setOpen(false)}
        >
          <div
            className="bg-surface rounded-2xl shadow-warm-lg w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="font-display text-xl">Emitir nota fiscal</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Informe o CPF/CNPJ do consumidor (opcional).
                </p>
              </div>
              <button
                type="button"
                onClick={() => !loading && setOpen(false)}
                className="p-2 rounded-lg hover:bg-secondary text-muted-foreground"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
              CPF ou CNPJ
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={doc}
              onChange={(e) => {
                setDoc(mascaraDoc(e.target.value));
                setDocErro(null);
              }}
              placeholder="000.000.000-00"
              className="w-full h-11 px-3 rounded-xl border border-border bg-canvas font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-brasa/40 focus:border-brasa"
              disabled={loading}
            />
            {docErro && (
              <p className="text-xs text-destructive mt-1.5">{docErro}</p>
            )}

            <div className="mt-6 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
              <button
                type="button"
                onClick={() => handleEmitir(false)}
                disabled={loading}
                className="h-11 px-4 rounded-xl border border-border hover:bg-secondary font-medium disabled:opacity-60"
              >
                Emitir sem CPF
              </button>
              <button
                type="button"
                onClick={() => handleEmitir(true)}
                disabled={loading || doc.length === 0}
                className="h-11 px-4 rounded-xl bg-brasa hover:bg-brasa/90 text-brasa-foreground font-medium disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
                Emitir com CPF
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
