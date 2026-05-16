-- 1) AVALIACOES: validar tenant + pedido
DROP POLICY IF EXISTS avaliacoes_insert_public ON public.avaliacoes;
CREATE POLICY avaliacoes_insert_public ON public.avaliacoes
  FOR INSERT TO public
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.tenants t
      WHERE t.id = avaliacoes.tenant_id AND t.ativo
    )
    AND EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id = avaliacoes.pedido_id
        AND p.tenant_id = avaliacoes.tenant_id
    )
  );

-- 2) USUARIOS: restringir criação de papéis elevados
DROP POLICY IF EXISTS usuarios_write_team ON public.usuarios;
CREATE POLICY usuarios_write_team ON public.usuarios
  FOR INSERT TO authenticated
  WITH CHECK (
    -- master pode criar qualquer papel exceto outro master
    (current_user_papel() = 'master' AND papel <> 'master')
    OR
    -- admin do mesmo tenant pode criar caixa/garcom
    (
      tenant_id = current_tenant_id()
      AND current_user_papel() = 'admin'
      AND papel IN ('caixa','garcom')
    )
  );

-- 3) ERROS_LOG: restringir escrita por tenant
DROP POLICY IF EXISTS erros_insert_auth ON public.erros_log;
CREATE POLICY erros_insert_auth ON public.erros_log
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = current_tenant_id()
    OR current_user_papel() = 'master'
  );

-- 4/5) STORAGE: bucket produtos privado + uploads por tenant
UPDATE storage.buckets SET public = false WHERE id = 'produtos';

-- Leitura pública por URL (objetos individuais) continua funcionando
DROP POLICY IF EXISTS "produtos_public_read" ON storage.objects;
CREATE POLICY "produtos_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'produtos');

-- Upload restrito: path deve começar com {tenant_id}/
DROP POLICY IF EXISTS "produtos_tenant_insert" ON storage.objects;
CREATE POLICY "produtos_tenant_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'produtos'
    AND (
      (storage.foldername(name))[1] = current_tenant_id()::text
      OR current_user_papel() = 'master'
    )
  );

DROP POLICY IF EXISTS "produtos_tenant_update" ON storage.objects;
CREATE POLICY "produtos_tenant_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'produtos'
    AND (
      (storage.foldername(name))[1] = current_tenant_id()::text
      OR current_user_papel() = 'master'
    )
  )
  WITH CHECK (
    bucket_id = 'produtos'
    AND (
      (storage.foldername(name))[1] = current_tenant_id()::text
      OR current_user_papel() = 'master'
    )
  );

DROP POLICY IF EXISTS "produtos_tenant_delete" ON storage.objects;
CREATE POLICY "produtos_tenant_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'produtos'
    AND (
      (storage.foldername(name))[1] = current_tenant_id()::text
      OR current_user_papel() = 'master'
    )
  );