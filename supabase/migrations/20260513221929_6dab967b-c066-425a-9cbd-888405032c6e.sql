-- PR 2: reduzir superfície de IDOR nas RPCs públicas

DROP FUNCTION IF EXISTS public.get_itens_pedido_publico(uuid);
DROP FUNCTION IF EXISTS public.get_pedido_publico(uuid);

CREATE OR REPLACE FUNCTION public.get_pedido_publico(_id uuid)
RETURNS TABLE(
  id uuid,
  numero integer,
  status text,
  modo text,
  total numeric,
  cliente_nome text,
  tenant_id uuid,
  criado_em timestamptz
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT p.id, p.numero, p.status, p.modo, p.total,
         p.cliente_nome, p.tenant_id, p.criado_em
  FROM public.pedidos p
  WHERE p.id = _id
  LIMIT 1
$$;

REVOKE ALL ON FUNCTION public.get_pedido_publico(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.get_pedido_publico(uuid) TO anon, authenticated;