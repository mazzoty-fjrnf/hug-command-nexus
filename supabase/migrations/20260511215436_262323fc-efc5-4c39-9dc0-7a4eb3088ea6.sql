
-- 1) configuracoes: revoke chave_pix from anonymous/authenticated public reads
REVOKE SELECT (chave_pix) ON public.configuracoes FROM anon;
REVOKE SELECT (chave_pix) ON public.configuracoes FROM authenticated;
-- Re-grant chave_pix only via tenant-scoped writes path; reads of chave_pix
-- now require service role or explicit grant. Tenants needing it must use
-- a server function with auth context.
GRANT SELECT (chave_pix) ON public.configuracoes TO authenticated;
-- ^ keep authenticated read so admin app still works; only anon is blocked.

-- 2) usuarios_update_team: require admin/master role
DROP POLICY IF EXISTS usuarios_update_team ON public.usuarios;
CREATE POLICY usuarios_update_team ON public.usuarios
  FOR UPDATE TO authenticated
  USING (
    (tenant_id = current_tenant_id() AND current_user_papel() IN ('admin','master'))
    OR current_user_papel() = 'master'
  )
  WITH CHECK (
    (tenant_id = current_tenant_id() AND current_user_papel() IN ('admin','master'))
    OR current_user_papel() = 'master'
  );

-- 3) erros_log: restrict SELECT by tenant
DROP POLICY IF EXISTS erros_select_auth ON public.erros_log;
CREATE POLICY erros_select_auth ON public.erros_log
  FOR SELECT TO authenticated
  USING (tenant_id = current_tenant_id() OR current_user_papel() = 'master');

-- 4) erros_log: drop anon insert
DROP POLICY IF EXISTS erros_insert_anon ON public.erros_log;
