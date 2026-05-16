import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { createElement } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fiscalService } from "../services/fiscal.service";
import type { NotaFiscal, StatusNota } from "../types/fiscal.types";

interface UseStatusNotaReturn {
  nota: NotaFiscal | null;
  loading: boolean;
  erro: string | null;
  realtimeConectado: boolean;
  refetch: () => Promise<void>;
}

const STATUS_FINAL: StatusNota[] = ["emitida", "cancelada", "erro"];
const STATUS_COM_TOAST: StatusNota[] = ["emitida", "cancelada", "erro"];

const MENSAGENS_TOAST: Record<StatusNota, string> = {
  pendente: "Nota fiscal enviada para processamento.",
  processando: "Nota fiscal sendo processada pela SEFAZ…",
  emitida: "Nota fiscal emitida com sucesso.",
  cancelada: "Nota fiscal cancelada.",
  erro: "Erro ao emitir nota fiscal.",
};

function dispararToast(
  status: StatusNota,
  mensagem: string,
  action?: { label: string; onClick: () => void },
) {
  switch (status) {
    case "emitida":
      return toast.success(mensagem, action ? { action } : undefined);
    case "erro":
      return toast.error(mensagem);
    case "cancelada":
      return toast(mensagem, {
        icon: createElement(AlertTriangle, { className: "w-4 h-4 text-warning" }),
        ...(action ? { action } : {}),
      });
    default:
      return toast(mensagem, action ? { action } : undefined);
  }
}

/**
 * Acompanha o status de uma nota fiscal em tempo real via Supabase Realtime.
 *
 * Estratégia:
 *  - Carga inicial via fiscalService.buscarPorId (fonte da verdade)
 *  - Inscrição em UPDATE filtrado por id na tabela notas_fiscais
 *  - Toast quando o status muda
 *  - Em CLOSED/CHANNEL_ERROR, refaz a busca ao reconectar para
 *    cobrir eventos perdidos durante a queda.
 */
export function useStatusNota(notaId: string | null | undefined): UseStatusNotaReturn {
  const [nota, setNota] = useState<NotaFiscal | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [realtimeConectado, setRealtimeConectado] = useState(false);
  const statusAnterior = useRef<StatusNota | null>(null);
  const navigate = useNavigate();

  const buscarNota = useCallback(async () => {
    if (!notaId) return;
    try {
      const data = await fiscalService.buscarPorId(notaId);
      setNota(data);
      statusAnterior.current = data?.status ?? null;
      setErro(null);
    } catch {
      setErro("Não foi possível carregar a nota.");
    } finally {
      setLoading(false);
    }
  }, [notaId]);

  useEffect(() => {
    if (!notaId) return;

    buscarNota();

    const channel = supabase
      .channel(`nota-status-${notaId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notas_fiscais",
          filter: `id=eq.${notaId}`,
        },
        (payload) => {
          const nova = payload.new as NotaFiscal;
          if (nova.status !== statusAnterior.current) {
            if (STATUS_COM_TOAST.includes(nova.status)) {
              const msg =
                nova.status === "erro" && nova.mensagem_erro
                  ? nova.mensagem_erro
                  : MENSAGENS_TOAST[nova.status];
              const action = {
                label: "Ver detalhes",
                onClick: () => {
                  navigate({
                    to: "/notas/$notaId",
                    params: { notaId: notaId! },
                  });
                },
              };
              dispararToast(nova.status, msg, action);
            }
            statusAnterior.current = nova.status;
          }
          setNota(nova);
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeConectado(true);
        } else if (
          status === "CLOSED" ||
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT"
        ) {
          setRealtimeConectado(false);
          // Reconciliação: pode ter chegado evento enquanto desconectado.
          buscarNota();
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [notaId, buscarNota]);

  return { nota, loading, erro, realtimeConectado, refetch: buscarNota };
}
