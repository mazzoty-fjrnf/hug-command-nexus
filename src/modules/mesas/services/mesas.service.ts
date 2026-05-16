/**
 * Service de mesas — CRUD escopado por tenant.
 * Tipos da nova tabela "mesas" e RPC "get_mesa_by_token" ainda não estão
 * no types.ts gerado — usamos cast pontual aqui.
 */
import { supabase } from "@/integrations/supabase/client";
import type { Mesa, MesaPorToken } from "../types/mesa.types";

const sb = supabase as unknown as {
  from: (t: string) => any;
  rpc: (name: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
};

export async function listarMesas(tenantId: string): Promise<Mesa[]> {
  const { data, error } = await sb.from("mesas").select("*").eq("tenant_id", tenantId).order("numero");
  if (error) throw error as Error;
  return (data as Mesa[]) ?? [];
}

export async function getMesaPorToken(token: string): Promise<MesaPorToken | null> {
  const { data, error } = await sb.rpc("get_mesa_by_token", { _token: token });
  if (error) throw error as Error;
  const row = Array.isArray(data) ? data[0] : data;
  return (row as MesaPorToken) ?? null;
}

/**
 * Rotaciona o token QR de uma mesa via RPC `rotacionar_token_mesa`.
 * Apenas admin do tenant dono da mesa ou master conseguem executar (enforced no servidor).
 * Não afeta comandas em aberto — elas usam mesa_numero, não o token.
 */
export async function regenerarToken(mesaId: string): Promise<string> {
  const { data, error } = await sb.rpc("rotacionar_token_mesa", { _mesa_id: mesaId });
  if (error) throw error as Error;
  return String(data ?? "");
}

export function gerarToken(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}