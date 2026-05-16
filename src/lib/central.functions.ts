import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertPasswordNotPwned } from "@/lib/hibp";

/**
 * Política de acesso:
 *  - Toda função usa `requireSupabaseAuth` (cliente publishable + JWT do usuário logado).
 *  - `assertMaster` valida via JWT (claims.email) que o usuário tem papel='master'
 *    na tabela `usuarios`, usando o cliente padrão (RLS).
 *  - Operações de banco usam `context.supabase` (RLS já permite master).
 *  - Nenhum import de `client.server.ts` ou uso de SUPABASE_SERVICE_ROLE_KEY.
 *  - Operações que exigiriam auth.admin.* (criar usuário, gerar magic link, trocar senha)
 *    foram reescritas usando o fluxo padrão do Supabase Auth (signUp / signInWithOtp /
 *    resetPasswordForEmail) — todas via cliente publishable.
 */

type AuthCtx = {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  userId: string;
  claims: { email?: string } & Record<string, unknown>;
};

async function assertMaster(context: {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  claims: Record<string, unknown>;
}): Promise<string> {
  const email = (context.claims as { email?: string }).email;
  if (!email) throw new Error("Sessão sem e-mail");

  const { data, error } = await context.supabase
    .from("usuarios")
    .select("papel")
    .eq("email", email)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data || (data as { papel: string }).papel !== "master") {
    throw new Error("Acesso restrito ao master");
  }
  return email;
}

// ---------- Stats centrais ----------
export const getCentralStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertMaster(context as unknown as AuthCtx);
    const sb = context.supabase;

    const hojeInicio = new Date();
    hojeInicio.setHours(0, 0, 0, 0);
    const mesInicio = new Date();
    mesInicio.setDate(1);
    mesInicio.setHours(0, 0, 0, 0);

    const [tenants, ativos, pedidosHoje, faturamentoMes] = await Promise.all([
      sb.from("tenants").select("id", { count: "exact", head: true }),
      sb.from("tenants").select("id", { count: "exact", head: true }).eq("ativo", true),
      sb
        .from("pedidos")
        .select("id", { count: "exact", head: true })
        .gte("criado_em", hojeInicio.toISOString()),
      sb
        .from("pedidos")
        .select("total")
        .gte("criado_em", mesInicio.toISOString())
        .neq("status", "cancelado"),
    ]);

    const faturamento =
      (faturamentoMes.data as { total: number | null }[] | null)?.reduce(
        (acc, p) => acc + Number(p.total ?? 0),
        0,
      ) ?? 0;

    return {
      totalTenants: tenants.count ?? 0,
      tenantsAtivos: ativos.count ?? 0,
      pedidosHoje: pedidosHoje.count ?? 0,
      faturamentoMes: faturamento,
    };
  });

// ---------- Listar tenants com pedidos do mês ----------
export const listTenantsWithStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertMaster(context as unknown as AuthCtx);
    const sb = context.supabase;

    const mesInicio = new Date();
    mesInicio.setDate(1);
    mesInicio.setHours(0, 0, 0, 0);

    const { data: tenants, error } = await sb
      .from("tenants")
      .select("id, slug, nome, plano, ativo, cor_principal, telefone, criado_em")
      .order("criado_em", { ascending: false });
    if (error) throw new Error(error.message);

    const { data: pedidos } = await sb
      .from("pedidos")
      .select("tenant_id")
      .gte("criado_em", mesInicio.toISOString());

    const counts = new Map<string, number>();
    (pedidos as { tenant_id: string }[] | null)?.forEach((p) => {
      counts.set(p.tenant_id, (counts.get(p.tenant_id) ?? 0) + 1);
    });

    const { data: admins } = await sb
      .from("usuarios")
      .select("tenant_id, email")
      .eq("papel", "admin");
    const adminMap = new Map<string, string>();
    (admins as { tenant_id: string | null; email: string }[] | null)?.forEach((u) => {
      if (u.tenant_id) adminMap.set(u.tenant_id, u.email);
    });

    type TenantRow = {
      id: string;
      slug: string;
      nome: string;
      plano: string;
      ativo: boolean;
      cor_principal: string;
      telefone: string | null;
      criado_em: string;
    };
    return ((tenants as TenantRow[]) ?? []).map((t) => ({
      ...t,
      pedidos_mes: counts.get(t.id) ?? 0,
      admin_email: adminMap.get(t.id) ?? null,
    }));
  });

