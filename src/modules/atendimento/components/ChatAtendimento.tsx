import { useEffect, useRef, useState } from "react";
import { MessageCircle, X, Send, Loader2, UtensilsCrossed, HelpCircle, PackageSearch } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import {
  chatAtendimento,
  consultarStatusPedido,
} from "@/modules/atendimento/services/chat.functions";

type Msg = { role: "user" | "assistant"; content: string };

const STATUS_LABEL: Record<string, string> = {
  novo: "pedido recebido",
  preparo: "em preparo",
  pronto: "saiu para entrega / pronto",
  finalizado: "entregue",
  cancelado: "cancelado",
};

function formatEta(restanteMin: number | null, status: string): string {
  if (status === "finalizado" || status === "cancelado") return "";
  if (restanteMin == null) return "";
  if (restanteMin <= 0) return "previsão: a qualquer momento";
  return `previsão ~${restanteMin} min`;
}

function loadHistory(tenantId: string): Msg[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(`chat:${tenantId}`);
    if (!raw) return [];
    return JSON.parse(raw) as Msg[];
  } catch {
    return [];
  }
}

function saveHistory(tenantId: string, msgs: Msg[]) {
  try {
    localStorage.setItem(`chat:${tenantId}`, JSON.stringify(msgs.slice(-20)));
  } catch { /* ignore */ }
}

function getPedidoIdFromURL(): string | null {
  if (typeof window === "undefined") return null;
  const m = window.location.pathname.match(
    /acompanhar\/([0-9a-f-]{36})/i,
  );
  if (m) return m[1];
  try {
    return localStorage.getItem("ultimo_pedido_id");
  } catch {
    return null;
  }
}

