# Comanda

PDV multi-tenant para restaurantes brasileiros. Cobre cardápio digital, mesa (QR), garçom, balcão (PDV), cozinha (KDS), delivery, admin do restaurante e central master de operação.

---

## 1. Visão geral

- **Domínios**: `comandanamao.com.br` é a landing page (institucional). O sistema roda em `app.comandanamao.com.br`, multi-tenant por path — login do restaurante em `app.comandanamao.com.br/{slug}/admin/login`, painel master em `app.comandanamao.com.br/central`.
- **Canais operacionais**: cardápio público, mesa via QR, app de garçom, PDV balcão, KDS cozinha, delivery.
- **Fiscal**: integração NFE.io com emissão e webhooks.
- **Realtime** em todas as telas operacionais (pedidos, comandas, KDS, chamadas de garçom, estoque).

## 2. Stack

| Camada | Tecnologia |
|---|---|
| Front | React 19, TanStack Start 1.x (SSR), TanStack Router (file-based), TanStack Query, TailwindCSS v4, shadcn/ui, Lucide |
| Back | Supabase (Postgres + RLS + Realtime + Auth), TanStack server functions (`createServerFn`), server routes para webhooks (`/api/public/*`) |
| Runtime | Cloudflare Workers via `@cloudflare/vite-plugin` (`nodejs_compat`) |
| Testes | Vitest (unit), Playwright (e2e) |
| Fiscal | NFE.io |
| Build | Vite 7, Bun |

## 3. Design system

- **Tipografia**: Bricolage Grotesque (display/KPIs), DM Sans (corpo), JetBrains Mono (IDs, preços, horários).
- **Paleta**: brasa `#FF5A1F`, limão `#C7F23B`, canvas `#FBF8F4`, surface `#FFFFFF`, inverse `#0B0B0F`, sucesso/atenção/erro/info.
- **Tokens** em `src/styles.css` (oklch). Sem hex hardcoded em componentes.
- **Componentes**: cards radius 16px, botões 12px / ≥44px, sidebar `#0B0B0F` com ativo em `rgba(255,90,31,0.16)`.
- **Números**: `tabular-nums`. **Moeda**: `R$ 1.234,56`.
- **Animações**: ≤320ms, ease-out, respeitar `prefers-reduced-motion`. Sem gradientes em UI operacional. Sem emojis.

## 4. Arquitetura de pastas

```
src/
├── routes/                # file-based ($slug.admin.*, central.*, api/public/*)
├── modules/               # domínio
│   └── <dominio>/
│       ├── domain.ts
│       ├── types/
│       ├── services/      # acesso Supabase / server functions
│       ├── application/   # casos de uso
│       ├── hooks/
│       ├── realtime/      # canais postgres_changes
│       └── contracts/     # eventos
├── components/            # UI compartilhada (admin/, central/, cardapio/, garcom/, ui/)
├── contexts/              # TenantContext, AdminContext
├── hooks/                 # use-tenant, use-auth, useFeature, usePedidos…
├── shared/                # utils genéricos (format, cn, cpf, viacep, cliente-storage)
├── infrastructure/        # wrappers Supabase
├── integrations/supabase/ # client, client.server (admin), auth-middleware, auth-attacher, types
└── lib/                   # helpers transversais (tenant-guard, tenant-query, central.functions…)

supabase/migrations/       # ~20 migrations (timestamps pt-BR)
scripts/                   # check-architecture, check-brand-assets (rodam no pre-build)
e2e/                       # Playwright
docs/                      # multi-tenant, multicanal, melhorias-garcom
```

Regras:
- `src/shared/` é genérico — proibido importar Supabase, tenant ou auth.
- `src/modules/<dominio>/` concentra regra operacional.
- Imports sempre via alias `@/...`.

## 5. Multi-tenant

- **Resolução de slug** em `TenantContext` pelo **primeiro segmento do path** (`/burguer/admin/...` → `burguer`; `/central/...` → painel master sem tenant). Fallback dev via `?tenant=` quando rodando em `/`.
- **Isolamento**: toda query passa por `tq(tenantId)` (`src/lib/tenant-query.ts`), que injeta `eq('tenant_id', …)` em SELECT/UPDATE/DELETE e `tenant_id` em INSERT.
- **RLS** no Postgres é o backstop. Funções SECURITY DEFINER `current_tenant_id()` e `current_user_papel()` derivam tudo do JWT (`auth.jwt() ->> 'email'` → `public.usuarios`).
- **Papéis**: `master | admin | caixa | garcom | cozinha`.
- **Domínio único** `app.comandanamao.com.br` serve todos os tenants — onboarding é só cadastrar slug no central, sem DNS. Ver `docs/multi-tenant.md`.

## 6. Rotas principais

| Rota | Tenant? | Quem pode |
|---|---|---|
| `/central`, `/central/login` | não | master |
| `/$slug` | sim | público (cardápio) |
| `/$slug/mesa/:numero` | sim | público (mesa via QR) |
| `/m/:token` | sim | público (deep link de mesa) |
| `/$slug/delivery` | sim | público |
| `/acompanhar/:pedidoId`, `/comprovante/:pedidoId` | sim | público |
| `/$slug/admin/*` | sim | `admin` |
| `/$slug/pdv` | sim | `caixa` ou `admin` |
| `/$slug/kds` | sim | `cozinha` ou `admin` |
| `/$slug/garcom` | sim | `garcom` ou `admin` |
| `/api/public/fiscal-webhook` | — | NFE.io (HMAC) |

