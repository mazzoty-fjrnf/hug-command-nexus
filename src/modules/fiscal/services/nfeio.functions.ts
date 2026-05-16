/**
 * Server functions de integração com a API NFe.io.
 *
 * CRÍTICO: Este arquivo só executa no servidor. A `nfeio_api_key` jamais
 * vai para o navegador. O cliente chama essas funções via `useServerFn`.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { StatusNota } from "../types/fiscal.types";

/** Schema do input público (re-exportado para o wrapper cliente). */
export const EmitirNfceInputSchema = z.object({
  nota_id: z.string().uuid(),
  cpf_cnpj: z.string().min(11).max(20).optional(),
  nome_destinatario: z.string().max(120).optional(),
  email_destinatario: z.string().email().max(160).optional(),
  forma_pagamento: z.enum(["cash", "credit", "debit", "pix"]).optional(),
  itens: z
    .array(
      z.object({
        descricao: z.string().min(1).max(120),
        quantidade: z.number().positive(),
        valor_unitario: z.number().nonnegative(),
        ncm: z.string().min(2).max(10).optional(),
        cfop: z.string().min(4).max(4).optional(),
      }),
    )
    .min(1)
    .max(200),
  valor_total: z.number().positive(),
});
export type EmitirNfceInput = z.infer<typeof EmitirNfceInputSchema>;

const NFEIO_BASE = "https://api.nfe.io/v1";

function mapStatus(raw: string | undefined | null): StatusNota {
  const s = (raw ?? "").toLowerCase();
  if (s.includes("issued") || s.includes("authorized")) return "emitida";
  if (s.includes("cancel")) return "cancelada";
  if (s.includes("error") || s.includes("failed") || s.includes("rejected"))
    return "erro";
  if (s.includes("processing") || s.includes("waiting") || s.includes("pending"))
    return "processando";
  return "processando";
}

/**
 * Dispara a emissão de uma NFC-e na NFe.io.
 * Lê as credenciais do tenant via Supabase (RLS), chama a API e
 * atualiza o registro `notas_fiscais` com `nfeio_id` + status.
 */
export const emitirNfceServer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: EmitirNfceInput) => EmitirNfceInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;

    // 1) Carrega a nota (RLS garante o tenant)
    const { data: nota, error: notaErr } = await supabase
      .from("notas_fiscais")
      .select("id, tenant_id, status")
      .eq("id", data.nota_id)
      .maybeSingle();
    if (notaErr) throw new Error(notaErr.message);
    if (!nota) throw new Error("Nota não encontrada");
    if (nota.status !== "pendente" && nota.status !== "erro") {
      throw new Error(`Nota já está em status "${nota.status}"`);
    }

    // 2) Carrega credenciais do tenant
    const { data: settings, error: setErr } = await supabase
      .from("tenant_settings")
      .select("nfeio_api_key, nfeio_company_id")
      .eq("tenant_id", nota.tenant_id)
      .maybeSingle();
    if (setErr) throw new Error(setErr.message);
    if (!settings?.nfeio_api_key || !settings?.nfeio_company_id) {
      const msg = "Credenciais da NFe.io não configuradas para este restaurante.";
      await supabase
        .from("notas_fiscais")
        .update({ status: "erro", mensagem_erro: msg })
        .eq("id", nota.id);
      throw new Error(msg);
    }

    // 3) Monta payload NFe.io
    const payload = {
      consumer:
        data.cpf_cnpj || data.nome_destinatario
          ? {
              cpfCnpj: data.cpf_cnpj,
              name: data.nome_destinatario,
              email: data.email_destinatario,
            }
          : undefined,
      items: data.itens.map((i) => ({
        description: i.descricao,
        quantity: i.quantidade,
        unitPrice: i.valor_unitario,
        cfop: i.cfop ?? "5102",
        ncm: i.ncm ?? "21069090",
      })),
      payment: {
        type: data.forma_pagamento ?? "cash",
        amount: data.valor_total,
      },
    };

    // 4) Chama NFe.io
    let nfeioId: string | undefined;
    let nfeioStatus: StatusNota = "processando";
    try {
      const res = await fetch(
        `${NFEIO_BASE}/companies/${encodeURIComponent(settings.nfeio_company_id)}/nfce`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${settings.nfeio_api_key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
      );
      const json = (await res.json().catch(() => ({}))) as {
        id?: string;
        status?: string;
        message?: string;
      };
      if (!res.ok) {
        const msg = json.message ?? `NFe.io ${res.status}`;
        const { data: tentRow } = await supabase
          .from("notas_fiscais")
          .select("tentativas")
          .eq("id", nota.id)
          .maybeSingle();
        await supabase
          .from("notas_fiscais")
          .update({
            status: "erro",
            mensagem_erro: msg,
            tentativas: (tentRow?.tentativas ?? 0) + 1,
          })
          .eq("id", nota.id);
        throw new Error(msg);
      }
      nfeioId = json.id;
      nfeioStatus = mapStatus(json.status);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Falha ao chamar NFe.io";
      await supabase
        .from("notas_fiscais")
        .update({ status: "erro", mensagem_erro: msg })
        .eq("id", nota.id);
      throw new Error(msg);
    }

    // 5) Atualiza nota com retorno
    const { error: updErr } = await supabase
      .from("notas_fiscais")
      .update({
        nfeio_id: nfeioId,
        status: nfeioStatus,
        mensagem_erro: null,
      })
      .eq("id", nota.id);
    if (updErr) throw new Error(updErr.message);

    return { nota_id: nota.id, nfeio_id: nfeioId, status: nfeioStatus };
  });

