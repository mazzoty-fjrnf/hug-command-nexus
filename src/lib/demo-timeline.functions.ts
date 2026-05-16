/**
 * Server function: timeline de um pedido demo.
 * Lê pedido + histórico de status + comanda + pagamento e retorna eventos
 * ordenados com timestamps. Restrita ao tenant slug='demo'.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const Input = z.object({
  pedidoId: z.string().uuid(),
});

export type TimelineEvento = {
  chave: string;
  rotulo: string;
  descricao: string;
  ts: string; // ISO
};

export const getPedidoTimeline = createServerFn({ method: "POST" })
  .inputValidator((raw) => Input.parse(raw))
  .handler(async ({ data }): Promise<{
    numero: number;
    mesa: string | null;
    total: number;
    eventos: TimelineEvento[];
  }> => {
    const { data: tenant } = await supabaseAdmin
      .from("tenants")
      .select("id")
      .eq("slug", "demo")
      .maybeSingle();
    if (!tenant) throw new Error("Tenant demo indisponível");

    const { data: pedido, error: pErr } = await supabaseAdmin
      .from("pedidos")
      .select("id, numero, mesa_numero, total, comanda_id, criado_em")
      .eq("id", data.pedidoId)
      .eq("tenant_id", tenant.id)
      .maybeSingle();
    if (pErr) throw new Error(pErr.message);
    if (!pedido) throw new Error("Pedido não encontrado");

    const { data: historico } = await supabaseAdmin
      .from("historico_status_pedido")
      .select("status_novo, criado_em")
      .eq("pedido_id", pedido.id)
      .order("criado_em", { ascending: true });

    const { data: comanda } = pedido.comanda_id
      ? await supabaseAdmin
          .from("comandas_mesa")
          .select("fechada_em")
          .eq("id", pedido.comanda_id)
          .maybeSingle()
      : { data: null };

    const { data: pagamento } = await supabaseAdmin
      .from("pagamentos")
      .select("criado_em, forma, status")
      .eq("pedido_id", pedido.id)
      .order("criado_em", { ascending: false })
      .limit(1)
      .maybeSingle();

    const eventos: TimelineEvento[] = [];

    const enviadoTs =
      historico?.find((h) => h.status_novo === "novo")?.criado_em ??
      pedido.criado_em;
    eventos.push({
      chave: "enviado",
      rotulo: "Pedido enviado",
      descricao: "Cliente confirmou o pedido pelo cardápio",
      ts: enviadoTs,
    });

    const preparo = historico?.find((h) => h.status_novo === "preparo");
    if (preparo)
      eventos.push({
        chave: "preparo",
        rotulo: "Em preparo",
        descricao: "Cozinha aceitou e começou o preparo",
        ts: preparo.criado_em!,
      });

    const pronto = historico?.find((h) => h.status_novo === "pronto");
    if (pronto)
      eventos.push({
        chave: "pronto",
        rotulo: "Pronto na cozinha",
        descricao: "KDS marcou todos os itens como prontos",
        ts: pronto.criado_em!,
      });

    const finalizado = historico?.find((h) => h.status_novo === "finalizado");
    if (finalizado)
      eventos.push({
        chave: "entregue",
        rotulo: "Entregue na mesa",
        descricao: "Garçom confirmou a entrega",
        ts: finalizado.criado_em!,
      });

    if (comanda?.fechada_em)
      eventos.push({
        chave: "fechada",
        rotulo: "Comanda fechada",
        descricao: "Conta solicitada e fechada no salão",
        ts: comanda.fechada_em,
      });

    if (pagamento?.criado_em)
      eventos.push({
        chave: "pago",
        rotulo: "Pagamento registrado",
        descricao: `Forma: ${pagamento.forma ?? "—"} · ${pagamento.status}`,
        ts: pagamento.criado_em,
      });

    eventos.sort((a, b) => +new Date(a.ts) - +new Date(b.ts));

    return {
      numero: pedido.numero as number,
      mesa: (pedido.mesa_numero as string | null) ?? null,
      total: Number(pedido.total),
      eventos,
    };
  });
