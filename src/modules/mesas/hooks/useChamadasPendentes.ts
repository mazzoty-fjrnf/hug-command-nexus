import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { tocarBipe, podeTocar } from "@/modules/mesas/services/notificacao-sonora";

export type ChamadaGarcom = {
  id: string;
  tenant_id: string;
  mesa_numero: string;
  mesa_id: string | null;
  atendida: boolean;
  atendida_em: string | null;
  atendida_por: string | null;
  criado_em: string;
};

export function useChamadasPendentes(
  tenantId: string | null | undefined,
  userId?: string | null,
) {
  const [chamadas, setChamadas] = useState<ChamadaGarcom[]>([]);
  const [loading, setLoading] = useState(true);
  const primeiraCargaRef = useRef(true);

  const carregar = useCallback(async () => {
    if (!tenantId) return;
    const { data } = await supabase
      .from("chamadas_garcom")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("atendida", false)
      .order("criado_em", { ascending: false });
    setChamadas((data as ChamadaGarcom[]) ?? []);
    setLoading(false);
    primeiraCargaRef.current = false;
  }, [tenantId]);

  useEffect(() => {
    if (!tenantId) return;
    void carregar();
    const ch = supabase
      .channel(`chamadas-garcom-${tenantId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "chamadas_garcom",
          filter: `tenant_id=eq.${tenantId}`,
        },
        (payload) => {
          const nova = payload.new as ChamadaGarcom;
          setChamadas((prev) =>
            prev.some((c) => c.id === nova.id) ? prev : [nova, ...prev],
          );
          if (podeTocar()) {
            tocarBipe();
          } else {
            toast("Garçom chamado · Mesa " + nova.mesa_numero, {
              description: "Toque na tela para ativar o som das próximas chamadas.",
            });
            return;
          }
          toast.success(`Mesa ${nova.mesa_numero} chamou o garçom`);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "chamadas_garcom",
          filter: `tenant_id=eq.${tenantId}`,
        },
        (payload) => {
          const atualizada = payload.new as ChamadaGarcom;
          if (atualizada.atendida) {
            setChamadas((prev) => prev.filter((c) => c.id !== atualizada.id));
          }
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [tenantId, carregar]);

  const atender = useCallback(
    async (id: string) => {
      // otimista
      setChamadas((prev) => prev.filter((c) => c.id !== id));
      const { error } = await supabase
        .from("chamadas_garcom")
        .update({
          atendida: true,
          atendida_em: new Date().toISOString(),
          atendida_por: userId ?? null,
        })
        .eq("id", id);
      if (error) {
        toast.error("Não foi possível marcar como atendida");
        void carregar();
      }
    },
    [userId, carregar],
  );

  return { chamadas, total: chamadas.length, loading, atender };
}
