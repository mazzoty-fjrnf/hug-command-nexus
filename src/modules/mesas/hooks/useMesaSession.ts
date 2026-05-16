import { useCallback, useEffect, useState } from "react";
import { mesaSession, type MesaSession } from "../store/mesa-session";

/**
 * Hook leve para ler a sessão da mesa e renovar por atividade.
 * Não faz polling — chame `touch()` em interações relevantes.
 */
export function useMesaSession() {
  const [session, setSession] = useState<MesaSession | null>(null);

  useEffect(() => { setSession(mesaSession.get()); }, []);

  const touch = useCallback(() => {
    const next = mesaSession.touch();
    if (next) setSession(next);
  }, []);

  const clear = useCallback(() => {
    mesaSession.clear();
    setSession(null);
  }, []);

  return { session, isActive: session !== null, touch, clear };
}