Guards centralizados em `src/lib/tenant-guard.ts`.

## 7. Módulos de domínio

| Módulo | Responsabilidade |
|---|---|
| `cardapio` | vitrine pública, carrinho, checkout |
| `pedidos` | ciclo de status, kanban admin, realtime |
| `comandas` | mesa aberta, divisão de conta, fechamento |
| `mesas` | sessão por QR, chamadas de garçom, notificação sonora |
| `cozinha` (KDS) | estações, modo rush, marcar pronto |
| `caixa` | abertura/fechamento, movimentações |
| `pdv` | venda de balcão |
| `estoque` | itens, movimentações (entrada/saída/ajuste/correção), KPIs, alertas críticos |
| `fiscal` | NFE.io, emissão, status, webhook logs |
| `atendimento` | chat |

## 8. Server-side

- **App interno** → `createServerFn` de `@tanstack/react-start` em arquivos `*.functions.ts` (client-safe).
- **Helpers só-server** → `*.server.ts` (bloqueados no bundle client).
- **Auth**: middleware `requireSupabaseAuth` injeta `supabase` autenticado + `userId` no contexto. `attachSupabaseAuth` está registrado globalmente em `src/start.ts`, então o header `Authorization` vai automaticamente em toda chamada de server fn.
- **Admin (bypass RLS)**: `supabaseAdmin` de `@/integrations/supabase/client.server` — só em código server, e em rotas `/api/public/*` apenas depois de verificar assinatura (HMAC + `timingSafeEqual`).
- **Não usar Supabase Edge Functions** nesta stack.

## 9. Features flags

- Tabela `features_tenant (tenant_id, feature, ativo)`.
- Hook `useFeature(tenantId, key, fallback=true)` com cache em memória e listeners (`src/hooks/useFeature.ts`).
- Catálogo em `FEATURES_DISPONIVEIS`: `pdv`, `kds`, `garcom`, `delivery`, `balcao`, `mesa`, `relatorios_avancados`, `impressao_termica`, `nota_fiscal`.
- **Próximo passo** (planejado, não aplicado): planos por segmento operacional (Balcão / Delivery / Mesa / Bar) via RPC `aplicar_plano(_tenant_id, _plano)` + UI no central.

## 10. Banco de dados

Tabelas principais:

`tenants`, `usuarios`, `produtos`, `categorias`, `pedidos`, `itens_pedido`, `pedidos_seq`, `historico_status_pedido`, `comandas_mesa`, `mesas`, `mesas_config`, `estacoes`, `caixas`, `movimentacoes_caixa`, `estoque_itens`, `estoque_movimentacoes`, `notas_fiscais`, `webhook_logs`, `chamadas_garcom`, `features_tenant`, `configuracoes`, `auditoria`, `notificacoes_outbox`.

Padrões:
- Timestamps pt-BR: `criado_em` / `atualizado_em` com trigger `update_atualizado_em()`.
- RPCs públicas (cardápio sem login): `get_configuracoes_publicas`, `get_comanda_publica`, `get_mesa_by_token`, `criar_pedido_publico`, `get_pedido_publico`, `chamar_garcom`.
- RPCs autenticadas: `registrar_movimentacao` (estoque, com `FOR UPDATE`), `rotacionar_token_mesa`, `proximo_numero_pedido`, `incrementar_total_comanda`.
- Storage bucket: `produtos` (privado).

## 11. Scripts & qualidade

```bash
bun dev              # vite dev
bun run build        # build prod (Workers)
bun run build:dev    # build modo dev (com prerender)
bun run lint
bun run format
bunx vitest run      # unit
bunx playwright test # e2e
```

Pre-build roda `scripts/check-brand-assets.mjs`. `scripts/check-architecture.mjs` valida convenções de módulos. CI em `.github/workflows/ci.yml`.

## 12. Deploy

- **Cloudflare Workers** via `wrangler.jsonc`.
- URLs estáveis (não mudam se o projeto for renomeado):
  - Preview: `project--d59c4d36-fecd-41c2-be15-03e012469f54-dev.lovable.app`
  - Prod: `project--d59c4d36-fecd-41c2-be15-03e012469f54.lovable.app`
- Domínios customizados: `comandanamao.com.br`, `app.comandanamao.com.br`, `www.comandanamao.com.br`.

## 13. Convenções

- Imports sempre via alias `@/...`.
- Cores e radius via tokens do design system — nunca hex hardcoded.
- Tenant sempre via `tq()` (frontend) ou via RLS + `current_tenant_id()` (backend).
- Server fns em `*.functions.ts`; helpers server-only em `*.server.ts`.
- Para roles, usar a tabela separada padrão (já implementada via `usuarios.papel`) + funções SECURITY DEFINER. Nunca checar papel no client como fonte de verdade.
- Webhooks externos sempre validam HMAC antes de qualquer side-effect.

## 14. Documentação relacionada

- `docs/multi-tenant.md` — DNS, wildcard, isolamento.
- `docs/multicanal.md` — canais de pedido.
- `docs/melhorias-garcom.txt` — backlog do app de garçom.
- `src/shared/README.md`, `src/infrastructure/README.md` — regras das pastas utilitárias.
- `.lovable/plan.md` — plano de implementação ativo no momento.

## 15. Roadmap próximo

- **Planos por segmento operacional** (Balcão / Delivery / Mesa / Bar) usando `features_tenant` + RPC `aplicar_plano` + cards no central. Em discussão no chat — **ainda não implementado**.
- **Estoque fase 2**: ficha técnica, baixa automática por pedido, integração com cardápio.
