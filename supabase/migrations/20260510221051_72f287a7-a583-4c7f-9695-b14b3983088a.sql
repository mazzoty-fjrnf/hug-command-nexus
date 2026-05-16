
CREATE TABLE public.erros_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  endpoint text,
  status integer,
  mensagem text,
  criado_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.erros_log ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_erros_tenant_data ON public.erros_log(tenant_id, criado_em DESC);

CREATE POLICY "erros_select_auth" ON public.erros_log FOR SELECT TO authenticated USING (true);
CREATE POLICY "erros_insert_auth" ON public.erros_log FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "erros_insert_anon" ON public.erros_log FOR INSERT TO anon WITH CHECK (true);
