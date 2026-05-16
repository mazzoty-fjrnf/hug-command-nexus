
CREATE OR REPLACE FUNCTION public.get_comanda_publica(_tenant uuid, _mesa_numero text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _result jsonb;
BEGIN
  IF _tenant IS NULL OR _mesa_numero IS NULL OR length(trim(_mesa_numero)) = 0 THEN
    RETURN NULL;
  END IF;
  IF length(_mesa_numero) > 20 THEN
    RETURN NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tenants WHERE id = _tenant AND ativo) THEN
    RETURN NULL;
  END IF;

  WITH comanda AS (
    SELECT id, total, pessoas, aberta_em, status
    FROM public.comandas_mesa
    WHERE tenant_id = _tenant
      AND mesa_numero = _mesa_numero
      AND status = 'aberta'
    ORDER BY aberta_em DESC
    LIMIT 1
  ),
  ped AS (
    SELECT p.id, p.numero, p.status, p.total, p.criado_em, p.atualizado_em
    FROM public.pedidos p
    WHERE p.tenant_id = _tenant
      AND p.mesa_numero = _mesa_numero
      AND p.status IN ('novo','preparo','pronto','conta')
    ORDER BY p.criado_em ASC
  ),
  itens AS (
    SELECT i.pedido_id, i.id, i.nome, i.quantidade, i.preco_unitario, i.subtotal, i.observacao
    FROM public.itens_pedido i
    WHERE i.pedido_id IN (SELECT id FROM ped)
  )
  SELECT jsonb_build_object(
    'comanda', (SELECT to_jsonb(c) FROM comanda c),
    'pedidos', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'numero', p.numero,
          'status', p.status,
          'total', p.total,
          'criado_em', p.criado_em,
          'atualizado_em', p.atualizado_em,
          'itens', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
              'id', i.id,
              'nome', i.nome,
              'quantidade', i.quantidade,
              'preco_unitario', i.preco_unitario,
              'subtotal', i.subtotal,
              'observacao', i.observacao
            ) ORDER BY i.id)
            FROM itens i WHERE i.pedido_id = p.id
          ), '[]'::jsonb)
        ) ORDER BY p.criado_em
      ) FROM ped p
    ), '[]'::jsonb)
  ) INTO _result;

  RETURN _result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_comanda_publica(uuid, text) TO anon, authenticated;
