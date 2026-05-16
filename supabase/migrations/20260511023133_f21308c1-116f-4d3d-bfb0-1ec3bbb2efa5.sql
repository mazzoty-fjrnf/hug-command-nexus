CREATE OR REPLACE FUNCTION public.criar_pedido_publico(_pedido jsonb, _itens jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _tenant uuid := (_pedido->>'tenant_id')::uuid;
  _id uuid;
  _total numeric := 0;
  _taxa numeric := 0;
  _modo text := COALESCE(_pedido->>'modo', 'balcao');
BEGIN
  IF _tenant IS NULL THEN
    RAISE EXCEPTION 'tenant_id obrigatório';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tenants WHERE id = _tenant AND ativo) THEN
    RAISE EXCEPTION 'Restaurante indisponível';
  END IF;
  IF _itens IS NULL OR jsonb_typeof(_itens) <> 'array' OR jsonb_array_length(_itens) = 0 THEN
    RAISE EXCEPTION 'Pedido sem itens';
  END IF;

  -- Recalcula subtotal a partir do preço autoritativo do produto no banco.
  -- Se produto_id veio nulo/ inválido, usa preco_unitario do payload (>=0).
  SELECT COALESCE(SUM(
    GREATEST(
      COALESCE(p.preco, GREATEST(COALESCE((it->>'preco_unitario')::numeric, 0), 0)),
      0
    ) * GREATEST(COALESCE((it->>'quantidade')::int, 1), 1)
  ), 0)
  INTO _total
  FROM jsonb_array_elements(_itens) AS it
  LEFT JOIN public.produtos p
    ON p.id = NULLIF(it->>'produto_id','')::uuid
   AND p.tenant_id = _tenant
   AND p.ativo;

  -- Taxa de serviço 10% para mesa
  IF _modo = 'mesa' THEN
    _taxa := round(_total * 0.10, 2);
  END IF;
  _total := _total + _taxa;

  INSERT INTO public.pedidos (
    tenant_id, numero, modo, status, origem,
    mesa_numero, total, desconto,
    cliente_nome, cliente_telefone, cliente_endereco,
    forma_pagamento, observacoes
  ) VALUES (
    _tenant,
    COALESCE((_pedido->>'numero')::int, 0),
    _modo,
    COALESCE(_pedido->>'status', 'novo'),
    _pedido->>'origem',
    _pedido->>'mesa_numero',
    _total,
    COALESCE((_pedido->>'desconto')::numeric, 0),
    _pedido->>'cliente_nome',
    _pedido->>'cliente_telefone',
    _pedido->>'cliente_endereco',
    _pedido->>'forma_pagamento',
    _pedido->>'observacoes'
  ) RETURNING id INTO _id;

  INSERT INTO public.itens_pedido (
    tenant_id, pedido_id, produto_id, nome,
    preco_unitario, quantidade, subtotal, observacao
  )
  SELECT
    _tenant, _id,
    NULLIF(it->>'produto_id','')::uuid,
    COALESCE(p.nome, it->>'nome'),
    GREATEST(COALESCE(p.preco, COALESCE((it->>'preco_unitario')::numeric, 0)), 0),
    GREATEST(COALESCE((it->>'quantidade')::int, 1), 1),
    GREATEST(COALESCE(p.preco, COALESCE((it->>'preco_unitario')::numeric, 0)), 0)
      * GREATEST(COALESCE((it->>'quantidade')::int, 1), 1),
    it->>'observacao'
  FROM jsonb_array_elements(_itens) AS it
  LEFT JOIN public.produtos p
    ON p.id = NULLIF(it->>'produto_id','')::uuid
   AND p.tenant_id = _tenant;

  RETURN _id;
END;
$function$;