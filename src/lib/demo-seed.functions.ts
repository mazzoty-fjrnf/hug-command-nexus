/**
 * Server function de demonstração: simula o fluxo completo
 * (pedido → KDS → pronto → finalizado → pagamento) em um clique.
 *
 * Restrita ao tenant slug='demo' por segurança — usa supabaseAdmin
 * (bypass RLS) para que /demo1 funcione sem login.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const Input = z.object({
  mesaNumero: z.string().min(1).max(8).regex(/^[0-9]+$/),
});

export const simularPedidoCompleto = createServerFn({ method: "POST" })
  .inputValidator((raw) => Input.parse(raw))
  .handler(async ({ data }) => {
    const SLUG = "demo";

    // 1. Tenant
    const { data: tenant, error: tErr } = await supabaseAdmin
      .from("tenants")
      .select("id, slug, ativo")
      .eq("slug", SLUG)
      .maybeSingle();
    if (tErr) throw new Error(tErr.message);
    if (!tenant || !tenant.ativo) throw new Error("Tenant demo indisponível");

    // 2. Produtos (3 aleatórios ativos)
    const { data: produtos, error: pErr } = await supabaseAdmin
      .from("produtos")
      .select("id, nome, preco")
      .eq("tenant_id", tenant.id)
      .eq("ativo", true)
      .limit(20);
    if (pErr) throw new Error(pErr.message);
    if (!produtos || produtos.length === 0)
      throw new Error("Sem produtos no tenant demo");

    const escolhidos = [...produtos]
      .sort(() => Math.random() - 0.5)
      .slice(0, Math.min(3, produtos.length));

    const itens = escolhidos.map((p) => {
      const qtd = 1 + Math.floor(Math.random() * 2);
      return {
        produto_id: p.id,
        nome: p.nome,
        quantidade: qtd,
        preco_unitario: Number(p.preco),
        subtotal: Number(p.preco) * qtd,
      };
    });
    const total = itens.reduce((s, i) => s + i.subtotal, 0);

    // 3. Próximo número
    const { data: ultimo } = await supabaseAdmin
      .from("pedidos")
      .select("numero")
      .eq("tenant_id", tenant.id)
      .order("numero", { ascending: false })
      .limit(1)
      .maybeSingle();
    const numero = ((ultimo?.numero as number | undefined) ?? 0) + 1;

    // 4. Comanda da mesa (reaproveita aberta ou cria)
    const { data: comandaExistente } = await supabaseAdmin
      .from("comandas_mesa")
      .select("id, total")
      .eq("tenant_id", tenant.id)
      .eq("mesa_numero", data.mesaNumero)
      .eq("status", "aberta")
      .maybeSingle();

    let comandaId = comandaExistente?.id as string | undefined;
    if (!comandaId) {
      const { data: nova, error: cErr } = await supabaseAdmin
        .from("comandas_mesa")
        .insert({
          tenant_id: tenant.id,
          mesa_numero: data.mesaNumero,
          status: "aberta",
          total,
          pessoas: 2,
        })
        .select("id")
        .single();
      if (cErr) throw new Error(cErr.message);
      comandaId = nova.id;
    }

    // 5. Pedido (status 'novo')
    const { data: pedido, error: peErr } = await supabaseAdmin
      .from("pedidos")
      .insert({
        tenant_id: tenant.id,
        numero,
        modo: "mesa",
        canal: "mesa",
        status: "novo",
        mesa_numero: data.mesaNumero,
        cliente_nome: "Cliente demo",
        pessoas: 2,
        total,
        comanda_id: comandaId,
        origem: "demo-seed",
      })
      .select("id, numero")
      .single();
    if (peErr) throw new Error(peErr.message);

    // 6. Itens
    const { error: iErr } = await supabaseAdmin.from("itens_pedido").insert(
      itens.map((it) => ({
        ...it,
        tenant_id: tenant.id,
        pedido_id: pedido.id,
      })),
    );
    if (iErr) throw new Error(iErr.message);

    // 7. Avança status com timestamps espaçados para timeline realista
    const t0 = Date.now();
    const offsets: Record<string, number> = {
      novo: 0,
      preparo: 30_000,      // +30s
      pronto: 8 * 60_000,   // +8min
      finalizado: 12 * 60_000, // +12min
      fechada: 13 * 60_000, // +13min
      pago: 14 * 60_000,    // +14min
    };
    const ts = (k: keyof typeof offsets) =>
      new Date(t0 - offsets.pago + offsets[k]).toISOString();
    // ⇒ "pago" cai em agora; etapas anteriores são deslocadas para o passado

    // Registra a transição inicial "novo"
    await supabaseAdmin.from("historico_status_pedido").insert({
      tenant_id: tenant.id,
      pedido_id: pedido.id,
      status_anterior: null,
      status_novo: "novo",
      criado_em: ts("novo"),
    });

    for (const status of ["preparo", "pronto", "finalizado"] as const) {
      const { error } = await supabaseAdmin
        .from("pedidos")
        .update({ status, atualizado_em: ts(status) })
        .eq("id", pedido.id);
      if (error) throw new Error(error.message);
      await supabaseAdmin.from("historico_status_pedido").insert({
        tenant_id: tenant.id,
        pedido_id: pedido.id,
        status_anterior:
          status === "preparo"
            ? "novo"
            : status === "pronto"
              ? "preparo"
              : "pronto",
        status_novo: status,
        criado_em: ts(status),
      });
    }

    // 8. Fecha comanda
    const { error: fcErr } = await supabaseAdmin
      .from("comandas_mesa")
      .update({
        status: "fechada",
        fechada_em: ts("fechada"),
        total,
      })
      .eq("id", comandaId);
    if (fcErr) throw new Error(fcErr.message);

    // 9. Pagamento (PIX)
    const { error: pagErr } = await supabaseAdmin.from("pagamentos").insert({
      tenant_id: tenant.id,
      pedido_id: pedido.id,
      comanda_id: comandaId,
      forma: "pix",
      valor: total,
      status: "pago",
      criado_em: ts("pago"),
    });
    if (pagErr) throw new Error(pagErr.message);

    // 10. Movimentação de caixa (entrada)
    const { error: movErr } = await supabaseAdmin
      .from("movimentacoes_caixa")
      .insert({
        tenant_id: tenant.id,
        comanda_id: comandaId,
        tipo: "entrada",
        valor: total,
        motivo: `Pedido #${pedido.numero} (demo)`,
      });
    if (movErr) throw new Error(movErr.message);

    return {
      pedidoId: pedido.id as string,
      numero: pedido.numero as number,
      mesa: data.mesaNumero,
      total,
      itens: itens.length,
    };
  });
