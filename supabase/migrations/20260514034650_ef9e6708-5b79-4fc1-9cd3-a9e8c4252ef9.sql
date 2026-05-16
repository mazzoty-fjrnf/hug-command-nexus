DROP POLICY IF EXISTS usuarios_write_team ON public.usuarios;

CREATE POLICY usuarios_write_team ON public.usuarios
  FOR INSERT
  TO authenticated
  WITH CHECK (
    ((current_user_papel() = 'master'::text) AND (papel <> 'master'::text))
    OR (
      (tenant_id = current_tenant_id())
      AND (current_user_papel() = 'admin'::text)
      AND (papel = ANY (ARRAY['caixa'::text, 'garcom'::text, 'cozinha'::text]))
    )
  );