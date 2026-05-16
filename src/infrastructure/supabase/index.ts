/**
 * src/infrastructure/supabase — fachada do provider Supabase para uso geral.
 *
 * Esta fachada expõe APENAS o cliente browser-safe e os tipos.
 * NÃO re-exporta `client.server` nem `auth-middleware`:
 *   • `client.server` é server-only (service role, bypassa RLS). Importar
 *     transitivamente em módulos client-safe quebra o splitter do TanStack
 *     (ver knowledge: tanstack-supabase-import-graph). Importe direto de
 *     `@/integrations/supabase/client.server` em arquivos `.functions.ts`
 *     finos contendo apenas `createServerFn`.
 *   • `auth-middleware` deve ser importado direto em handlers de
 *     `createServerFn` para preservar a fronteira server/client.
 *
 * Os arquivos em `src/integrations/supabase/*` são auto-gerados pelo Lovable.
 * Esta camada apenas adiciona uma fachada estável seguindo a arquitetura
 * modular — não duplica nem reescreve o cliente.
 */

export { supabase } from "@/integrations/supabase/client";
export type { Database } from "@/integrations/supabase/types";