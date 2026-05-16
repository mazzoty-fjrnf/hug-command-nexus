# Scripts de verificação

Garantem que cada migração da arquitetura modular não quebre o app.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run arch:check` | Guard de arquitetura modular (cross-module, shared, infrastructure, supabase). |
| `npm run typecheck` | `tsc --noEmit` em todo o projeto. |
| `npm run lint` | ESLint. |
| `npm run test` | Vitest (unit). |
| `npm run build` | Build de produção (Vite). |
| `npm run verify` | Encadeia tudo acima — usar antes de fechar uma migração. |

## Guard de arquitetura (`arch:check`)

Falha (exit 1) em:

1. Imports profundos entre módulos — `@/modules/<a>/algo` a partir de `@/modules/<b>/...`. Use a fachada `@/modules/<a>`.
2. `src/shared/**` importando de `@/modules/*` ou `@/app/*`.
3. `src/infrastructure/**` importando de `@/modules/*`, `@/shared/*` ou `@/app/*`.

Avisa (não falha) em:

- Uso direto de `@/integrations/supabase/client` fora de `*.functions.ts` /
  `*.server.ts` / `src/integrations/**` / `src/infrastructure/supabase/**`.
  Migrar gradualmente para `@/infrastructure/supabase`.

## CI

`.github/workflows/verify.yml` roda `arch:check`, typecheck, lint, test e build
em cada PR e push para `main`.