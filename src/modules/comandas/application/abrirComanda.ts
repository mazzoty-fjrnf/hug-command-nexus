import { getComandaAberta, inserirComanda } from "../services/comandas.service";
import type { Comanda } from "../types/comanda.types";
export async function abrirComanda(tenantId: string, mesaNumero: string, usuarioId?: string | null): Promise<Comanda> {
  const { data, error } = await inserirComanda(tenantId, mesaNumero, usuarioId);
  if (!error && data) return data as Comanda;
  const existente = await getComandaAberta(tenantId, mesaNumero);
  if (existente) return existente;
  throw error ?? new Error("Não foi possível abrir a comanda");
}