// ---------- Criar tenant + admin ----------
const createSchema = z.object({
  nome: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9-]+$/, "Slug deve conter apenas letras minúsculas, números e hífen"),
  plano: z.string().trim().min(1).max(40),
  admin_email: z.string().trim().email().max(255),
  admin_password: z
    .string()
    .min(8)
    .max(72)
    .regex(/[a-z]/, "A senha precisa de uma letra minúscula")
    .regex(/[A-Z]/, "A senha precisa de uma letra maiúscula")
    .regex(/[0-9]/, "A senha precisa de um número")
    .regex(/[!@#$%^&*()_+\-=\[\]{};':"|<>?,./`~]/, "A senha precisa de um caractere especial"),
});

export const createTenantWithAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => createSchema.parse(d))
  .handler(async ({ data, context }) => {
    const email = await assertMaster(context as unknown as AuthCtx);
    const sb = context.supabase;

    const { data: existing } = await sb
      .from("tenants")
      .select("id")
      .eq("slug", data.slug)
      .maybeSingle();
    if (existing) throw new Error("Slug já existe");

    await assertPasswordNotPwned(data.admin_password);

    const { data: tenant, error: tErr } = await sb
      .from("tenants")
      .insert({ nome: data.nome, slug: data.slug, plano: data.plano })
      .select()
      .single();
    if (tErr || !tenant) throw new Error(tErr?.message ?? "Falha ao criar tenant");
    const tenantRow = tenant as { id: string };

    // Cria o usuário Auth via signUp padrão (sem service role). Se confirmação por
    // e-mail estiver desabilitada no projeto, o usuário já fica ativo.
    const { error: aErr } = await sb.auth.signUp({
      email: data.admin_email,
      password: data.admin_password,
    });
    if (aErr && !aErr.message.toLowerCase().includes("already")) {
      throw new Error(aErr.message);
    }

    await sb.from("usuarios").insert({
      tenant_id: tenantRow.id,
      email: data.admin_email,
      papel: "admin",
      nome: data.nome,
    });

    await sb.from("configuracoes").insert({ tenant_id: tenantRow.id });

    await audit(sb, email, "tenant.criado", "tenant", tenantRow.id, {
      nome: data.nome,
      slug: data.slug,
      plano: data.plano,
      admin_email: data.admin_email,
    });

    return { ok: true, tenant_id: tenantRow.id };
  });

// ---------- Atualizar tenant ----------
const updateSchema = z.object({
  id: z.string().uuid(),
  nome: z.string().trim().min(2).max(80),
  plano: z.string().trim().min(1).max(40),
  admin_email: z.string().trim().email().max(255).optional(),
});

export const updateTenant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => updateSchema.parse(d))
  .handler(async ({ data, context }) => {
    const email = await assertMaster(context as unknown as AuthCtx);
    const sb = context.supabase;
    const { data: antes } = await sb
      .from("tenants")
      .select("nome, plano")
      .eq("id", data.id)
      .maybeSingle();
    const { error } = await sb
      .from("tenants")
      .update({ nome: data.nome, plano: data.plano })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    await audit(sb, email, "tenant.atualizado", "tenant", data.id, {
      antes: antes ?? null,
      depois: { nome: data.nome, plano: data.plano },
    });
    return { ok: true };
  });

// ---------- Toggle status ----------
export const toggleTenantStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), ativo: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const email = await assertMaster(context as unknown as AuthCtx);
    const sb = context.supabase;
    const { error } = await sb
      .from("tenants")
      .update({ ativo: data.ativo })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    await audit(sb, email, data.ativo ? "tenant.reativado" : "tenant.desativado", "tenant", data.id, {
      ativo: data.ativo,
    });
    return { ok: true };
  });

