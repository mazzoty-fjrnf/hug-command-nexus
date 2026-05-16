import { supabase } from "@/integrations/supabase/client";
import type { MovimentacaoInput } from "../types/caixa.types";
import { registrarAuditoria } from "@/lib/auditoria";
export async function listarMovimentacoes(tenantId: string) {
  const { data, error } = await supabase.from("movimentacoes_caixa").select("*")
    .eq("tenant_id", tenantId).order("criado_em", { ascending: false });
  if (error) throw error;
  return data ?? [];
}
export async function registrarMovimentacao(input: MovimentacaoInput) {
  const { data, error } = await supabase.from("movimentacoes_caixa").insert({
    tenant_id: input.tenantId, tipo: input.tipo, valor: input.valor,
    motivo: input.motivo ?? null, comanda_id: input.comandaId ?? null, usuario_id: input.usuarioId ?? null,
  }).select("*").single();
  if (error) throw error;
  // Auditar apenas ajustes manuais de caixa (sangria/suprimento), não entradas
  // operacionais de pedidos. Entrada/saída padrão fica fora para evitar ruído.
  if (input.tipo === "sangria" || input.tipo === "suprimento") {
    await registrarAuditoria({
      tenantId: input.tenantId,
      acao: input.tipo === "suprimento" ? "caixa.abrir" : "caixa.fechar",
      alvoTipo: "movimentacao_caixa",
      alvoId: data?.id,
      detalhes: { tipo: input.tipo, valor: input.valor, motivo: input.motivo ?? null },
    });
  }
  return data;
}
