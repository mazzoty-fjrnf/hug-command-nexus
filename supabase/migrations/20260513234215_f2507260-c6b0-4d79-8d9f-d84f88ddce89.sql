-- 1. REVOGAR EXECUTE GLOBAL
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM anon;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM authenticated;

-- 2. DEFAULT PRIVILEGES — funções novas nascem sem EXECUTE p/ cliente
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated, PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE service_role IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated, PUBLIC;

-- 3. RE-EXPOR PÚBLICAS (allowlist anon + authenticated)
GRANT EXECUTE ON FUNCTION public.get_mesa_by_token(text)              TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.criar_pedido_publico(jsonb, jsonb)   TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_pedido_publico(uuid)             TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_troco_pedido_publico(uuid)       TO anon, authenticated;

-- 4. HELPERS USADOS PELO RLS + OPERACIONAIS DO PDV (authenticated)
GRANT EXECUTE ON FUNCTION public.current_tenant_id()                  TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_papel()                 TO authenticated;
GRANT EXECUTE ON FUNCTION public.proximo_numero_pedido(uuid)          TO authenticated;
GRANT EXECUTE ON FUNCTION public.seed_mesas_padrao(uuid)              TO authenticated;
GRANT EXECUTE ON FUNCTION public.listar_webhook_logs_nota(text)       TO authenticated;
GRANT EXECUTE ON FUNCTION public.incrementar_total_comanda(uuid, numeric) TO authenticated;

-- 5. BLOQUEIO EXPLÍCITO — críticas / administrativas
REVOKE EXECUTE ON FUNCTION public.rotacionar_token_mesa(uuid)
  FROM PUBLIC, anon, authenticated;

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT n.nspname, p.proname,
           pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND (
            p.proname ILIKE 'create_tenant%'
         OR p.proname ILIKE 'update_tenant%'
         OR p.proname ILIKE 'delete_tenant%'
         OR p.proname ILIKE '%admin%'
         OR p.proname ILIKE '%service%'
         OR p.proname ILIKE '%secret%'
         OR p.proname ILIKE '%bypass%'
         OR p.proname ILIKE '%set_role%'
         OR p.proname ILIKE 'reset_%'
      )
  LOOP
    EXECUTE format(
      'REVOKE EXECUTE ON FUNCTION %I.%I(%s) FROM PUBLIC, anon, authenticated;',
      r.nspname, r.proname, r.args
    );
  END LOOP;
END $$;