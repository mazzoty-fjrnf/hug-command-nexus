import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Loader2,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useStatusNota } from "../hooks/useStatusNota";
import { useWebhookLogs, type WebhookLog } from "../hooks/useWebhookLogs";
import type { StatusNota } from "../types/fiscal.types";

interface Props {
  nota_id: string;
  modo?: "modal" | "pagina";
}

const META: Record<
  StatusNota,
  { label: string; icon: typeof Clock; bg: string; fg: string; spin?: boolean }
> = {
  pendente: {
    label: "Aguardando envio",
    icon: Clock,
    bg: "bg-muted",
    fg: "text-muted-foreground",
  },
  processando: {
    label: "Processando na SEFAZ…",
    icon: Loader2,
    bg: "bg-warning/15",
    fg: "text-warning",
    spin: true,
  },
  emitida: {
    label: "Nota emitida com sucesso",
    icon: CheckCircle2,
    bg: "bg-success/15",
    fg: "text-success",
  },
  cancelada: {
    label: "Nota cancelada",
    icon: AlertTriangle,
    bg: "bg-warning/15",
    fg: "text-warning",
  },
  erro: {
    label: "Erro ao emitir",
    icon: XCircle,
    bg: "bg-destructive/15",
    fg: "text-destructive",
  },
};

const EVENTO_LABEL: Record<string, string> = {
  "nfce.authorized": "Nota autorizada pela SEFAZ",
  "nfe.authorized": "Nota autorizada pela SEFAZ",
  "nfce.error": "Erro no processamento",
  "nfe.error": "Erro no processamento",
  "nfce.cancelled": "Nota cancelada",
  "nfe.cancelled": "Nota cancelada",
};

