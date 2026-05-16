CREATE OR REPLACE FUNCTION public.listar_webhook_logs_nota(_nfeio_id text)
RETURNS SETOF public.webhook_logs
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT wl.*
  FROM public.webhook_logs wl
  WHERE wl.payload->>'id' = _nfeio_id
    AND EXISTS (
      SELECT 1 FROM public.notas_fiscais n
      WHERE n.nfeio_id = _nfeio_id
        AND (n.tenant_id = public.current_tenant_id()
             OR public.current_user_papel() = 'master')
    )
  ORDER BY wl.created_at ASC
$$;

REVOKE ALL ON FUNCTION public.listar_webhook_logs_nota(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.listar_webhook_logs_nota(text) TO authenticated;