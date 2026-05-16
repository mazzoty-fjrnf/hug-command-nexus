import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * Atendimento ao cliente — chatbot público do cardápio.
 *
 * - Sem auth (cliente final não está logado).
 * - Usa supabaseAdmin apenas para LEITURA de dados que já são públicos
 *   (tenant, configurações) ou via RPC pública (get_pedido_publico).
 * - Nunca expõe dados sensíveis: filtra por tenant_id e nunca devolve
 *   listas de pedidos, telefones, endereços de outros clientes.
 */

const ChatMessage = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(2000),
});

const ChatInput = z.object({
  tenantId: z.string().uuid(),
  messages: z.array(ChatMessage).min(1).max(20),
  pedidoId: z.string().uuid().nullable().optional(),
});

const STATUS_TXT: Record<string, string> = {
  novo: "recebido — aguardando a cozinha começar",
  preparo: "em preparo na cozinha",
  pronto: "pronto — saiu para entrega ou disponível para retirada",
  finalizado: "finalizado / entregue",
  cancelado: "cancelado",
};

function modoTxt(modo: string | null): string {
  if (modo === "delivery") return "entrega (delivery)";
  if (modo === "retirada") return "retirada no balcão";
  if (modo === "mesa") return "consumo na mesa";
  if (modo === "balcao") return "balcão";
  return modo ?? "—";
}

function calcEta(criadoEm: string | null, totalMin: number, status: string): {
  etaIso: string | null;
  restanteMin: number | null;
  texto: string;
} {
  if (status === "finalizado" || status === "cancelado") {
    return { etaIso: null, restanteMin: null, texto: "" };
  }
  if (!criadoEm) return { etaIso: null, restanteMin: null, texto: "" };
  const inicio = new Date(criadoEm).getTime();
  if (Number.isNaN(inicio)) return { etaIso: null, restanteMin: null, texto: "" };
  const eta = inicio + totalMin * 60_000;
  const restante = Math.round((eta - Date.now()) / 60_000);
  if (restante <= 0) {
    return {
      etaIso: new Date(eta).toISOString(),
      restanteMin: 0,
      texto: "previsão: a qualquer momento",
    };
  }
  return {
    etaIso: new Date(eta).toISOString(),
    restanteMin: restante,
    texto: `previsão de ${restante} min`,
  };
}

