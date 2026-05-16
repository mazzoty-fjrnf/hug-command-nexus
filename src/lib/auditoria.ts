import { supabase } from "@/integrations/supabase/client";

export type AuditoriaAcao =
  | "pedido.cancelar"
  | "pedido.reabrir"
  | "pedido.editar"
  | "comanda.fechar"
  | "comanda.reabrir"
  | "caixa.abrir"
  | "caixa.fechar"
  | "produto.editar"
  | "produto.remover"
  | "usuario.criar"
  | "usuario.remover"
  | "usuario.alterar_papel"
  | "config.alterar"
  | "nota_fiscal.cancelar"
  | "login.admin"
  | "login.universal"
  | "login.success"
  | "login.fail"
  | "tenant.switch"
  | "senha.recuperar"
  | "senha.redefinir";

export interface AuditoriaInput {
  tenantId: string;
  acao: AuditoriaAcao;
  alvoTipo?: string;
  alvoId?: string;
  detalhes?: Record<string, unknown>;
}

/**
 * Registra ação operacional sensível em `auditoria_tenant`.
 *
 * Não falha o fluxo principal: erros vão para console e são silenciados.
 * RLS garante que apenas usuários do próprio tenant (ou master) consigam
 * inserir/ler — chamadas com tenantId errado são rejeitadas pelo banco.
 */
export async function registrarAuditoria(input: AuditoriaInput): Promise<void> {
  try {
    const { data: sess } = await supabase.auth.getSession();
    const email = sess.session?.user.email;
    if (!email) return;

    const { data: u } = await supabase
      .from("usuarios")
      .select("papel")
      .eq("email", email)
      .maybeSingle();

    await supabase.from("auditoria_tenant").insert({
      tenant_id: input.tenantId,
      ator_email: email,
      ator_papel: u?.papel ?? null,
      acao: input.acao,
      alvo_tipo: input.alvoTipo ?? null,
      alvo_id: input.alvoId ?? null,
      detalhes: (input.detalhes ?? null) as never,
    });
  } catch (err) {
    // Auditoria nunca quebra o fluxo principal.
    // eslint-disable-next-line no-console
    console.warn("[auditoria] falha ao registrar:", err);
  }
}