# Configuração multi-tenant — DNS e produção

Este documento descreve como configurar o domínio para que o Comanda funcione como SaaS multi-tenant em produção.

## 1. Wildcard DNS

Aponte um **A record** ou **CNAME** wildcard para o deploy (Vercel, Cloudflare, etc):

```
*.comanda.app   →   cname.vercel-dns.com   (ou IP do deploy)
comanda.app     →   cname.vercel-dns.com
```

Isso faz com que **qualquer subdomínio** (`burguerdobairro.comanda.app`, `pizzariadojoao.comanda.app`, etc.) caia no mesmo deploy.

## 2. Subdomínio reservado: central

```
central.comanda.app  →  mesmo deploy
```

O front-end detecta `hostname === "central.comanda.app"` e:

- Não tenta carregar tenant do banco
- Não bloqueia rotas com 404 de tenant
- Acessa apenas `/central` e `/central/login`

## 3. Como o React resolve o tenant

Implementado em `src/contexts/TenantContext.tsx::resolveSlug()`:

| Hostname                                 | Resultado                          |
| ---------------------------------------- | ---------------------------------- |
| `burguerdobairro.comanda.app`            | slug = `burguerdobairro`           |
| `central.comanda.app`                    | `isCentralHost = true`, slug=null  |
| `comanda.app`                            | slug = `?tenant=` ou `default`     |
| `localhost` / `*.lovable.app` (preview)  | slug = `?tenant=` ou `default`     |

## 4. Vercel / hosting — Domains

1. No painel do Vercel, adicione o domínio **`comanda.app`** ao projeto
2. Adicione também **`*.comanda.app`** (wildcard) — Vercel pede plano Pro
3. Adicione **`central.comanda.app`** explicitamente
4. SSL é provisionado automaticamente para o wildcard

## 5. Onboarding de novo restaurante

1. Operação cadastra o tenant no painel `/central` com `slug=novonome`
2. Restaurante já fica acessível em `https://novonome.comanda.app`
3. Sem deploy adicional — o wildcard cobre

## 6. Rotas finais e quem pode acessar

| Rota                        | Tenant?   | Quem pode                        |
| --------------------------- | --------- | -------------------------------- |
| `/central`, `/central/login`| não       | usuários do painel master        |
| `/admin/*`                  | sim       | papel `admin`                    |
| `/kds`                      | sim       | papel `cozinha` ou `admin`       |
| `/pdv`                      | sim       | papel `caixa` ou `admin`         |
| `/garcom`                   | sim       | papel `garcom` ou `admin`        |
| `/`                         | sim       | público (cardápio)               |
| `/mesa/:numero`             | sim       | público (redireciona para `/`)   |
| `/acompanhar/:id`           | sim       | público                          |
| `/comprovante/:id`          | sim       | público                          |

Cada rota com login redireciona para `/admin/login` se a sessão estiver ausente ou o papel for inválido.

## 7. Garantia de isolamento entre tenants

- Todas as queries devem usar `tq(tenantId)` de `@/lib/tenant-query.ts`, que injeta `eq("tenant_id", tenantId)` automaticamente em SELECT/UPDATE/DELETE e `tenant_id` em INSERT.
- RLS no Supabase permite leitura pública (cardápio) e escrita pelo usuário autenticado; o filtro por tenant é feito na camada de aplicação via `tq()`.
- Nenhuma query manual sem `eq("tenant_id", ...)` deve ser feita em código novo.