// ---------- Impersonar admin (envia magic link por e-mail) ----------
export const impersonateAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ tenant_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const email = await assertMaster(context as unknown as AuthCtx);

    const { data: admin } = await context.supabase
      .from("usuarios")
      .select("email")
      .eq("tenant_id", data.tenant_id)
      .eq("papel", "admin")
      .maybeSingle();
    const adminRow = admin as { email: string } | null;
    if (!adminRow?.email) throw new Error("Admin não encontrado para este tenant");

    const origin = process.env.SITE_URL || "";
    const { error } = await context.supabase.auth.signInWithOtp({
      email: adminRow.email,
      options: { emailRedirectTo: `${origin}/admin` },
    });
    if (error) throw new Error(error.message);
    await audit(context.supabase, email, "tenant.impersonate", "tenant", data.tenant_id, {
      admin_email: adminRow.email,
    });
    return {
      ok: true,
      email: adminRow.email,
      message: "Link de acesso enviado para o e-mail do admin.",
    };
  });

// ---------- Reset senha admin (envia e-mail de redefinição) ----------
export const resetAdminPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ tenant_id: z.string().uuid(), nova_senha: z.string().min(8).max(72).optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const email = await assertMaster(context as unknown as AuthCtx);

    const { data: admin } = await context.supabase
      .from("usuarios")
      .select("email")
      .eq("tenant_id", data.tenant_id)
      .eq("papel", "admin")
      .maybeSingle();
    const adminRow = admin as { email: string } | null;
    if (!adminRow?.email) throw new Error("Admin não encontrado");

    const origin = process.env.SITE_URL || "";
    const { error } = await context.supabase.auth.resetPasswordForEmail(adminRow.email, {
      redirectTo: `${origin}/admin/reset-senha`,
    });
    if (error) throw new Error(error.message);
    await audit(context.supabase, email, "tenant.reset_senha_admin", "tenant", data.tenant_id, {
      admin_email: adminRow.email,
    });
    return {
      ok: true,
      email: adminRow.email,
      message: "E-mail de redefinição de senha enviado ao admin.",
    };
  });

// ---------- Relatório por tenant ----------
export const getTenantReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ tenant_id: z.string().uuid(), periodo: z.enum(["hoje", "semana", "mes"]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertMaster(context as unknown as AuthCtx);

    const inicio = new Date();
    if (data.periodo === "hoje") inicio.setHours(0, 0, 0, 0);
    else if (data.periodo === "semana") inicio.setDate(inicio.getDate() - 7);
    else {
      inicio.setDate(1);
      inicio.setHours(0, 0, 0, 0);
    }

    const { data: pedidos } = await context.supabase
      .from("pedidos")
      .select("total, modo, status")
      .eq("tenant_id", data.tenant_id)
      .gte("criado_em", inicio.toISOString());

    const rows = (pedidos as { total: number | null; modo: string; status: string }[] | null) ?? [];
    const validos = rows.filter((p) => p.status !== "cancelado");
    const total = validos.reduce((a, p) => a + Number(p.total ?? 0), 0);
    const porModo: Record<string, number> = {};
    validos.forEach((p) => {
      porModo[p.modo] = (porModo[p.modo] ?? 0) + 1;
    });

    return {
      pedidos_total: validos.length,
      faturamento: total,
      ticket_medio: validos.length ? total / validos.length : 0,
      por_modo: porModo,
    };
  });

// ---------- Configurações + erros do tenant (debug) ----------
export const getTenantDebug = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ tenant_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertMaster(context as unknown as AuthCtx);
    const sb = context.supabase;

    const [config, erros, tenant] = await Promise.all([
      sb.from("configuracoes").select("*").eq("tenant_id", data.tenant_id).maybeSingle(),
      sb
        .from("erros_log")
        .select("*")
        .eq("tenant_id", data.tenant_id)
        .order("criado_em", { ascending: false })
        .limit(20),
      sb.from("tenants").select("plano").eq("id", data.tenant_id).maybeSingle(),
    ]);

    return {
      plano: (tenant.data as { plano: string } | null)?.plano ?? null,
      configuracoes: config.data ?? null,
      erros: erros.data ?? [],
    };
  });

// ============== CONFIGURAÇÕES DA CENTRAL ==============

// ---------- Plataforma config (singleton) ----------
export const getPlataformaConfig = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertMaster(context as unknown as AuthCtx);
    const { data, error } = await context.supabase
      .from("plataforma_config")
      .select("*")
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  });

