# Configuração multi-tenant — domínio e produção

Este documento descreve como o Comanda funciona como SaaS multi-tenant em produção.

## 1. Domínios

Cada domínio tem um papel distinto — não há redirect entre eles:

```
comandanamao.com.br       →   landing page (site institucional / marketing)
www.comandanamao.com.br   →   landing page
app.comandanamao.com.br   →   acesso ao sistema (todos os tenants + central)
```

O sistema multi-tenant roda **somente** em `app.comandanamao.com.br`. O tenant é identificado pelo **primeiro segmento do path**, não pelo subdomínio.

## 2. Path reservado: central

```
app.comandanamao.com.br/central         → painel master (login + dashboard)
app.comandanamao.com.br/central/login   → login do master
```

O front-end detecta `pathname` começando com `/central` e:

- Não tenta carregar tenant do banco
- Não bloqueia rotas com 404 de tenant
- Restringe acesso a usuários com papel `master`

## 3. Como o React resolve o tenant

Implementado em `src/contexts/TenantContext.tsx::resolveSlug()`:

| URL                                                       | Resultado                          |
| --------------------------------------------------------- | ---------------------------------- |
| `app.comandanamao.com.br/burguerdobairro/admin`           | slug = `burguerdobairro`           |
| `app.comandanamao.com.br/central`                         | `isCentralHost = true`, slug=null  |
| `app.comandanamao.com.br/`                                | slug = `?tenant=` (fallback dev)   |
| `localhost` / `*.lovable.app` (preview)                   | slug = `?tenant=` (fallback dev)   |

## 4. Hosting — Domains

Já configurado em Lovable:

1. `app.comandanamao.com.br` — domínio principal do app multi-tenant
2. `comandanamao.com.br` e `www.comandanamao.com.br` — domínios institucionais
3. SSL provisionado automaticamente pela Lovable

Sem necessidade de wildcard, plano Pro de Vercel, nem entradas DNS adicionais por tenant.

## 5. Onboarding de novo restaurante

1. Operação cadastra o tenant no painel `/central` com `slug=novonome`
2. Restaurante já fica acessível em `https://app.comandanamao.com.br/novonome`
3. Admin do restaurante loga em `https://app.comandanamao.com.br/novonome/admin/login`
4. Sem deploy adicional, sem mexer em DNS

## 6. Rotas finais e quem pode acessar

| Rota                                  | Tenant?   | Quem pode                        |
| ------------------------------------- | --------- | -------------------------------- |
| `/central`, `/central/login`          | não       | usuários do painel master        |
| `/$slug`                              | sim       | público (cardápio)               |
| `/$slug/mesa/:numero`                 | sim       | público (mesa via QR)            |
| `/m/:token`                           | sim       | público (deep link de mesa)      |
| `/$slug/delivery`                     | sim       | público                          |
| `/acompanhar/:id`, `/comprovante/:id` | sim       | público                          |
| `/$slug/admin/*`                      | sim       | papel `admin`                    |
| `/$slug/pdv`                          | sim       | papel `caixa` ou `admin`         |
| `/$slug/kds`                          | sim       | papel `cozinha` ou `admin`       |
| `/$slug/garcom`                       | sim       | papel `garcom` ou `admin`        |

Cada rota com login redireciona para `/$slug/admin/login` se a sessão estiver ausente ou o papel for inválido.

## 7. Garantia de isolamento entre tenants

- Todas as queries devem usar `tq(tenantId)` de `@/lib/tenant-query.ts`, que injeta `eq("tenant_id", tenantId)` automaticamente em SELECT/UPDATE/DELETE e `tenant_id` em INSERT.
- RLS no Supabase permite leitura pública (cardápio) e escrita pelo usuário autenticado; o filtro por tenant é feito na camada de aplicação via `tq()`.
- Nenhuma query manual sem `eq("tenant_id", ...)` deve ser feita em código novo.
