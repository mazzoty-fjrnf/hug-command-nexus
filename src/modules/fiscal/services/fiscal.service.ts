/**
 * Lógica de negócio fiscal — combina Supabase + server functions NFe.io.
 */
import { supabase } from "@/integrations/supabase/client";
import { nfeioService } from "./nfeio.service";
import { registrarAuditoria } from "@/lib/auditoria";
import type {
  EmitirNotaInput,
  NotaFiscal,
  StatusNota,
} from "../types/fiscal.types";

export const fiscalService = {
  async listarPorTenant(tenantId: string): Promise<NotaFiscal[]> {
    const { data, error } = await supabase
      .from("notas_fiscais")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("criado_em", { ascending: false });
    if (error) throw error;
    return (data ?? []) as NotaFiscal[];
  },

  async buscarPorId(id: string): Promise<NotaFiscal | null> {
    const { data, error } = await supabase
      .from("notas_fiscais")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return (data as NotaFiscal | null) ?? null;
  },

  async buscarPorPedido(pedidoId: string): Promise<NotaFiscal | null> {
    const { data, error } = await supabase
      .from("notas_fiscais")
      .select("*")
      .eq("pedido_id", pedidoId)
      .order("criado_em", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return (data as NotaFiscal | null) ?? null;
  },

  /**
   * Fluxo completo de emissão:
   *  1. cria registro `pendente`
   *  2. chama server fn que dispara NFe.io e atualiza `nfeio_id` + status
   *  3. retorna a nota atualizada
   */
  async emitirNota(
    tenantId: string,
    input: EmitirNotaInput,
  ): Promise<NotaFiscal> {
    const { data: nota, error } = await supabase
      .from("notas_fiscais")
      .insert({
        tenant_id: tenantId,
        pedido_id: input.pedido_id ?? null,
        comanda_id: input.comanda_id ?? null,
        tipo: input.tipo ?? "nfce",
        status: "pendente" satisfies StatusNota,
        cpf_cnpj: input.cpf_cnpj ?? null,
        nome_destinatario: input.nome_destinatario ?? null,
        email_destinatario: input.email_destinatario ?? null,
        valor_total: input.valor_total,
        valor_desconto: input.valor_desconto ?? 0,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await nfeioService.emitirNfce({
      nota_id: (nota as NotaFiscal).id,
      cpf_cnpj: input.cpf_cnpj,
      nome_destinatario: input.nome_destinatario,
      email_destinatario: input.email_destinatario,
      forma_pagamento: input.forma_pagamento,
      itens: input.itens,
      valor_total: input.valor_total,
    });

    const atualizada = await this.buscarPorId((nota as NotaFiscal).id);
    return atualizada ?? (nota as NotaFiscal);
  },

  async consultarStatus(notaId: string): Promise<NotaFiscal | null> {
    await nfeioService.consultarStatus(notaId);
    return this.buscarPorId(notaId);
  },

  /**
   * Stub de cancelamento — TODO: chamar server fn que aciona
   * DELETE /nfce/{nfeio_id} na NFe.io e atualiza status para 'cancelada'.
   *
   * Mesmo com o backend ainda pendente, qualquer tentativa é registrada
   * em `auditoria_tenant` para rastreabilidade forense.
   */
  async cancelarNota(notaId: string): Promise<NotaFiscal> {
    const nota = await this.buscarPorId(notaId);
    if (nota?.tenant_id) {
      await registrarAuditoria({
        tenantId: nota.tenant_id,
        acao: "nota_fiscal.cancelar",
        alvoTipo: "nota_fiscal",
        alvoId: notaId,
        detalhes: {
          nfeio_id: nota.nfeio_id ?? null,
          numero_nota: nota.numero_nota ?? null,
          status_anterior: nota.status,
          valor_total: nota.valor_total,
          tentativa: "stub_nao_implementado",
        },
      });
    }
    throw new Error("Cancelamento ainda não implementado");
  },
};