const plataformaSchema = z.object({
  id: z.string().uuid(),
  nome: z.string().trim().min(1).max(80),
  email_suporte: z.string().trim().email().max(255).nullable().optional(),
  logo_url: z.string().trim().max(500).nullable().optional(),
  mensagem_rodape: z.string().trim().max(500).nullable().optional(),
});

export const updatePlataformaConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => plataformaSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertMaster(context as unknown as AuthCtx);
    const { error } = await context.supabase
      .from("plataforma_config")
      .update({
        nome: data.nome,
        email_suporte: data.email_suporte ?? null,
        logo_url: data.logo_url ?? null,
        mensagem_rodape: data.mensagem_rodape ?? null,
        atualizado_em: new Date().toISOString(),
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------- Helper de auditoria ----------
async function audit(
  sb: import("@supabase/supabase-js").SupabaseClient,
  ator_email: string,
  acao: string,
  alvo_tipo: string,
  alvo_id: string | null,
  detalhes: Record<string, unknown>,
) {
  try {
    await sb.from("auditoria_central").insert({
      ator_email,
      acao,
      alvo_tipo,
      alvo_id,
      detalhes,
    });
  } catch {
    // não bloqueia a operação principal se auditoria falhar
  }
}

// ---------- Planos ----------
export const listPlanos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertMaster(context as unknown as AuthCtx);
    const { data, error } = await context.supabase
      .from("planos")
      .select("*")
      .order("ordem");
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const planoSchema = z.object({
  slug: z.string().trim().min(1).max(40),
  nome: z.string().trim().min(1).max(80),
  descricao: z.string().trim().max(500).nullable().optional(),
  preco_mensal: z.number().min(0).max(999999),
  preco_anual: z.number().min(0).max(9999999).nullable().optional(),
  features_incluidas: z.array(z.string()),
  destaque: z.boolean(),
  ativo: z.boolean(),
  ordem: z.number().int().min(0).max(9999),
});

export const updatePlano = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => planoSchema.parse(d))
  .handler(async ({ data, context }) => {
    const email = await assertMaster(context as unknown as AuthCtx);
    const sb = context.supabase;

    const { data: antes } = await sb
      .from("planos")
      .select("*")
      .eq("slug", data.slug)
      .maybeSingle();
    if (!antes) throw new Error("Plano não encontrado");

    const depois = {
      nome: data.nome,
      descricao: data.descricao ?? null,
      preco_mensal: data.preco_mensal,
      preco_anual: data.preco_anual ?? null,
      features_incluidas: data.features_incluidas,
      destaque: data.destaque,
      ativo: data.ativo,
      ordem: data.ordem,
    };

    const { error } = await sb.from("planos").update(depois).eq("slug", data.slug);
    if (error) throw new Error(error.message);

    await audit(sb, email, "plano.atualizado", "plano", null, {
      slug: data.slug,
      antes,
      depois,
    });
    return { ok: true };
  });

// ---------- Add-ons ----------
export const listAddons = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertMaster(context as unknown as AuthCtx);
    const { data, error } = await context.supabase
      .from("addons")
      .select("*")
      .order("ordem");
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const addonSchema = z.object({
  slug: z.string().trim().min(1).max(40),
  nome: z.string().trim().min(1).max(80),
  descricao: z.string().trim().max(500).nullable().optional(),
  preco: z.number().min(0).max(999999),
  unidade: z.string().trim().min(1).max(40),
  ativo: z.boolean(),
  ordem: z.number().int().min(0).max(9999),
});

export const updateAddon = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => addonSchema.parse(d))
  .handler(async ({ data, context }) => {
    const email = await assertMaster(context as unknown as AuthCtx);
    const sb = context.supabase;

    const { data: antes } = await sb
      .from("addons")
      .select("*")
      .eq("slug", data.slug)
      .maybeSingle();
    if (!antes) throw new Error("Add-on não encontrado");

    const depois = {
      nome: data.nome,
      descricao: data.descricao ?? null,
      preco: data.preco,
      unidade: data.unidade,
      ativo: data.ativo,
      ordem: data.ordem,
    };

    const { error } = await sb.from("addons").update(depois).eq("slug", data.slug);
    if (error) throw new Error(error.message);

    await audit(sb, email, "addon.atualizado", "addon", null, {
      slug: data.slug,
      antes,
      depois,
    });
    return { ok: true };
  });

