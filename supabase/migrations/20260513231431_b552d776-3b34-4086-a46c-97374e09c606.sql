-- ============================================================
-- PR 5 — Hardening RLS / SECURITY DEFINER
-- ============================================================

-- 1) tenants.telefone / endereco: remover do contrato anon
--    (mantém policy pública porque slug/nome/logo/cor são PUBLIC_SAFE,
--     mas revoga colunas sensíveis no nível de privilégio.)
REVOKE SELECT (telefone, endereco) ON public.tenants FROM anon;
REVOKE SELECT (telefone, endereco) ON public.tenants FROM PUBLIC;

-- 2) Resolução determinística de tenant/papel
--    Adiciona ORDER BY criado_em ASC para evitar drift se o mesmo
--    email existir em mais de um tenant.
CREATE OR REPLACE FUNCTION public.current_tenant_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT tenant_id
  FROM public.usuarios
  WHERE email = (auth.jwt() ->> 'email')
  ORDER BY criado_em ASC
  LIMIT 1
$function$;

CREATE OR REPLACE FUNCTION public.current_user_papel()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT papel
  FROM public.usuarios
  WHERE email = (auth.jwt() ->> 'email')
  ORDER BY criado_em ASC
  LIMIT 1
$function$;

-- 3) SECURITY DEFINER — restringir EXECUTE ao mínimo necessário.

-- 3a) RPCs administrativas: revogar de anon, manter authenticated.
REVOKE EXECUTE ON FUNCTION public.proximo_numero_pedido(uuid)       FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.seed_mesas_padrao(uuid)           FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.incrementar_total_comanda(uuid, numeric) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.rotacionar_token_mesa(uuid)       FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.listar_webhook_logs_nota(text)    FROM anon, PUBLIC;
GRANT  EXECUTE ON FUNCTION public.proximo_numero_pedido(uuid)       TO authenticated;
GRANT  EXECUTE ON FUNCTION public.seed_mesas_padrao(uuid)           TO authenticated;
GRANT  EXECUTE ON FUNCTION public.incrementar_total_comanda(uuid, numeric) TO authenticated;
GRANT  EXECUTE ON FUNCTION public.rotacionar_token_mesa(uuid)       TO authenticated;
GRANT  EXECUTE ON FUNCTION public.listar_webhook_logs_nota(text)    TO authenticated;

-- 3b) Funções de trigger: nenhum cliente deve invocar diretamente.
REVOKE EXECUTE ON FUNCTION public.update_atualizado_em()        FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.registrar_historico_status() FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.sync_pedido_canal_modo()     FROM anon, authenticated, PUBLIC;

-- 3c) Helpers de RLS: usados por policies, mantém para authenticated.
--     anon não precisa (policies anon não chamam essas funções).
REVOKE EXECUTE ON FUNCTION public.current_tenant_id()  FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.current_user_papel() FROM anon, PUBLIC;
GRANT  EXECUTE ON FUNCTION public.current_tenant_id()  TO authenticated;
GRANT  EXECUTE ON FUNCTION public.current_user_papel() TO authenticated;

-- 3d) RPCs públicas intencionais (cardápio QR/checkout): mantém anon.
--     get_mesa_by_token, get_pedido_publico, get_troco_pedido_publico,
--     criar_pedido_publico — sem alteração.
