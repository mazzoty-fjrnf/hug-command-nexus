
CREATE OR REPLACE FUNCTION public.get_troco_pedido_publico(_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH p AS (
    SELECT id, tenant_id, numero, total, forma_pagamento
    FROM public.pedidos
    WHERE id = _id
    LIMIT 1
  )
  SELECT GREATEST(m.valor - p.total, 0)
  FROM p
  JOIN public.movimentacoes_caixa m
    ON m.tenant_id = p.tenant_id
   AND m.motivo ILIKE 'Pedido #' || p.numero || ' · Dinheiro%'
  WHERE LOWER(COALESCE(p.forma_pagamento, '')) LIKE '%dinheiro%'
  LIMIT 1
$$;

GRANT EXECUTE ON FUNCTION public.get_troco_pedido_publico(uuid) TO anon, authenticated;

-- Limpa pedido de teste criado durante validação
DELETE FROM public.pedidos WHERE numero = 99999 AND mesa_numero = '99';
