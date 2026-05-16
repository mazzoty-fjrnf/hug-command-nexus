-- =========================================================
-- 1) notificacoes_outbox: SELECT só para admin/caixa/master
-- =========================================================
DROP POLICY IF EXISTS notificacoes_auth ON public.notificacoes_outbox;

CREATE POLICY notificacoes_outbox_select_priv
ON public.notificacoes_outbox
FOR SELECT
TO authenticated
USING (
  current_user_papel() = 'master'
  OR (
    tenant_id = current_tenant_id()
    AND current_user_papel() = ANY (ARRAY['admin','caixa'])
  )
);

CREATE POLICY notificacoes_outbox_write_auth
ON public.notificacoes_outbox
FOR INSERT
TO authenticated
WITH CHECK (
  tenant_id = current_tenant_id() OR current_user_papel() = 'master'
);

CREATE POLICY notificacoes_outbox_update_auth
ON public.notificacoes_outbox
FOR UPDATE
TO authenticated
USING (
  tenant_id = current_tenant_id() OR current_user_papel() = 'master'
)
WITH CHECK (
  tenant_id = current_tenant_id() OR current_user_papel() = 'master'
);

CREATE POLICY notificacoes_outbox_delete_priv
ON public.notificacoes_outbox
FOR DELETE
TO authenticated
USING (
  current_user_papel() = 'master'
  OR (
    tenant_id = current_tenant_id()
    AND current_user_papel() = 'admin'
  )
);

-- =========================================================
-- 2) notas_fiscais: SELECT só para admin/caixa/master
-- =========================================================
DROP POLICY IF EXISTS notas_fiscais_select ON public.notas_fiscais;

CREATE POLICY notas_fiscais_select_priv
ON public.notas_fiscais
FOR SELECT
TO authenticated
USING (
  current_user_papel() = 'master'
  OR (
    tenant_id = current_tenant_id()
    AND current_user_papel() = ANY (ARRAY['admin','caixa'])
  )
);

-- =========================================================
-- 3) webhooks: ALL só para admin/master
-- =========================================================
DROP POLICY IF EXISTS webhooks_auth ON public.webhooks;

CREATE POLICY webhooks_admin_master
ON public.webhooks
FOR ALL
TO authenticated
USING (
  current_user_papel() = 'master'
  OR (
    tenant_id = current_tenant_id()
    AND current_user_papel() = 'admin'
  )
)
WITH CHECK (
  current_user_papel() = 'master'
  OR (
    tenant_id = current_tenant_id()
    AND current_user_papel() = 'admin'
  )
);

-- =========================================================
-- 4) features_tenant: remover leitura pública
-- =========================================================
DROP POLICY IF EXISTS features_select ON public.features_tenant;

CREATE POLICY features_tenant_select_auth
ON public.features_tenant
FOR SELECT
TO authenticated
USING (
  tenant_id = current_tenant_id()
  OR current_user_papel() = 'master'
);

-- =========================================================
-- 5) Cleanup do seed de teste
-- =========================================================
DELETE FROM public.notificacoes_outbox
WHERE destinatario = '+5511999990000'
  AND tenant_id = '628a3b98-d2f0-4da7-9bd2-dbac3e863a2e'::uuid;

DELETE FROM public.usuarios
WHERE email = 'garcom-teste@comandanamao.local';