const fmtMoeda = (v: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(v);

const fmtDataHora = (iso: string) => {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(d)
    .replace(".", "")
    .replace(/(\d{2}) ([a-z]{3}) (\d{2}:\d{2})/i, "$1 de $2. às $3");
};

function chaveTruncada(chave: string) {
  if (chave.length <= 32) return chave;
  return `${chave.slice(0, 20)}…${chave.slice(-10)}`;
}

function eventoVisual(evento: string): { Icon: typeof Clock; cor: string } {
  if (evento.endsWith(".authorized")) return { Icon: CheckCircle2, cor: "text-success" };
  if (evento.endsWith(".cancelled")) return { Icon: AlertTriangle, cor: "text-warning" };
  return { Icon: XCircle, cor: "text-destructive" };
}

function extrairErro(payload: WebhookLog["payload"]): string | null {
  if (!payload || typeof payload !== "object") return null;
  const data = (payload as { data?: { errorMessage?: string } }).data;
  return data?.errorMessage ?? null;
}

export function NotaFiscalStatus({ nota_id, modo = "pagina" }: Props) {
  const { nota, loading, erro, realtimeConectado } = useStatusNota(nota_id);
  const { logs, loading: loadingLogs } = useWebhookLogs(nota?.nfeio_id ?? null);
  const [confirmandoCancelar, setConfirmandoCancelar] = useState(false);

  if (loading && !nota) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground font-sans">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Carregando nota…
      </div>
    );
  }

  if (erro || !nota) {
    return (
      <div className="rounded-[--radius-lg] bg-destructive/10 text-destructive p-6 text-center font-sans">
        {erro ?? "Nota não encontrada."}
      </div>
    );
  }

  const meta = META[nota.status];
  const Icon = meta.icon;

  return (
    <div className="space-y-6 font-sans">
      {/* 1. CARD DE STATUS + indicador realtime */}
      <div className="relative rounded-[--radius-lg] bg-card border border-border shadow-warm-sm p-6 sm:p-8 text-center">
        <div className="absolute top-3 right-3 flex items-center gap-1.5 text-[11px] font-medium">
          <span
            className={
              realtimeConectado
                ? "w-2 h-2 rounded-full bg-success success-pulse"
                : "w-2 h-2 rounded-full bg-muted-foreground"
            }
            aria-hidden
          />
          <span
            className={
              realtimeConectado ? "text-success" : "text-muted-foreground"
            }
          >
            {realtimeConectado ? "Ao vivo" : "Reconectando…"}
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-2 px-3 py-1 rounded-[--radius-sm] text-sm font-medium ${meta.bg} ${meta.fg}`}
        >
          <Icon className={`w-5 h-5 ${meta.spin ? "animate-spin" : ""}`} />
          {meta.label}
        </span>

        {nota.status === "erro" && nota.mensagem_erro && (
          <p className="mt-3 text-sm text-destructive">{nota.mensagem_erro}</p>
        )}

        {nota.status === "emitida" && (
          <div className="mt-5 space-y-3">
            {nota.numero_nota && (
              <p className="font-display text-lg">
                NFC-e nº {nota.numero_nota}
                {nota.serie ? ` — Série ${nota.serie}` : ""}
              </p>
            )}
            {nota.chave_acesso && (
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <p className="font-mono text-xs text-muted-foreground tabular-nums break-all cursor-help inline-block">
                      {chaveTruncada(nota.chave_acesso)}
                    </p>
                  </TooltipTrigger>
                  <TooltipContent className="font-mono text-xs max-w-[90vw] break-all">
                    {nota.chave_acesso}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
            <div className="flex flex-wrap gap-2 justify-center pt-2">
              {nota.pdf_url && (
                <a
                  href={nota.pdf_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 h-11 px-4 rounded-[--radius-md] bg-brasa hover:bg-brasa/90 text-brasa-foreground text-sm font-medium"
                >
                  <FileText className="w-4 h-4" /> Baixar PDF
                </a>
              )}
              {nota.xml_url && (
                <a
                  href={nota.xml_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 h-11 px-4 rounded-[--radius-md] border border-border hover:bg-muted text-sm font-medium"
                >
                  <Download className="w-4 h-4" /> Baixar XML
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 3. DADOS DA NOTA */}
      <div className="rounded-[--radius-lg] bg-card border border-border shadow-warm-sm p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Dado label="Valor total" valor={fmtMoeda(Number(nota.valor_total))} mono />
        <Dado
          label="Emitida em"
          valor={nota.emitida_em ? fmtDataHora(nota.emitida_em) : "—"}
        />
        {nota.cpf_cnpj && <Dado label="CPF/CNPJ" valor={nota.cpf_cnpj} mono />}
        {nota.tentativas > 1 && (
          <Dado label="Tentativas" valor={String(nota.tentativas)} mono />
        )}
      </div>

      {/* 4. HISTÓRICO */}
      <div className="rounded-[--radius-lg] bg-card border border-border shadow-warm-sm p-6">
        <h3 className="font-display text-base mb-4">Histórico</h3>
        {loadingLogs ? (
          <p className="text-sm text-muted-foreground flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Carregando eventos…
          </p>
        ) : logs.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aguardando eventos…</p>
        ) : (
          <ol className="relative space-y-4 ml-2 border-l border-border pl-5">
            {logs.map((log) => {
              const { Icon: I, cor } = eventoVisual(log.evento);
              const erroMsg = extrairErro(log.payload);
              return (
                <li key={log.id} className="relative">
                  <span
                    className={`absolute -left-[30px] top-0.5 w-5 h-5 rounded-full bg-card flex items-center justify-center ${cor}`}
                  >
                    <I className="w-4 h-4" />
                  </span>
                  <p className="text-sm font-medium">
                    {EVENTO_LABEL[log.evento] ?? log.evento}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {fmtDataHora(log.created_at)}
                  </p>
                  {erroMsg && (
                    <p className="text-xs text-destructive mt-1">{erroMsg}</p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {/* 5. AÇÕES */}
      {nota.status === "emitida" && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setConfirmandoCancelar(true)}
            className="h-11 px-4 rounded-[--radius-md] border border-border hover:bg-muted text-sm font-medium"
          >
            Cancelar nota
          </button>
        </div>
      )}

      {confirmandoCancelar && (
        <div
          className="fixed inset-0 z-[60] bg-inverse/60 flex items-center justify-center p-4"
          onClick={() => setConfirmandoCancelar(false)}
        >
          <div
            className="modal-in bg-card border border-border rounded-[--radius-lg] shadow-warm-lg w-full max-w-sm p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="font-display text-lg mb-2">Cancelar nota?</h4>
            <p className="text-sm text-muted-foreground mb-5">
              O cancelamento será enviado à SEFAZ. Esta ação não pode ser desfeita.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmandoCancelar(false)}
                className="h-11 px-4 rounded-[--radius-md] border border-border hover:bg-muted text-sm font-medium"
              >
                Voltar
              </button>
              <button
                type="button"
                disabled
                className="h-11 px-4 rounded-[--radius-md] bg-warning/60 text-foreground text-sm font-medium cursor-not-allowed"
                title="Cancelamento em breve"
              >
                Em breve
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Dado({
  label,
  valor,
  mono,
}: {
  label: string;
  valor: string;
  mono?: boolean;
}) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
        {label}
      </p>
      <p className={`text-sm mt-0.5 ${mono ? "font-mono tabular-nums" : ""}`}>
        {valor}
      </p>
    </div>
  );
}
