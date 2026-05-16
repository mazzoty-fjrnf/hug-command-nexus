
-- 1. tenants.cardapio_publico
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS cardapio_publico boolean NOT NULL DEFAULT true;

-- 2. get_configuracoes_publicas: respeita RLS + só serve tenants com cardápio público
CREATE OR REPLACE FUNCTION public.get_configuracoes_publicas(_tenant uuid)
RETURNS TABLE (
  tempo_estimado_minutos integer,
  tempo_rush_adicional integer,
  modo_rush_ativo boolean,
  delivery_ativo boolean,
  balcao_ativo boolean,
  mesa_ativo boolean,
  taxa_entrega numeric,
  pix_recebedor text,
  horario_abertura time,
  horario_fechamento time
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
SET row_security = on
AS $$
  SELECT c.tempo_estimado_minutos, c.tempo_rush_adicional, c.modo_rush_ativo,
         c.delivery_ativo, c.balcao_ativo, c.mesa_ativo, c.taxa_entrega,
         c.pix_recebedor, c.horario_abertura, c.horario_fechamento
  FROM public.configuracoes c
  JOIN public.tenants t ON t.id = c.tenant_id
  WHERE c.tenant_id = _tenant
    AND t.ativo
    AND t.cardapio_publico = true
  LIMIT 1;
$$;

-- 3. Realtime: regex estrutural e remoção do INSERT
DROP POLICY IF EXISTS realtime_tenant_scoped_select ON realtime.messages;
DROP POLICY IF EXISTS realtime_tenant_scoped_insert ON realtime.messages;

CREATE POLICY realtime_tenant_scoped_select
  ON realtime.messages
  FOR SELECT
  TO authenticated
  USING (
    public.current_user_papel() = 'master'
    OR (
      public.current_tenant_id() IS NOT NULL
      AND realtime.topic() ~ (
        '^(tenant|mesa):v1:' ||
        public.current_tenant_id()::text ||
        '(:|$)'
      )
    )
  );