/**
 * Consulta o status atual de uma nota na NFe.io e atualiza o banco.
 */
export const consultarStatusNfceServer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ nota_id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;

    const { data: nota, error } = await supabase
      .from("notas_fiscais")
      .select("id, tenant_id, nfeio_id, status")
      .eq("id", data.nota_id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!nota) throw new Error("Nota não encontrada");
    if (!nota.nfeio_id) return { status: nota.status as StatusNota };

    const { data: settings } = await supabase
      .from("tenant_settings")
      .select("nfeio_api_key, nfeio_company_id")
      .eq("tenant_id", nota.tenant_id)
      .maybeSingle();
    if (!settings?.nfeio_api_key || !settings?.nfeio_company_id) {
      return { status: nota.status as StatusNota };
    }

    const res = await fetch(
      `${NFEIO_BASE}/companies/${encodeURIComponent(settings.nfeio_company_id)}/nfce/${encodeURIComponent(nota.nfeio_id)}`,
      { headers: { Authorization: `Bearer ${settings.nfeio_api_key}` } },
    );
    if (!res.ok) {
      return { status: nota.status as StatusNota };
    }
    const json = (await res.json().catch(() => ({}))) as {
      status?: string;
      number?: string;
      series?: string;
      accessKey?: string;
      pdf?: { url?: string };
      xml?: { url?: string };
      message?: string;
    };

    const status = mapStatus(json.status);
    const patch: {
      status: StatusNota;
      numero_nota?: string;
      serie?: string;
      chave_acesso?: string;
      pdf_url?: string;
      xml_url?: string;
      emitida_em?: string;
      cancelada_em?: string;
      mensagem_erro?: string;
    } = { status };
    if (json.number) patch.numero_nota = json.number;
    if (json.series) patch.serie = json.series;
    if (json.accessKey) patch.chave_acesso = json.accessKey;
    if (json.pdf?.url) patch.pdf_url = json.pdf.url;
    if (json.xml?.url) patch.xml_url = json.xml.url;
    if (status === "emitida") patch.emitida_em = new Date().toISOString();
    if (status === "cancelada") patch.cancelada_em = new Date().toISOString();
    if (status === "erro" && json.message) patch.mensagem_erro = json.message;

    await supabase.from("notas_fiscais").update(patch).eq("id", nota.id);
    return patch;
  });