export const chatAtendimento = createServerFn({ method: "POST" })
  .inputValidator((input) => ChatInput.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY não configurada");

    // Carrega contexto do restaurante
    const { data: tenant } = await supabaseAdmin
      .from("tenants")
      .select("nome, telefone, endereco, ativo")
      .eq("id", data.tenantId)
      .maybeSingle();

    if (!tenant || !tenant.ativo) {
      return { reply: "Desculpe, este restaurante está indisponível no momento." };
    }

    const { data: cfg } = await supabaseAdmin
      .from("configuracoes")
      .select(
        "tempo_estimado_minutos,tempo_rush_adicional,modo_rush_ativo,delivery_ativo,balcao_ativo,mesa_ativo,taxa_entrega,horario_abertura,horario_fechamento",
      )
      .eq("tenant_id", data.tenantId)
      .maybeSingle();

    // Status do pedido (se informado)
    let pedidoCtx = "";
    if (data.pedidoId) {
      const { data: ped } = await supabaseAdmin
        .rpc("get_pedido_publico", { _id: data.pedidoId })
        .maybeSingle();
      if (ped && ped.tenant_id === data.tenantId) {
        const status = STATUS_TXT[ped.status] ?? ped.status;
        const tempoTotal = cfg?.modo_rush_ativo
          ? (cfg.tempo_estimado_minutos ?? 25) + (cfg.tempo_rush_adicional ?? 15)
          : (cfg?.tempo_estimado_minutos ?? 25);
        const eta = calcEta(ped.criado_em as string | null, tempoTotal, ped.status);
        pedidoCtx =
          `\n\nPEDIDO ATUAL DO CLIENTE:\n` +
          `- Número: #${ped.numero}\n` +
          `- Modo: ${modoTxt(ped.modo)}\n` +
          `- Status: ${status}\n` +
          (eta.texto ? `- Previsão de entrega/retirada: ${eta.texto}\n` : "") +
          `- Total: R$ ${Number(ped.total).toFixed(2).replace(".", ",")}\n` +
          `Quando o cliente perguntar do pedido, responda com base nesses dados, ` +
          `informando sempre a previsão de tempo quando ela estiver disponível.`;
      } else {
        pedidoCtx = `\n\nO cliente informou um pedido que não foi encontrado neste restaurante.`;
      }
    }

    const tempo =
      cfg?.modo_rush_ativo
        ? (cfg.tempo_estimado_minutos ?? 25) + (cfg.tempo_rush_adicional ?? 15)
        : (cfg?.tempo_estimado_minutos ?? 25);

    const canais: string[] = [];
    if (cfg?.delivery_ativo) canais.push("entrega (delivery)");
    if (cfg?.balcao_ativo) canais.push("retirada no balcão");
    if (cfg?.mesa_ativo) canais.push("consumo na mesa");

    const systemPrompt =
      `Você é o atendente virtual do restaurante "${tenant.nome}". ` +
      `Fale em português brasileiro, sempre cordial, simples, breve (máximo 3 frases por resposta). ` +
      `Não use emojis. Use "você", trate o cliente com gentileza.\n\n` +
      `REGRA CRÍTICA DE VENDAS: você NÃO recebe pedidos pelo chat. ` +
      `Quando o cliente quiser pedir algo, montar pedido, escolher pratos ou pagar, ` +
      `responda gentilmente que os pedidos são feitos pelo cardápio digital ` +
      `e oriente a clicar em "Ver cardápio" ou rolar a tela para ver os pratos. ` +
      `Nunca invente preços, pratos ou promoções.\n\n` +
      `INFORMAÇÕES DO RESTAURANTE:\n` +
      `- Nome: ${tenant.nome}\n` +
      (tenant.endereco ? `- Endereço: ${tenant.endereco}\n` : "") +
      (tenant.telefone ? `- Telefone: ${tenant.telefone}\n` : "") +
      (canais.length ? `- Canais disponíveis: ${canais.join(", ")}\n` : "") +
      (cfg?.taxa_entrega != null ? `- Taxa de entrega: R$ ${Number(cfg.taxa_entrega).toFixed(2).replace(".", ",")}\n` : "") +
      `- Tempo médio de preparo: ~${tempo} minutos${cfg?.modo_rush_ativo ? " (movimento intenso agora)" : ""}\n` +
      (cfg?.horario_abertura && cfg?.horario_fechamento
        ? `- Horário: ${String(cfg.horario_abertura).slice(0, 5)} às ${String(cfg.horario_fechamento).slice(0, 5)}\n`
        : "") +
      pedidoCtx;

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          ...data.messages,
        ],
      }),
    });

    if (resp.status === 429) {
      return { reply: "Estou com muitas conversas agora. Tenta de novo em alguns segundos, por favor." };
    }
    if (resp.status === 402) {
      return { reply: "Atendimento automático temporariamente indisponível. Você pode pedir direto pelo cardápio." };
    }
    if (!resp.ok) {
      return { reply: "Tive um probleminha aqui. Pode repetir, por favor?" };
    }

    const json = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const reply = json.choices?.[0]?.message?.content?.trim()
      ?? "Desculpe, não entendi. Pode reformular?";
    return { reply };
  });

/** Consulta pública do status — usada pelo widget para auto-atualizar. */
export const consultarStatusPedido = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({
      tenantId: z.string().uuid(),
      pedidoId: z.string().uuid(),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const { data: ped } = await supabaseAdmin
      .rpc("get_pedido_publico", { _id: data.pedidoId })
      .maybeSingle();
    if (!ped || ped.tenant_id !== data.tenantId) return { found: false as const };
    const { data: cfg } = await supabaseAdmin
      .from("configuracoes")
      .select("tempo_estimado_minutos,tempo_rush_adicional,modo_rush_ativo")
      .eq("tenant_id", data.tenantId)
      .maybeSingle();
    const tempoTotal = cfg?.modo_rush_ativo
      ? (cfg.tempo_estimado_minutos ?? 25) + (cfg.tempo_rush_adicional ?? 15)
      : (cfg?.tempo_estimado_minutos ?? 25);
    const eta = calcEta(ped.criado_em as string | null, tempoTotal, ped.status);
    return {
      found: true as const,
      numero: ped.numero,
      status: ped.status as string,
      modo: ped.modo as string,
      total: Number(ped.total),
      etaIso: eta.etaIso,
      etaRestanteMin: eta.restanteMin,
      rush: !!cfg?.modo_rush_ativo,
    };
  });