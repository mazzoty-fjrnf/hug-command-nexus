import { useState } from "react";
import { toast } from "sonner";
import { useTenant } from "@/hooks/use-tenant";
import { fiscalService } from "../services/fiscal.service";
import type { EmitirNotaInput, NotaFiscal } from "../types/fiscal.types";

interface UseEmitirNotaReturn {
  emitir: (input: EmitirNotaInput) => Promise<NotaFiscal | null>;
  loading: boolean;
  error: string | null;
  nota: NotaFiscal | null;
}

export function useEmitirNota(): UseEmitirNotaReturn {
  const { tenant } = useTenant();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nota, setNota] = useState<NotaFiscal | null>(null);

  async function emitir(input: EmitirNotaInput) {
    if (!tenant?.id) {
      const msg = "Restaurante não identificado.";
      setError(msg);
      toast.error(msg);
      return null;
    }
    setLoading(true);
    setError(null);
    try {
      const criada = await fiscalService.emitirNota(tenant.id, input);
      setNota(criada);
      toast.success("Nota enviada para emissão");
      return criada;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Falha ao emitir nota";
      setError(msg);
      toast.error(msg);
      return null;
    } finally {
      setLoading(false);
    }
  }

  return { emitir, loading, error, nota };
}
