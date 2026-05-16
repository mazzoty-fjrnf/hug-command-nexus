# src/infrastructure

Camada de infraestrutura: providers e integrações externas.

## Princípios

- Toda integração externa (Supabase, websocket, API HTTP, cache, monitoring,
  storage) **deve** passar por aqui.
- Cada provider exporta uma fachada estável; consumidores fora de
  `infrastructure/` **não** importam paths internos do provider.
- Sem regra de domínio. Sem React. Sem tenant. Sem auth.

## Layout

```
infrastructure/
└── supabase/
    └── index.ts   # re-exporta o cliente browser-safe e tipos
```

## Supabase

Os arquivos em `src/integrations/supabase/*` são **auto-gerados** pelo
Lovable e não devem ser editados manualmente. A fachada
`@/infrastructure/supabase` apenas expõe o cliente browser e os tipos.

| Camada                                        | Onde importar de                                  |
| --------------------------------------------- | ------------------------------------------------- |
| Cliente browser (publishable key, RLS)        | `@/infrastructure/supabase` ou `@/integrations/supabase/client` |
| Tipos do schema                               | `@/infrastructure/supabase`                       |
| Server fn autenticada (RLS como o usuário)    | `@/integrations/supabase/auth-middleware`         |
| Server fn admin (service role, bypassa RLS)   | `@/integrations/supabase/client.server`           |

**Importante (TanStack import graph):** `client.server` e `auth-middleware`
só podem ser importados em arquivos `*.functions.ts` finos contendo
exclusivamente `createServerFn`. Importá-los a partir de qualquer arquivo
isomórfico contamina o bundle do browser.