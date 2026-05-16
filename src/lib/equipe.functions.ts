import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertPasswordNotPwned } from "@/lib/hibp";

type AuthCtx = {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  userId: string;
  claims: { email?: string } & Record<string, unknown>;
};

async function assertAdmin(context: AuthCtx) {
  const email = context.claims.email;
  if (!email) throw new Error("Sessão sem e-mail");
  const { data, error } = await context.supabase
    .from("usuarios")
    .select("papel, tenant_id")
    .eq("email", email)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const row = data as { papel: string; tenant_id: string | null } | null;
  if (!row || (row.papel !== "admin" && row.papel !== "master")) {
    throw new Error("Acesso restrito ao admin");
  }
  if (!row.tenant_id) throw new Error("Usuário sem restaurante vinculado");
  return { email, tenant_id: row.tenant_id };
}

const PAPEIS = ["garcom", "cozinha", "caixa"] as const;

const createSchema = z.object({
  email: z.string().trim().email().max(255),
  nome: z.string().trim().min(2).max(120),
  papel: z.enum(PAPEIS),
  senha: z
    .string()
    .min(8)
    .max(72)
    .regex(/[a-z]/, "A senha precisa de uma letra minúscula")
    .regex(/[A-Z]/, "A senha precisa de uma letra maiúscula")
    .regex(/[0-9]/, "A senha precisa de um número"),
});

export const criarFuncionario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => createSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { tenant_id } = await assertAdmin(context as unknown as AuthCtx);
    const sb = context.supabase;

    const { data: existente } = await sb
      .from("usuarios")
      .select("id")
      .eq("email", data.email)
      .maybeSingle();
    if (existente) throw new Error("Já existe um usuário com este e-mail");

    await assertPasswordNotPwned(data.senha);

    const { error: aErr } = await sb.auth.signUp({
      email: data.email,
      password: data.senha,
    });
    if (aErr && !aErr.message.toLowerCase().includes("already")) {
      throw new Error(aErr.message);
    }

    const { error: uErr } = await sb.from("usuarios").insert({
      tenant_id,
      email: data.email,
      nome: data.nome,
      papel: data.papel,
    });
    if (uErr) throw new Error(uErr.message);

    return { ok: true };
  });

export const removerFuncionario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { tenant_id } = await assertAdmin(context as unknown as AuthCtx);
    const sb = context.supabase;

    const { data: alvo } = await sb
      .from("usuarios")
      .select("papel, tenant_id")
      .eq("id", data.id)
      .maybeSingle();
    const row = alvo as { papel: string; tenant_id: string | null } | null;
    if (!row) throw new Error("Funcionário não encontrado");
    if (row.tenant_id !== tenant_id) throw new Error("Sem permissão");
    if (row.papel === "admin" || row.papel === "master") {
      throw new Error("Não é possível remover este usuário aqui");
    }

    const { error } = await sb.from("usuarios").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });