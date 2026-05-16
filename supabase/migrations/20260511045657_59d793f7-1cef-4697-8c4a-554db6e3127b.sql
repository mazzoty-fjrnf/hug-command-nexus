
-- 1. mesas_config
CREATE TABLE public.mesas_config (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id uuid NOT NULL,
  numero int NOT NULL,
  area text NOT NULL DEFAULT 'Salão',
  ordem int NOT NULL DEFAULT 0,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, numero)
);
CREATE INDEX idx_mesas_config_tenant ON public.mesas_config(tenant_id, ativo, area, ordem);

ALTER TABLE public.mesas_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY mesas_config_select_auth ON public.mesas_config
  FOR SELECT TO authenticated
  USING ((tenant_id = current_tenant_id()) OR (current_user_papel() = 'master'));

CREATE POLICY mesas_config_write_auth ON public.mesas_config
  FOR ALL TO authenticated
  USING ((tenant_id = current_tenant_id()) OR (current_user_papel() = 'master'))
  WITH CHECK ((tenant_id = current_tenant_id()) OR (current_user_papel() = 'master'));

CREATE TRIGGER trg_mesas_config_atualizado
  BEFORE UPDATE ON public.mesas_config
  FOR EACH ROW EXECUTE FUNCTION public.update_atualizado_em();

-- 2. seed_mesas_padrao
CREATE OR REPLACE FUNCTION public.seed_mesas_padrao(_tenant uuid)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _existe int;
  _criadas int := 0;
BEGIN
  SELECT COUNT(*) INTO _existe FROM public.mesas_config WHERE tenant_id = _tenant;
  IF _existe > 0 THEN RETURN 0; END IF;

  WITH novas AS (
    INSERT INTO public.mesas_config (tenant_id, numero, area, ordem)
    SELECT _tenant, n, area, n
    FROM (
      SELECT generate_series(1,12) AS n, 'Salão' AS area
      UNION ALL SELECT generate_series(13,16), 'Mezanino'
      UNION ALL SELECT generate_series(17,20), 'Varanda'
      UNION ALL SELECT generate_series(21,24), 'Balcão'
    ) src
    RETURNING 1
  )
  SELECT COUNT(*) INTO _criadas FROM novas;

  RETURN _criadas;
END;
$$;

-- 3. pedidos_seq + proximo_numero_pedido
CREATE TABLE public.pedidos_seq (
  tenant_id uuid PRIMARY KEY,
  ultimo int NOT NULL DEFAULT 0
);
ALTER TABLE public.pedidos_seq ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.proximo_numero_pedido(_tenant uuid)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _n int;
  _base int;
BEGIN
  _base := COALESCE((SELECT MAX(numero) FROM public.pedidos WHERE tenant_id = _tenant), 0);

  INSERT INTO public.pedidos_seq AS s (tenant_id, ultimo)
  VALUES (_tenant, _base + 1)
  ON CONFLICT (tenant_id) DO UPDATE
    SET ultimo = GREATEST(s.ultimo, EXCLUDED.ultimo - 1) + 1
  RETURNING ultimo INTO _n;

  RETURN _n;
END;
$$;

GRANT EXECUTE ON FUNCTION public.proximo_numero_pedido(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.seed_mesas_padrao(uuid) TO authenticated;

-- 4. pessoas em comandas_mesa e pedidos
ALTER TABLE public.comandas_mesa ADD COLUMN pessoas int NOT NULL DEFAULT 1;
ALTER TABLE public.pedidos ADD COLUMN pessoas int NOT NULL DEFAULT 1;
