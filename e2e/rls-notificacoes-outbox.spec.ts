/**
 * RLS guard — `notificacoes_outbox`
 *
 * Garante que um usuário com papel `garcom` NÃO consegue ler dados da outbox
 * de notificações (contém telefone/email de clientes em `destinatario` e
 * conteúdo bruto em `mensagem`).
 *
 * Antes do fix de RLS este teste FALHA (garçom lê linhas do tenant).
 * Depois do fix (SELECT restrito a admin/caixa/master) o teste PASSA:
 *   - ou a query retorna erro de permissão,
 *   - ou retorna 0 linhas (RLS filtra silenciosamente).
 *
 * Variáveis necessárias (caso contrário a suíte é pulada):
 *   - E2E_SUPABASE_URL           (ou VITE_SUPABASE_URL no .env de teste)
 *   - E2E_SUPABASE_ANON_KEY      (ou VITE_SUPABASE_PUBLISHABLE_KEY)
 *   - E2E_GARCOM_EMAIL
 *   - E2E_GARCOM_PASSWORD
 *
 * Controle de sanidade: a mesma sessão consegue ler `produtos` (público),
 * provando que o login funcionou e a falha em `notificacoes_outbox` é por
 * RLS, não por sessão inválida.
 */
import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL =
  process.env.E2E_SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY =
  process.env.E2E_SUPABASE_ANON_KEY ??
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  "";
const GARCOM_EMAIL = process.env.E2E_GARCOM_EMAIL ?? "";
const GARCOM_PASSWORD = process.env.E2E_GARCOM_PASSWORD ?? "";

const hasCreds =
  SUPABASE_URL && SUPABASE_ANON_KEY && GARCOM_EMAIL && GARCOM_PASSWORD;

test.describe("RLS · notificacoes_outbox", () => {
  test.skip(
    !hasCreds,
    "Defina E2E_SUPABASE_URL, E2E_SUPABASE_ANON_KEY, E2E_GARCOM_EMAIL e E2E_GARCOM_PASSWORD para rodar.",
  );

  test("garçom não consegue ler destinatário/mensagem da outbox", async () => {
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 1. Login como garçom
    const { data: signIn, error: signInError } =
      await supabase.auth.signInWithPassword({
        email: GARCOM_EMAIL,
        password: GARCOM_PASSWORD,
      });
    expect(signInError, "login do garçom deve funcionar").toBeNull();
    expect(signIn.session?.access_token, "sessão válida").toBeTruthy();

    // 2. Sanidade: produtos é público, deve retornar OK (mesmo que vazio).
    //    Se isto falhar, o login não está válido — não é problema de RLS.
    const sanity = await supabase
      .from("produtos")
      .select("id")
      .limit(1);
    expect(
      sanity.error,
      "sanity: leitura de produtos não pode falhar (sessão inválida?)",
    ).toBeNull();

    // 3. Tentativa de ler a outbox com colunas sensíveis.
    const { data, error } = await supabase
      .from("notificacoes_outbox")
      .select("id, destinatario, mensagem, tenant_id")
      .limit(100);

    // Pós-fix: aceitamos QUALQUER um destes dois resultados:
    //   (a) erro de permissão (policy bloqueia explicitamente), ou
    //   (b) data === [] (RLS filtra todas as linhas silenciosamente — comportamento padrão do Postgres RLS).
    const bloqueadoPorErro = error !== null;
    const bloqueadoPorFiltro = !error && Array.isArray(data) && data.length === 0;

    expect(
      bloqueadoPorErro || bloqueadoPorFiltro,
      `garçom NÃO deveria ler notificacoes_outbox. Recebido: error=${JSON.stringify(error)} rows=${data?.length ?? "n/a"}`,
    ).toBe(true);

    // 4. Garante explicitamente que nenhum destinatário vazou caso a query
    //    tenha sucesso (defesa em profundidade contra o caso (b) acima).
    if (!error && data) {
      const vazamentos = data.filter((r) => r.destinatario || r.mensagem);
      expect(
        vazamentos.length,
        "nenhuma linha com destinatário/mensagem pode ser retornada",
      ).toBe(0);
    }

    await supabase.auth.signOut();
  });
});