// ---------- Reordenação em lote ----------
const reorderSchema = z.object({
  items: z.array(z.object({
    slug: z.string().min(1),
    ordem: z.number().int().min(0).max(9999),
  })).min(1).max(100),
});

export const reorderPlanos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => reorderSchema.parse(d))
  .handler(async ({ data, context }) => {
    const email = await assertMaster(context as unknown as AuthCtx);
    const sb = context.supabase;
    for (const it of data.items) {
      const { error } = await sb.from("planos").update({ ordem: it.ordem }).eq("slug", it.slug);
      if (error) throw new Error(error.message);
    }
    await audit(sb, email, "planos.reordenados", "plano", null, { itens: data.items });
    return { ok: true };
  });

export const reorderAddons = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => reorderSchema.parse(d))
  .handler(async ({ data, context }) => {
    const email = await assertMaster(context as unknown as AuthCtx);
    const sb = context.supabase;
    for (const it of data.items) {
      const { error } = await sb.from("addons").update({ ordem: it.ordem }).eq("slug", it.slug);
      if (error) throw new Error(error.message);
    }
    await audit(sb, email, "addons.reordenados", "addon", null, { itens: data.items });
    return { ok: true };
  });

// ---------- Masters ----------
export const listMasters = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertMaster(context as unknown as AuthCtx);
    const { data, error } = await context.supabase
      .from("usuarios")
      .select("id, email, nome, criado_em")
      .eq("papel", "master")
      .order("criado_em", { ascending: true });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const inviteMasterSchema = z.object({
  email: z.string().trim().email().max(255),
  nome: z.string().trim().min(1).max(80),
  password: z.string().min(8).max(72),
});

export const inviteMaster = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => inviteMasterSchema.parse(d))
  .handler(async ({ data, context }) => {
    const email = await assertMaster(context as unknown as AuthCtx);
    const sb = context.supabase;

    const { data: existing } = await sb
      .from("usuarios")
      .select("id")
      .eq("email", data.email)
      .maybeSingle();
    if (existing) throw new Error("Já existe um usuário com este e-mail");

    await assertPasswordNotPwned(data.password);

    const { error: aErr } = await sb.auth.signUp({
      email: data.email,
      password: data.password,
    });
    if (aErr && !aErr.message.toLowerCase().includes("already")) {
      throw new Error(aErr.message);
    }

    const { error } = await sb.from("usuarios").insert({
      email: data.email,
      nome: data.nome,
      papel: "master",
      tenant_id: null,
    });
    if (error) throw new Error(error.message);
    await audit(sb, email, "master.convidado", "usuario", null, {
      email: data.email,
      nome: data.nome,
    });
    return { ok: true };
  });

export const removeMaster = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const myEmail = await assertMaster(context as unknown as AuthCtx);
    const sb = context.supabase;

    const { data: target } = await sb
      .from("usuarios")
      .select("email, papel")
      .eq("id", data.id)
      .maybeSingle();
    const targetRow = target as { email: string; papel: string } | null;
    if (!targetRow || targetRow.papel !== "master") {
      throw new Error("Usuário não é master");
    }
    if (targetRow.email === myEmail) {
      throw new Error("Você não pode remover a si mesmo");
    }

    const { count } = await sb
      .from("usuarios")
      .select("id", { count: "exact", head: true })
      .eq("papel", "master");
    if ((count ?? 0) <= 1) throw new Error("Deve restar pelo menos um master");

    const { error } = await sb.from("usuarios").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    await audit(sb, myEmail, "master.removido", "usuario", data.id, {
      email: targetRow.email,
    });
    return { ok: true };
  });

