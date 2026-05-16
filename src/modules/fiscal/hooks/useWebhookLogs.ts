import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface WebhookLog {
  id: string;
  created_at: string;
  evento: string;
  status: string;
  mensagem_erro: string | null;
  payload: Record<string, unknown> | null;
}

/**
 * Logs imutáveis de webhook para uma nota — busca única, sem realtime.
 * Usa RPC SECURITY DEFINER que valida tenant antes de retornar.
 */
export function useWebhookLogs(nfeioId: string | null | undefined) {
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!nfeioId) {
      setLogs([]);
      return;
    }
    let cancelado = false;
    setLoading(true);
    (async () => {
      const { data, error } = await supabase.rpc("listar_webhook_logs_nota", {
        _nfeio_id: nfeioId,
      });
      if (cancelado) return;
      if (error) {
        console.error("[useWebhookLogs]", error);
        setLogs([]);
      } else {
        setLogs((data ?? []) as WebhookLog[]);
      }
      setLoading(false);
    })();
    return () => {
      cancelado = true;
    };
  }, [nfeioId]);

  return { logs, loading };
}
