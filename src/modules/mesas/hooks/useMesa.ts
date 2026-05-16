import { useEffect, useState } from "react";
import { getMesaPorToken } from "../services/mesas.service";
import type { MesaPorToken } from "../types/mesa.types";

/** Resolve uma mesa pelo token do QR. */
export function useMesa(token: string | null | undefined) {
  const [data, setData] = useState<MesaPorToken | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    getMesaPorToken(token)
      .then((m) => { if (!cancelled) setData(m); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : String(e)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token]);

  return { mesa: data, loading, error };
}
