/**
 * Helper para garantir que toda query Supabase seja escopada por tenant_id.
 *
 * Uso:
 *   import { tq } from "@/lib/tenant-query";
 *
 *   const { data } = await tq(tenantId).select("produtos", "id,nome,preco");
 *   await tq(tenantId).insert("pedidos", { numero: 1, modo: "balcao", ... });
 *
 * Cada operação injeta tenant_id automaticamente — nenhuma query
 * pode vazar dados de outro tenant.
 */
import { supabase } from "@/integrations/supabase/client";

type Row = Record<string, unknown>;

export function tq(tenantId: string | null | undefined) {
  if (!tenantId) {
    throw new Error(
      "tenant-query: tenantId é obrigatório. Esta operação não pode rodar sem tenant.",
    );
  }
  return {
    /** SELECT escopado: from(table).select(cols).eq("tenant_id", tenantId) */
    select(table: string, cols = "*") {
      // @ts-expect-error tipos dinâmicos do supabase-js
      return supabase.from(table).select(cols).eq("tenant_id", tenantId) as any;
    },
    /** INSERT com tenant_id já preenchido */
    insert<T extends Row | Row[]>(table: string, payload: T) {
      const withTenant = Array.isArray(payload)
        ? payload.map((r) => ({ ...r, tenant_id: tenantId }))
        : { ...(payload as Row), tenant_id: tenantId };
      // @ts-expect-error tipos dinâmicos
      return supabase.from(table).insert(withTenant) as any;
    },
    /** UPDATE escopado por tenant_id */
    update(table: string, patch: Row) {
      // @ts-expect-error tipos dinâmicos
      return supabase.from(table).update(patch).eq("tenant_id", tenantId) as any;
    },
    /** DELETE escopado por tenant_id */
    delete(table: string) {
      // @ts-expect-error tipos dinâmicos
      return supabase.from(table).delete().eq("tenant_id", tenantId) as any;
    },
  };
}