export function ChatAtendimento({
  tenantId,
  tenantNome,
}: {
  tenantId: string;
  tenantNome: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [statusInfo, setStatusInfo] = useState<{
    numero: number;
    status: string;
    etaRestanteMin: number | null;
    rush: boolean;
  } | null>(null);
  const lastStatusRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const chat = useServerFn(chatAtendimento);
  const consultar = useServerFn(consultarStatusPedido);

  // Inicializa histórico + saudação
  useEffect(() => {
    if (!tenantId) return;
    const hist = loadHistory(tenantId);
    if (hist.length === 0) {
      setMsgs([
        {
          role: "assistant",
          content: `Olá! Sou o atendente virtual do ${tenantNome}. Posso tirar dúvidas sobre cardápio, horários, entrega ou status do seu pedido. Os pedidos são feitos direto pelo cardápio aqui na tela.`,
        },
      ]);
    } else {
      setMsgs(hist);
    }
  }, [tenantId, tenantNome]);

  useEffect(() => {
    if (msgs.length > 0) saveHistory(tenantId, msgs);
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    });
  }, [msgs, tenantId]);

  // Polling do status do pedido a cada 30s — notifica mudança
  useEffect(() => {
    if (!aberto) return;
    const pedidoId = getPedidoIdFromURL();
    if (!pedidoId) return;

    let active = true;
    const tick = async () => {
      try {
        const r = await consultar({ data: { tenantId, pedidoId } });
        if (!active || !r.found) return;
        setStatusInfo({
          numero: r.numero,
          status: r.status,
          etaRestanteMin: r.etaRestanteMin,
          rush: r.rush,
        });
        if (lastStatusRef.current && lastStatusRef.current !== r.status) {
          const label = STATUS_LABEL[r.status] ?? r.status;
          const etaTxt = formatEta(r.etaRestanteMin, r.status);
          setMsgs((m) => [
            ...m,
            {
              role: "assistant",
              content:
                `Atualização do seu pedido #${r.numero}: ${label}.` +
                (etaTxt ? ` ${etaTxt}` : ""),
            },
          ]);
        }
        lastStatusRef.current = r.status;
      } catch { /* silencioso */ }
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [aberto, tenantId, consultar]);

  async function enviar() {
    const txt = input.trim();
    if (!txt || enviando) return;
    await enviarTexto(txt);
  }

  async function enviarTexto(txt: string) {
    if (!txt || enviando) return;
    const novo: Msg[] = [...msgs, { role: "user", content: txt }];
    setMsgs(novo);
    setInput("");
    setEnviando(true);
    try {
      const pedidoId = getPedidoIdFromURL();
      const r = await chat({
        data: {
          tenantId,
          messages: novo.slice(-12),
          pedidoId: pedidoId ?? null,
        },
      });
      setMsgs((m) => [...m, { role: "assistant", content: r.reply }]);
    } catch {
      setMsgs((m) => [
        ...m,
        { role: "assistant", content: "Não consegui responder agora. Tenta de novo, por favor." },
      ]);
    } finally {
      setEnviando(false);
    }
  }

  function verCardapio() {
    setAberto(false);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return (
    <>
      {!aberto && (
        <button
          onClick={() => setAberto(true)}
          aria-label="Abrir atendimento"
          className="fixed bottom-24 right-4 z-40 h-14 w-14 rounded-full flex items-center justify-center shadow-lg active:scale-95 transition-transform"
          style={{ background: "#FF5A1F", color: "#FFFFFF" }}
        >
          <MessageCircle size={24} strokeWidth={2} />
        </button>
      )}

      {aberto && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-end"
          style={{ background: "rgba(11,11,15,0.4)" }}
          onClick={() => setAberto(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:w-[400px] sm:mr-6 sm:mb-6 sm:rounded-2xl rounded-t-2xl bg-white flex flex-col"
            style={{
              fontFamily: "var(--font-sans, 'DM Sans', system-ui)",
              maxHeight: "85vh",
              height: "85vh",
            }}
          >
            {/* Header */}
            <div
              className="px-4 py-3 flex items-center justify-between rounded-t-2xl"
              style={{ background: "#0B0B0F", color: "#FBF8F4" }}
            >
              <div>
                <div className="text-sm font-semibold" style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}>
                  Atendimento
                </div>
                <div className="text-xs opacity-70">{tenantNome}</div>
              </div>
              <button
                onClick={() => setAberto(false)}
                aria-label="Fechar"
                className="h-9 w-9 rounded-lg flex items-center justify-center hover:bg-white/10"
              >
                <X size={20} />
              </button>
            </div>

            {statusInfo && (
              <div
                className="px-4 py-2 text-xs"
                style={{ background: "#FBF8F4", color: "#0B0B0F", borderBottom: "1px solid rgba(11,11,15,0.06)" }}
              >
                <span className="font-semibold tabular-nums" style={{ fontFamily: "var(--font-mono, 'JetBrains Mono', monospace)" }}>
                  Pedido #{statusInfo.numero}
                </span>
                {" · "}
                <span>{STATUS_LABEL[statusInfo.status] ?? statusInfo.status}</span>
                {formatEta(statusInfo.etaRestanteMin, statusInfo.status) && (
                  <>
                    {" · "}
                    <span className="tabular-nums" style={{ fontFamily: "var(--font-mono, 'JetBrains Mono', monospace)" }}>
                      {formatEta(statusInfo.etaRestanteMin, statusInfo.status)}
                    </span>
                    {statusInfo.rush && (
                      <span style={{ color: "#FFB020" }}> · movimento intenso</span>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Lista de mensagens */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-2" style={{ background: "#FBF8F4" }}>
              {msgs.map((m, i) => (
                <div
                  key={i}
                  className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm leading-relaxed ${
                    m.role === "user" ? "ml-auto" : "mr-auto"
                  }`}
                  style={{
                    background: m.role === "user" ? "#FF5A1F" : "#FFFFFF",
                    color: m.role === "user" ? "#FFFFFF" : "#0B0B0F",
                    borderBottomRightRadius: m.role === "user" ? 4 : undefined,
                    borderBottomLeftRadius: m.role === "assistant" ? 4 : undefined,
                  }}
                >
                  {m.content}
                </div>
              ))}
              {enviando && (
                <div className="mr-auto max-w-[85%] px-3 py-2 rounded-2xl bg-white text-stone-500 text-sm flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin" />
                  digitando…
                </div>
              )}
            </div>

            {/* Input */}
            <div className="px-3 pt-2 pb-1 flex items-center gap-2 overflow-x-auto" style={{ borderTop: "1px solid rgba(11,11,15,0.06)" }}>
              <QuickAction
                icon={<UtensilsCrossed size={14} />}
                label="Ver cardápio"
                onClick={verCardapio}
                disabled={enviando}
              />
              <QuickAction
                icon={<HelpCircle size={14} />}
                label="Tirar dúvidas"
                onClick={() => enviarTexto("Quais são os horários, formas de pagamento e taxa de entrega?")}
                disabled={enviando}
              />
              <QuickAction
                icon={<PackageSearch size={14} />}
                label="Status do pedido"
                onClick={() =>
                  enviarTexto(
                    getPedidoIdFromURL()
                      ? "Como está o status do meu pedido?"
                      : "Como faço para acompanhar meu pedido?",
                  )
                }
                disabled={enviando}
              />
            </div>

            <div className="p-3 flex items-center gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    enviar();
                  }
                }}
                placeholder="Escreva sua mensagem"
                className="flex-1 h-11 px-3 rounded-xl bg-stone-100 text-sm outline-none focus:ring-2"
                style={{ ["--tw-ring-color" as string]: "#FF5A1F" }}
                maxLength={500}
                disabled={enviando}
              />
              <button
                onClick={enviar}
                disabled={enviando || !input.trim()}
                aria-label="Enviar"
                className="h-11 w-11 rounded-xl flex items-center justify-center disabled:opacity-50 active:scale-95 transition-transform"
                style={{ background: "#FF5A1F", color: "#FFFFFF" }}
              >
                <Send size={18} />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function QuickAction({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="shrink-0 inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium border transition-colors active:scale-95 disabled:opacity-50"
      style={{ borderColor: "rgba(255,90,31,0.3)", color: "#0B0B0F", background: "#FFFFFF" }}
    >
      <span style={{ color: "#FF5A1F" }}>{icon}</span>
      {label}
    </button>
  );
}