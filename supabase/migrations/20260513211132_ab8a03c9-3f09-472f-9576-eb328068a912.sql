
-- Revoke execution from anon for sensitive SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.current_tenant_id() FROM anon;
REVOKE EXECUTE ON FUNCTION public.current_user_papel() FROM anon;
REVOKE EXECUTE ON FUNCTION public.proximo_numero_pedido(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.seed_mesas_padrao(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.listar_webhook_logs_nota(text) FROM anon;

-- Add restrictive policies to tables with RLS but no policy
-- pedidos_seq: only SECURITY DEFINER functions and service_role should touch this
CREATE POLICY "pedidos_seq_no_client_access"
  ON public.pedidos_seq
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- webhook_logs: only writable by webhook server route via supabaseAdmin
CREATE POLICY "webhook_logs_no_client_access"
  ON public.webhook_logs
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);
