/**
 * Service de mesas-config (legado `mesas_config`).
 * Mantido em paralelo a `mesas.service` (nova tabela `mesas` com QRCode)
 * porque ambos coexistem durante a migração multicanal.
 */

import { supabase } from "@/integrations/supabase/client";

export type MesaConfig = {
  id: string;
  numero: number;
  area: string;
  ordem: number;
  ativo: boolean;
};

export async function carregarMesas(tenantId: string): Promise<MesaConfig[]> {
  const { data } = await supabase
    .from("mesas_config")
    .select("id,numero,area,ordem,ativo")
    .eq("tenant_id", tenantId)
    .eq("ativo", true)
    .order("ordem");
  let lista = (data as MesaConfig[]) ?? [];

  if (lista.length === 0) {
    await supabase.rpc("seed_mesas_padrao" as never, { _tenant: tenantId } as never);
    const { data: novas } = await supabase
      .from("mesas_config")
      .select("id,numero,area,ordem,ativo")
      .eq("tenant_id", tenantId)
      .eq("ativo", true)
      .order("ordem");
    lista = (novas as MesaConfig[]) ?? [];
  }

  return lista;
}