// ---------- Auditoria & erros globais ----------
export const listAuditoria = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertMaster(context as unknown as AuthCtx);
    const { data, error } = await context.supabase
      .from("auditoria_central")
      .select("*")
      .order("criado_em", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const listErrosGlobais = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertMaster(context as unknown as AuthCtx);
    const { data, error } = await context.supabase
      .from("erros_log")
      .select("id, tenant_id, endpoint, status, mensagem, criado_em")
      .order("criado_em", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

// ---------- Planos: criar e excluir ----------
const createPlanoSchema = z.object({
  slug: z.string().trim().min(2).max(40).regex(/^[a-z0-9_-]+$/, "Slug: minúsculas, números, _ ou -"),
  nome: z.string().trim().min(1).max(80),
  descricao: z.string().trim().max(500).nullable().optional(),
  preco_mensal: z.number().min(0).max(999999),
  preco_anual: z.number().min(0).max(9999999).nullable().optional(),
  features_incluidas: z.array(z.string()).default([]),
  destaque: z.boolean().default(false),
  ativo: z.boolean().default(true),
  ordem: z.number().int().min(0).max(9999).default(0),
});

export const createPlano = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => createPlanoSchema.parse(d))
  .handler(async ({ data, context }) => {
    const email = await assertMaster(context as unknown as AuthCtx);
    const sb = context.supabase;
    const { data: existing } = await sb
      .from("planos").select("slug").eq("slug", data.slug).maybeSingle();
    if (existing) throw new Error("Já existe um plano com este slug");
    const novo = {
      slug: data.slug,
      nome: data.nome,
      descricao: data.descricao ?? null,
      preco_mensal: data.preco_mensal,
      preco_anual: data.preco_anual ?? null,
      features_incluidas: data.features_incluidas,
      destaque: data.destaque,
      ativo: data.ativo,
      ordem: data.ordem,
    };
    const { error } = await sb.from("planos").insert(novo);
    if (error) throw new Error(error.message);
    await audit(sb, email, "plano.criado", "plano", null, { depois: novo });
    return { ok: true };
  });

export const deletePlano = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ slug: z.string().min(1) }).parse(d))
  .handler(async ({ data, context }) => {
    const email = await assertMaster(context as unknown as AuthCtx);
    const sb = context.supabase;
    const { count } = await sb
      .from("tenants").select("id", { count: "exact", head: true }).eq("plano", data.slug);
    if ((count ?? 0) > 0) {
      throw new Error(`Não é possível excluir: ${count} restaurante(s) usam este plano`);
    }
    const { data: antes } = await sb.from("planos").select("*").eq("slug", data.slug).maybeSingle();
    const { error } = await sb.from("planos").delete().eq("slug", data.slug);
    if (error) throw new Error(error.message);
    await audit(sb, email, "plano.excluido", "plano", null, { slug: data.slug, antes });
    return { ok: true };
  });

// ---------- Add-ons: criar e excluir ----------
const createAddonSchema = z.object({
  slug: z.string().trim().min(2).max(40).regex(/^[a-z0-9_-]+$/, "Slug: minúsculas, números, _ ou -"),
  nome: z.string().trim().min(1).max(80),
  descricao: z.string().trim().max(500).nullable().optional(),
  preco: z.number().min(0).max(999999),
  unidade: z.string().trim().min(1).max(40).default("mês"),
  ativo: z.boolean().default(true),
  ordem: z.number().int().min(0).max(9999).default(0),
});

export const createAddon = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => createAddonSchema.parse(d))
  .handler(async ({ data, context }) => {
    const email = await assertMaster(context as unknown as AuthCtx);
    const sb = context.supabase;
    const { data: existing } = await sb
      .from("addons").select("slug").eq("slug", data.slug).maybeSingle();
    if (existing) throw new Error("Já existe um add-on com este slug");
    const novo = {
      slug: data.slug,
      nome: data.nome,
      descricao: data.descricao ?? null,
      preco: data.preco,
      unidade: data.unidade,
      ativo: data.ativo,
      ordem: data.ordem,
    };
    const { error } = await sb.from("addons").insert(novo);
    if (error) throw new Error(error.message);
    await audit(sb, email, "addon.criado", "addon", null, { depois: novo });
    return { ok: true };
  });

export const deleteAddon = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ slug: z.string().min(1) }).parse(d))
  .handler(async ({ data, context }) => {
    const email = await assertMaster(context as unknown as AuthCtx);
    const sb = context.supabase;
    const { data: antes } = await sb.from("addons").select("*").eq("slug", data.slug).maybeSingle();
    const { error } = await sb.from("addons").delete().eq("slug", data.slug);
    if (error) throw new Error(error.message);
    await audit(sb, email, "addon.excluido", "addon", null, { slug: data.slug, antes });
    return { ok: true };
  });
