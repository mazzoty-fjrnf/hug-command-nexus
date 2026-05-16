import { X, ArrowLeft, Send } from "lucide-react";
import { formatBRL } from "@/lib/format";
import { HEX, type ItemCarrinho } from "./types";

export function ResumoPedidoSheet({
  open,
  onClose,
  onConfirmar,
  carrinho,
  total,
  mesaNumero,
  pessoas,
  enviando,
}: {
  open: boolean;
  onClose: () => void;
  onConfirmar: () => void;
  carrinho: ItemCarrinho[];
  total: number;
  mesaNumero: number;
  pessoas: number;
  enviando: boolean;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col"
      style={{ background: "rgba(11,11,15,0.5)" }}
      onClick={onClose}
    >
      <div
        className="mt-auto bg-white rounded-t-3xl flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 16px)" }}
      >
        <div className="px-5 pt-4 pb-3 flex items-center gap-3 border-b" style={{ borderColor: "rgba(11,11,15,0.06)" }}>
          <button onClick={onClose} className="h-10 w-10 -ml-2 rounded-xl flex items-center justify-center" aria-label="Voltar e editar">
            <ArrowLeft size={20} />
          </button>
          <div className="flex-1">
            <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 18 }}>
              Confirmar pedido
            </h2>
            <p className="text-xs text-stone-500">
              Mesa {mesaNumero} · {pessoas} pessoa{pessoas !== 1 ? "s" : ""} · {carrinho.length} ite{carrinho.length === 1 ? "m" : "ns"}
            </p>
          </div>
        </div>

        <div className="overflow-y-auto px-5 py-3 space-y-3">
          {carrinho.map((i) => (
            <div key={i.uid} className="flex items-start gap-3">
              <span
                className="shrink-0 h-7 min-w-7 px-2 rounded-lg flex items-center justify-center text-xs font-bold tabular-nums"
                style={{ background: "#F5F2EC" }}
              >
                {i.quantidade}×
              </span>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm">{i.nome}</div>
                {i.observacao && (
                  <p className="text-xs text-stone-500 italic mt-0.5 break-words">
                    obs: {i.observacao}
                  </p>
                )}
              </div>
              <div className="font-bold text-sm tabular-nums" style={{ fontFamily: "var(--font-mono)" }}>
                {formatBRL(i.preco * i.quantidade)}
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 pt-3 pb-3 border-t" style={{ borderColor: "rgba(11,11,15,0.06)" }}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold">Total</span>
            <span
              className="font-bold tabular-nums"
              style={{ fontFamily: "var(--font-mono)", fontSize: 22 }}
            >
              {formatBRL(total)}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="flex-1 h-12 rounded-2xl font-semibold text-sm active:scale-[0.97]"
              style={{ background: "#F5F2EC" }}
            >
              Voltar e editar
            </button>
            <button
              onClick={onConfirmar}
              disabled={enviando}
              className="flex-1 h-12 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.97] disabled:opacity-60"
              style={{ background: HEX.limao, color: HEX.inverse }}
            >
              <Send size={16} />
              Enviar pra cozinha
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ObservacaoDialog({
  open,
  initialValue,
  itemNome,
  onClose,
  onSalvar,
}: {
  open: boolean;
  initialValue: string;
  itemNome: string;
  onClose: () => void;
  onSalvar: (obs: string) => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      style={{ background: "rgba(11,11,15,0.5)" }}
      onClick={onClose}
    >
      <div
        className="w-full sm:w-[440px] bg-white p-5 rounded-t-3xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 20px)" }}
      >
        <div className="flex items-start justify-between mb-3">
          <h3 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 18 }}>
            Observação
          </h3>
          <button onClick={onClose} className="h-9 w-9 rounded-full flex items-center justify-center"><X size={18} /></button>
        </div>
        <p className="text-xs text-stone-500 mb-3 truncate">{itemNome}</p>
        <textarea
          autoFocus
          defaultValue={initialValue}
          maxLength={140}
          rows={3}
          placeholder="Ex: sem cebola, ponto da carne, separar gelo…"
          className="w-full p-3 rounded-xl text-sm resize-none focus:outline-none focus:ring-2"
          style={{ background: "#F5F2EC" }}
          id="garcom-obs-input"
        />
        <div className="flex gap-2 mt-3">
          <button
            onClick={() => onSalvar("")}
            className="flex-1 h-12 rounded-2xl font-semibold text-sm"
            style={{ background: "#F5F2EC" }}
          >
            Remover
          </button>
          <button
            onClick={() => {
              const el = document.getElementById("garcom-obs-input") as HTMLTextAreaElement | null;
              onSalvar(el?.value.trim() ?? "");
            }}
            className="flex-1 h-12 rounded-2xl font-bold text-sm"
            style={{ background: HEX.brasa, color: "white" }}
          >
            Salvar
          </button>
        </div>
      </div>
    </div>
  );
}
