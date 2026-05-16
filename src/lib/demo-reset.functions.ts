/**
 * Server function: limpa todos os dados transacionais do tenant demo
 * (pedidos, itens, comandas, pagamentos, movimentações, histórico, chamadas).
 * Restrita ao tenant slug='demo'. Não toca em produtos, categorias ou mesas.
 */
import { createServerFn } from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const reiniciarDemo = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ ok: true; tenantId: string }> => {
    const { data: tenant, error: tErr } = await supabaseAdmin
      .from("tenants")
      .select("id")
      .eq("slug", "demo")
      .maybeSingle();
    if (tErr) throw new Error(tErr.message);
    if (!tenant) throw new Error("Tenant demo indisponível");

    const tid = tenant.id as string;

    // Ordem importa por dependências lógicas (FK não existe, mas mantemos coerência)
    const tabelas = [
      "historico_status_pedido",
      "itens_pedido",
      "pagamentos",
      "movimentacoes_caixa",
      "chamadas_garcom",
      "avaliacoes",
      "notificacoes_outbox",
      "print_jobs",
      "pedidos",
      "comandas_mesa",
    ] as const;

    for (const t of tabelas) {
      const { error } = await supabaseAdmin
        .from(t)
        .delete()
        .eq("tenant_id", tid);
      if (error) throw new Error(`${t}: ${error.message}`);
    }

    return { ok: true, tenantId: tid };
  },
);
