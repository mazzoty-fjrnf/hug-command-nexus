import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

/**
 * Webhook da NFe.io — recebe POST com atualização de status de uma nota.
 *
 * URL pública estável: `/api/public/fiscal-webhook` no domínio publicado do projeto.
 *
 * Regras críticas:
 *  1. Validar HMAC-SHA256 (header `x-nfeio-signature`) com `NFEIO_WEBHOOK_SECRET`
 *     ANTES de qualquer lógica. Inválido → 401.
 *  2. Sempre responder 200 quando a assinatura é válida — erros internos
 *     são logados mas nunca vazam (NFe.io retentaria infinitamente em 4xx/5xx).
 *  3. Idempotente: o mesmo evento pode chegar várias vezes; reprocessar é seguro.
 */

const WebhookPayloadSchema = z.object({
  event: z.enum([
    "nfce.authorized",
    "nfce.error",
    "nfce.cancelled",
    "nfe.authorized",
    "nfe.error",
    "nfe.cancelled",
  ]),
  data: z.object({
    id: z.string(),
    status: z.string().optional(),
    number: z.string().optional(),
    series: z.string().optional(),
    accessKey: z.string().optional(),
    xmlUrl: z.string().url().optional(),
    pdfUrl: z.string().url().optional(),
    errorMessage: z.string().optional(),
    issuedAt: z.string().optional(),
  }),
});

type StatusInterno = "emitida" | "erro" | "cancelada";

function mapearStatus(event: string): StatusInterno {
  const map: Record<string, StatusInterno> = {
    "nfce.authorized": "emitida",
    "nfe.authorized": "emitida",
    "nfce.error": "erro",
    "nfe.error": "erro",
    "nfce.cancelled": "cancelada",
    "nfe.cancelled": "cancelada",
  };
  return map[event] ?? "erro";
}

function validarAssinatura(rawBody: string, signature: string, secret: string) {
  if (!signature || !secret) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  // Aceita tanto "abcd..." quanto "sha256=abcd..."
  const recebido = signature.startsWith("sha256=")
    ? signature.slice("sha256=".length)
    : signature;
  const a = Buffer.from(recebido, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

const REPLAY_WINDOW_MS = 5 * 60 * 1000;

/**
 * Anti-replay: rejeita se issuedAt fora da janela de 5 min.
 * Se issuedAt ausente, aceita (provider nem sempre envia).
 */
function dentroDaJanela(issuedAt: string | undefined): boolean {
  if (!issuedAt) return true;
  const t = Date.parse(issuedAt);
  if (Number.isNaN(t)) return true;
  return Math.abs(Date.now() - t) <= REPLAY_WINDOW_MS;
}

/**
 * Idempotência: se já processamos com sucesso este (origem, evento, payload.id),
 * retorna true e o caller responde 200 sem reprocessar.
 */
async function jaProcessado(evento: string, nfeioId: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("webhook_logs")
    .select("id")
    .eq("origem", "nfeio")
    .eq("evento", evento)
    .eq("status", "processado")
    .filter("payload->>id", "eq", nfeioId)
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("[fiscal-webhook] erro no dedupe lookup:", error);
    return false;
  }
  return !!data;
}

async function processarWebhook(rawBody: string) {
  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch (e) {
    console.error("[fiscal-webhook] JSON inválido:", e);
    await registrarLog("desconhecido", null, "erro", "json invalido");
    return;
  }

  const parsed = WebhookPayloadSchema.safeParse(json);
  if (!parsed.success) {
    console.error("[fiscal-webhook] payload inválido:", parsed.error.flatten());
    await registrarLog("desconhecido", json, "erro", "payload invalido");
    return;
  }

  const { event, data } = parsed.data;

  // Dedupe: se já processado com sucesso, ignora silenciosamente.
  if (await jaProcessado(event, data.id)) {
    return;
  }

  const status = mapearStatus(event);

  type NotaUpdate = Database["public"]["Tables"]["notas_fiscais"]["Update"];
  const update: NotaUpdate = {
    status,
    atualizado_em: new Date().toISOString(),
  };
  if (data.number) update.numero_nota = data.number;
  if (data.series) update.serie = data.series;
  if (data.accessKey) update.chave_acesso = data.accessKey;
  if (data.xmlUrl) update.xml_url = data.xmlUrl;
  if (data.pdfUrl) update.pdf_url = data.pdfUrl;
  if (data.errorMessage) update.mensagem_erro = data.errorMessage;
  if (data.issuedAt) update.emitida_em = data.issuedAt;
  if (status === "emitida" && !data.issuedAt) {
    update.emitida_em = new Date().toISOString();
  }
  if (status === "cancelada") {
    update.cancelada_em = new Date().toISOString();
  }

  const { error } = await supabaseAdmin
    .from("notas_fiscais")
    .update(update)
    .eq("nfeio_id", data.id);

  if (error) {
    console.error("[fiscal-webhook] erro ao atualizar nota:", error);
    await registrarLog(event, json, "erro", error.message);
    return;
  }

  await registrarLog(event, json, "processado", null);
}

async function registrarLog(
  evento: string,
  payload: unknown,
  status: "processado" | "erro",
  mensagemErro: string | null,
) {
  try {
    await supabaseAdmin.from("webhook_logs").insert({
      origem: "nfeio",
      evento,
      payload: (payload ?? null) as never,
      status,
      mensagem_erro: mensagemErro,
    });
  } catch (e) {
    console.error("[fiscal-webhook] falha ao gravar webhook_logs:", e);
  }
}

export const Route = createFileRoute("/api/public/fiscal-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawBody = await request.text();
        const signature = request.headers.get("x-nfeio-signature") ?? "";
        const secret = process.env.NFEIO_WEBHOOK_SECRET ?? "";

        if (!secret) {
          // Sem secret configurado — não há como validar. Não confiar no payload.
          console.error(
            "[fiscal-webhook] NFEIO_WEBHOOK_SECRET ausente; rejeitando.",
          );
          return new Response("Unauthorized", { status: 401 });
        }

        if (!validarAssinatura(rawBody, signature, secret)) {
          return new Response("Unauthorized", { status: 401 });
        }

        // Anti-replay: tenta extrair issuedAt do payload para validar janela
        // de 5 min. Payload inválido cai no processarWebhook (que loga e ignora).
        try {
          const peek = JSON.parse(rawBody) as {
            data?: { issuedAt?: string };
          };
          if (!dentroDaJanela(peek?.data?.issuedAt)) {
            return new Response("Replay window exceeded", { status: 401 });
          }
        } catch {
          // JSON inválido — deixa processarWebhook tratar/logar.
        }

        // Processa em background — sempre 200 após HMAC válido.
        processarWebhook(rawBody).catch((err) => {
          console.error("[fiscal-webhook] erro interno:", err);
        });

        return new Response("ok", { status: 200 });
      },
    },
  },
});