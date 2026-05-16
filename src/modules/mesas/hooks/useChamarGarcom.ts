import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const COOLDOWN_SEC = 120;

export function useChamarGarcom(
  tenantId: string | null | undefined,
  mesaNumero: string | null | undefined,
  mesaId?: string | null,
) {
  const [loading, setLoading] = useState(false);
  const [chamado, setChamado] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const iniciarCooldown = useCallback(() => {
    setCooldown(COOLDOWN_SEC);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCooldown((s) => {
        if (s <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          timerRef.current = null;
          setChamado(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const chamar = useCallback(async () => {
    if (!tenantId || !mesaNumero) return;
    if (loading || cooldown > 0) return;
    setLoading(true);
    setErro(null);
    try {
      const { error } = await supabase.rpc("chamar_garcom", {
        _tenant_id: tenantId,
        _mesa_numero: String(mesaNumero),
        _mesa_id: mesaId ?? undefined,
      });
      if (error) {
        if (/cooldown/i.test(error.message)) {
          setErro("cooldown");
          iniciarCooldown();
          return;
        }
        throw error;
      }
      setChamado(true);
      iniciarCooldown();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao chamar garçom");
    } finally {
      setLoading(false);
    }
  }, [tenantId, mesaNumero, mesaId, loading, cooldown, iniciarCooldown]);

  return { chamar, loading, chamado, cooldown, erro };
}
