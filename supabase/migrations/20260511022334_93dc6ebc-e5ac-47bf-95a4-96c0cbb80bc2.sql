
CREATE OR REPLACE FUNCTION public.criar_pedido_publico(_pedido jsonb, _itens jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _tenant uuid := (_pedido->>'tenant_id')::uuid;
  _id uuid;
BEGIN
  IF _tenant IS NULL THEN
    RAISE EXCEPTION 'tenant_id obrigatório';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tenants WHERE id = _tenant AND ativo) THEN
    RAISE EXCEPTION 'Restaurante indisponível';
  END IF;

  INSERT INTO public.pedidos (
    tenant_id, numero, modo, status, origem,
    mesa_numero, total, desconto,
    cliente_nome, cliente_telefone, cliente_endereco,
    forma_pagamento, observacoes
  ) VALUES (
    _tenant,
    COALESCE((_pedido->>'numero')::int, 0),
    COALESCE(_pedido->>'modo', 'balcao'),
    COALESCE(_pedido->>'status', 'novo'),
    _pedido->>'origem',
    _pedido->>'mesa_numero',
    COALESCE((_pedido->>'total')::numeric, 0),
    COALESCE((_pedido->>'desconto')::numeric, 0),
    _pedido->>'cliente_nome',
    _pedido->>'cliente_telefone',
    _pedido->>'cliente_endereco',
    _pedido->>'forma_pagamento',
    _pedido->>'observacoes'
  ) RETURNING id INTO _id;

  IF _itens IS NOT NULL AND jsonb_typeof(_itens) = 'array' THEN
    INSERT INTO public.itens_pedido (
      tenant_id, pedido_id, produto_id, nome,
      preco_unitario, quantidade, subtotal, observacao
    )
    SELECT
      _tenant, _id,
      NULLIF(it->>'produto_id','')::uuid,
      it->>'nome',
      COALESCE((it->>'preco_unitario')::numeric, 0),
      COALESCE((it->>'quantidade')::int, 1),
      COALESCE((it->>'subtotal')::numeric, 0),
      it->>'observacao'
    FROM jsonb_array_elements(_itens) AS it;
  END IF;

  RETURN _id;
END;
$$;

REVOKE ALL ON FUNCTION public.criar_pedido_publico(jsonb, jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.criar_pedido_publico(jsonb, jsonb) TO anon, authenticated;
