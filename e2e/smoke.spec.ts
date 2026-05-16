import { expect, test } from "@playwright/test";

test.describe("smoke público", () => {
  test("landing renderiza hero e CTA principal", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/ComandaNaM/i);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: /Entrar/i }).first()).toBeVisible();
  });

  test("/ exibe a landing do ComandaNaMão (não a tela de carregando)", async ({ page }) => {
    await page.goto("/");
    // A landing tem o lockup da marca + nav com Produto/Recursos/Preços/Clientes.
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/sistema|restaurante|balcão|delivery/i);
    await expect(page.getByRole("link", { name: /Produto/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Preços/i })).toBeVisible();
    // Garantia explícita: NÃO pode estar preso na tela de loading do TenantGate.
    await expect(page.getByText(/^carregando…$/i)).toHaveCount(0);
  });

  test("/index cai na tela 404 amigável (slug inexistente)", async ({ page }) => {
    await page.goto("/index");
    // O TenantGate deve resolver — com timeout interno de 6s — e mostrar a tela
    // "Restaurante não encontrado" em vez de ficar preso em "carregando…".
    await expect(page.getByRole("heading", { name: /Restaurante não encontrado/i })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(/index/)).toBeVisible();
    await expect(page.getByText(/^carregando…$/i)).toHaveCount(0);
  });

  test("/entrar redireciona para o admin do tenant digitado", async ({ page }) => {
    await page.goto("/entrar");
    await expect(page.getByRole("heading", { name: /Acessar restaurante/i })).toBeVisible();

    const input = page.getByPlaceholder(/seu-restaurante/i);
    await input.fill("demo-e2e");
    await page.getByRole("button", { name: /Acessar/i }).click();

    await page.waitForURL(/\/demo-e2e\/admin\/login/);
  });

  test("/central/login renderiza formulário", async ({ page }) => {
    await page.goto("/central/login");
    // Tela de login da central — deve haver pelo menos um input de email/senha.
    await expect(page.locator("input").first()).toBeVisible();
  });
});

test.describe("admin do tenant — guard e UI", () => {
  // Slug inexistente: o guard deve redirecionar para "/" (landing) em vez
  // de deixar a UI presa em "carregando…" ou expor o shell do admin.
  test("/<slug-inexistente>/admin redireciona para a landing", async ({ page }) => {
    await page.goto("/tenant-que-nao-existe-xyz/admin");
    await page.waitForURL((url) => url.pathname === "/", { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/^carregando…$/i)).toHaveCount(0);
  });

  test("/<slug-inexistente>/admin/pedidos também redireciona (não vaza shell)", async ({ page }) => {
    await page.goto("/tenant-que-nao-existe-xyz/admin/pedidos");
    await page.waitForURL((url) => url.pathname === "/", { timeout: 15_000 });
    // Sidebar/topbar do admin não devem ter sido renderizadas.
    await expect(page.getByRole("navigation", { name: /admin/i })).toHaveCount(0);
  });

  test("/<slug>/admin/login renderiza o formulário sem travar em loading", async ({ page }) => {
    // A rota /admin/login não passa pelo guard de papel — deve sempre
    // renderizar o formulário (ou redirecionar para "/" se o tenant não existe).
    await page.goto("/demo-e2e/admin/login");

    // Espera resolver: ou caiu na landing (tenant inexistente) ou está no form.
    await page.waitForLoadState("networkidle", { timeout: 15_000 });

    const url = new URL(page.url());
    if (url.pathname === "/") {
      // Tenant não existe no ambiente — comportamento esperado.
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    } else {
      // Tenant existe — formulário de login deve estar visível.
      await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 10_000 });
      await expect(page.locator('input[type="password"]')).toBeVisible();
      await expect(page.getByRole("button", { name: /Entrar/i })).toBeVisible();
    }

    // Em nenhum caso a UI pode ficar presa em "carregando…".
    await expect(page.getByText(/^carregando…$/i)).toHaveCount(0);
  });

  test("login com credenciais inválidas exibe mensagem de erro", async ({ page }) => {
    await page.goto("/demo-e2e/admin/login");
    await page.waitForLoadState("networkidle", { timeout: 15_000 });

    if (new URL(page.url()).pathname === "/") {
      test.skip(true, "tenant demo-e2e não existe neste ambiente");
      return;
    }

    await page.locator('input[type="email"]').fill("naoexiste@example.com");
    await page.locator('input[type="password"]').fill("senha-invalida-123");
    await page.getByRole("button", { name: /Entrar/i }).click();

    // Mensagem de erro do Supabase ou do guard ("Conta não encontrada…").
    await expect(
      page.getByText(/inválid|incorret|não encontrad|invalid/i).first(),
    ).toBeVisible({ timeout: 15_000 });

    // Continua na tela de login — não escalou para o admin.
    expect(new URL(page.url()).pathname).toContain("/admin/login");
  });
});