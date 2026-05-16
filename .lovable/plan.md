# Criar `README.md` na raiz do projeto

Documento único, em pt-BR, descrevendo o estado atual do sistema (antes de qualquer mudança de planos por segmento). Servirá de referência pra qualquer pessoa (ou IA) que entrar no repo.

## Local
`/README.md` (raiz)

## Estrutura do documento

### 1. Visão geral
- **Comanda** — PDV multi-tenant para restaurantes brasileiros.
- Canais: cardápio digital público, mesa (QR), garçom, PDV balcão, KDS cozinha, admin, central master.
- Multi-tenant por subdomínio (`{slug}.comanda.app`) + subdomínio reservado `central`.

### 2. Stack
- **Front**: React 19, TanStack Start 1.x (SSR), TanStack Router (file-based), TanStack Query, TailwindCSS v4, shadcn/ui, Lucide, Framer-less (animações via CSS).
- **Back**: Supabase (Postgres + RLS + Realtime + Auth), TanStack server functions (`createServerFn`) e server routes (`/api/public/*` para webhooks).
- **Runtime**: Cloudflare Workers (via `@cloudflare/vite-plugin`), `nodejs_compat`.
- **Testes**: Vitest + Playwright (e2e).
- **Fiscal**: integração NFE.io.

### 3. Design system (resumo)
- Tipografia: Bricolage Grotesque (display), DM Sans (corpo), JetBrains Mono (números/IDs).
- Paleta: brasa `#FF5A1F`, limão `#C7F23B`, canvas `#FBF8F4`, inverse `#0B0B0F`, sucesso/atenção/erro/info.
- Tokens em `src/styles.css` (oklch). Ícones Lucide stroke 2. Moeda `R$ 1.234,56`. Sem gradientes em UI operacional. Targets ≥44px.

### 4. Arquitetura de pastas
```
src/
├── routes/              # file-based ($slug.admin.*, central.*, api/public/*)
├── modules/             # domínio (cardapio, pedidos, comandas, cozinha, caixa,
│                        # mesas, pdv, estoque, fiscal, atendimento)
│   └── <dominio>/
│       ├── domain.ts
│       ├── types/
│       ├── services/    # acesso supabase + server functions
│       ├── application/ # casos de uso
│       ├── hooks/
│       ├── realtime/    # canais postgres_changes
│       └── contracts/   # eventos
├── components/          # UI compartilhada (admin/, central/, cardapio/, garcom/, ui/)
├── contexts/            # TenantContext, AdminContext
├── hooks/               # use-tenant, use-auth, useFeature, usePedidos…
├── shared/              # utils genéricos (format, cn, cpf, viacep)
├── infrastructure/      # supabase wrappers
├── integrations/supabase/  # client, client.server (admin), auth-middleware, auth-attacher, types
└── lib/                 # helpers transversais (tenant-guard, tenant-query, central.functions…)
```

### 5. Multi-tenant
- Resolução de slug em `TenantContext` por hostname.
- `central.comanda.app` → painel master, fora do guard de tenant.
- Toda query usa `tq(tenantId)` (`src/lib/tenant-query.ts`) que injeta `eq('tenant_id', …)`.
- RLS no Postgres é o backstop. Funções `current_tenant_id()` / `current_user_papel()` SECURITY DEFINER.
- Papéis: `master | admin | caixa | garcom | cozinha` (tabela `public.usuarios`, chaveada por email do JWT).

### 6. Rotas principais
Tabela com: `/central`, `/$slug` (cardápio), `/$slug/mesa/:n`, `/$slug/admin/*`, `/$slug/pdv`, `/$slug/kds`, `/$slug/garcom`, `/$slug/delivery`, `/acompanhar/:id`, `/comprovante/:id`, `/m/:token`, `/api/public/fiscal-webhook` — com guard e papel.

### 7. Módulos
Uma linha por módulo:
- **cardapio** — vitrine pública + carrinho.
- **pedidos** — fluxo de status, kanban admin, realtime.
- **comandas** — mesa aberta, divisão de conta, fechamento.
- **mesas** — sessão por QR, chamadas de garçom, notificação sonora.
- **cozinha (KDS)** — estações, modo rush, marcar pronto.
- **caixa** — fechamento e movimentações.
- **pdv** — venda balcão.
- **estoque** — itens, movimentações (entrada/saída/ajuste), KPIs, alertas.
- **fiscal** — NFE.io, emissão, webhooks, status.
- **atendimento** — chat.

### 8. Server-side
- `createServerFn` com `requireSupabaseAuth` para tudo autenticado.
- `attachSupabaseAuth` global em `src/start.ts`.
- `supabaseAdmin` só em `*.server.ts` e rotas `/api/public/*` (após verificar assinatura).
- Webhooks: HMAC com `timingSafeEqual`.

### 9. Features flags
- Tabela `features_tenant (tenant_id, feature, ativo)`.
- Hook `useFeature(tenantId, key, fallback=true)` com cache + listeners.
- Catálogo em `FEATURES_DISPONIVEIS` (`pdv`, `kds`, `garcom`, `delivery`, `balcao`, `mesa`, `relatorios_avancados`, `impressao_termica`, `nota_fiscal`).
- **Próximo passo planejado** (não aplicado): planos por segmento (Balcão/Delivery/Mesa/Bar) via RPC `aplicar_plano` — ver chat.

### 10. Banco
- ~20 migrations em `supabase/migrations/`.
- Tabelas principais: `tenants`, `usuarios`, `produtos`, `categorias`, `pedidos`, `itens_pedido`, `comandas`, `mesas`, `estacoes`, `caixas`, `movimentacoes_caixa`, `estoque_itens`, `estoque_movimentacoes`, `notas_fiscais`, `chamadas_garcom`, `features_tenant`, `configuracoes`, `auditoria`, `notificacoes_outbox`.
- Timestamps pt-BR: `criado_em` / `atualizado_em` com trigger `update_atualizado_em()`.

### 11. Scripts & qualidade
- `bun dev`, `bun run build`, `bun run lint`, `bun run format`, `bun test` (vitest), `bunx playwright test`.
- `scripts/check-architecture.mjs` e `scripts/check-brand-assets.mjs` rodam no pre-build.
- CI em `.github/workflows/ci.yml`.

### 12. Deploy
- Cloudflare Workers via `wrangler.jsonc`.
- URLs: preview `project--{id}-dev.lovable.app`, prod `project--{id}.lovable.app`, custom `comandanamao.com.br`.
- DNS wildcard `*.comandanamao.com.br` para multi-tenant.

### 13. Convenções
- Imports `@/...`. Sem cores hex hardcoded em componentes (usar tokens).
- Tenant sempre via `tq()` ou RLS.
- Server fn em `*.functions.ts` (client-safe), helpers só-server em `*.server.ts`.
- Não usar Supabase Edge Functions — usar TanStack server fns/routes.

### 14. Roadmap próximo
- Planos por segmento operacional (RPC `aplicar_plano` + UI no central) — **plano em discussão, não implementado**.
- Estoque Fase 2 (ficha técnica, baixa automática).

---

Tamanho estimado: ~250 linhas de markdown. Sem emojis. Em pt-BR.
