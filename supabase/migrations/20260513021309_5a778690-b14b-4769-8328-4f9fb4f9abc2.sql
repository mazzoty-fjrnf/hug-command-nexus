
CREATE TABLE public.tenant_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  nfeio_api_key text,
  nfeio_company_id text,
  nfeio_ambiente text NOT NULL DEFAULT 'homologacao'
    CHECK (nfeio_ambiente IN ('producao','homologacao')),
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_tenant_settings_tenant ON public.tenant_settings(tenant_id);

CREATE TRIGGER trg_tenant_settings_atualizado_em
BEFORE UPDATE ON public.tenant_settings
FOR EACH ROW EXECUTE FUNCTION public.update_atualizado_em();

ALTER TABLE public.tenant_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_settings_select"
ON public.tenant_settings FOR SELECT
TO authenticated
USING (
  public.current_user_papel() = 'master'
  OR tenant_id = public.current_tenant_id()
);

CREATE POLICY "tenant_settings_insert"
ON public.tenant_settings FOR INSERT
TO authenticated
WITH CHECK (
  public.current_user_papel() = 'master'
  OR (tenant_id = public.current_tenant_id() AND public.current_user_papel() = 'admin')
);

CREATE POLICY "tenant_settings_update"
ON public.tenant_settings FOR UPDATE
TO authenticated
USING (
  public.current_user_papel() = 'master'
  OR (tenant_id = public.current_tenant_id() AND public.current_user_papel() = 'admin')
)
WITH CHECK (
  public.current_user_papel() = 'master'
  OR (tenant_id = public.current_tenant_id() AND public.current_user_papel() = 'admin')
);

CREATE POLICY "tenant_settings_delete"
ON public.tenant_settings FOR DELETE
TO authenticated
USING (public.current_user_papel() = 'master');
