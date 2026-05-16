# Testes E2E (Playwright)

Cobre fluxos críticos de UI sem depender de credenciais reais por padrão.
Suítes que precisam de autenticação são executadas condicionalmente quando
as variáveis de ambiente estão presentes.

## Comandos

| Comando | Uso |
|---|---|
| `bun run e2e` | Roda toda a suíte (smoke + auth, se configurado). |
| `bun run e2e:install` | Baixa os browsers do Playwright (necessário 1x). |
| `bun run e2e:ui` | Abre o runner interativo. |

Por padrão o Playwright sobe `vite preview` na porta 4173. Para apontar pra
um ambiente publicado: `E2E_BASE_URL=https://meu.app bun run e2e`.

## Suítes

- **smoke.spec.ts** — landing, /entrar, /central/login. Sem auth, sempre roda.
- **admin-pedidos.spec.ts** — login no admin, abre lista de pedidos, abre
  modal e avança status. Requer:
  - `E2E_TENANT_SLUG`
  - `E2E_ADMIN_EMAIL`
  - `E2E_ADMIN_PASSWORD`
- **kds.spec.ts** — abre KDS e marca um pedido como pronto. Mesmas vars do
  admin (KDS usa o mesmo login).
- **rls-notificacoes-outbox.spec.ts** — guarda de RLS: garante que um
  usuário com papel `garcom` não consegue ler `destinatario`/`mensagem` da
  tabela `notificacoes_outbox`. Requer:
  - `E2E_SUPABASE_URL` (ou usa `VITE_SUPABASE_URL`)
  - `E2E_SUPABASE_ANON_KEY` (ou usa `VITE_SUPABASE_PUBLISHABLE_KEY`)
  - `E2E_GARCOM_EMAIL`
  - `E2E_GARCOM_PASSWORD`

Sem essas vars, as suítes auth são marcadas como `skip` (não falham o CI).

## CI

`.github/workflows/verify.yml` roda os testes E2E após build. As variáveis
`E2E_*` devem ser configuradas como **GitHub Secrets** no repositório para
ativar as suítes auth — caso contrário só smoke roda.