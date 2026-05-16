import { getStatusEtotal, listarPedidosAtivos, marcarComandaFechada } from "../services/comandas.service";
import { registrarAuditoria } from "@/lib/auditoria";
import { supabase } from "@/integrations/supabase/client";
export async function fecharComanda(comandaId: string, usuarioId?: string | null): Promise<void> {
  const { data: comanda } = await getStatusEtotal(comandaId);
  if (!comanda || comanda.status !== "aberta") return;
  if (Number(comanda.total) <= 0) throw new Error("Comanda sem valor a cobrar");
  const { data: pendentes } = await listarPedidosAtivos(comandaId);
  if (pendentes && pendentes.length > 0) {
    throw new Error(`Existem ${pendentes.length} pedido(s) ainda em produção. Aguarde a cozinha finalizar antes de fechar a mesa.`);
  }
  await marcarComandaFechada(comandaId, usuarioId);
  const { data: c } = await supabase
    .from("comandas_mesa")
    .select("tenant_id, mesa_numero, total")
    .eq("id", comandaId)
    .maybeSingle();
  if (c?.tenant_id) {
    await registrarAuditoria({
      tenantId: c.tenant_id,
      acao: "comanda.fechar",
      alvoTipo: "comanda",
      alvoId: comandaId,
      detalhes: { mesa_numero: c.mesa_numero, total: c.total },
    });
  }
}
