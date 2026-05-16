-- PR1: Security hardening — payload limits

ALTER TABLE public.pedidos
  ADD CONSTRAINT pedidos_cliente_nome_len CHECK (cliente_nome IS NULL OR length(cliente_nome) <= 120),
  ADD CONSTRAINT pedidos_cliente_tel_len CHECK (cliente_telefone IS NULL OR length(cliente_telefone) <= 30),
  ADD CONSTRAINT pedidos_cliente_end_len CHECK (cliente_endereco IS NULL OR length(cliente_endereco) <= 300),
  ADD CONSTRAINT pedidos_obs_len CHECK (observacoes IS NULL OR length(observacoes) <= 500),
  ADD CONSTRAINT pedidos_forma_pgto_len CHECK (forma_pagamento IS NULL OR length(forma_pagamento) <= 40),
  ADD CONSTRAINT pedidos_mesa_num_len CHECK (mesa_numero IS NULL OR length(mesa_numero) <= 20),
  ADD CONSTRAINT pedidos_desconto_nn CHECK (desconto >= 0);

ALTER TABLE public.itens_pedido
  ADD CONSTRAINT itens_qtd_range CHECK (quantidade BETWEEN 1 AND 99),
  ADD CONSTRAINT itens_nome_len CHECK (length(nome) <= 200),
  ADD CONSTRAINT itens_obs_len CHECK (observacao IS NULL OR length(observacao) <= 500),
  ADD CONSTRAINT itens_preco_nn CHECK (preco_unitario >= 0),
  ADD CONSTRAINT itens_subtotal_nn CHECK (subtotal >= 0);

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
  _len int;
  _it jsonb;
BEGIN
  IF _tenant IS NULL THEN
    RAISE EXCEPTION 'tenant_id obrigatório';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tenants WHERE id = _tenant AND ativo) THEN
    RAISE EXCEPTION 'Restaurante indisponível';
  END IF;
  IF _itens IS NULL OR jsonb_typeof(_itens) <> 'array' THEN
    RAISE EXCEPTION 'Pedido sem itens';
  END IF;

  _len := jsonb_array_length(_itens);
  IF _len < 1 OR _len > 100 THEN
    RAISE EXCEPTION 'Pedido com número de itens inválido (1 a 100)';
  END IF;

  -- Limites de payload (anti-abuse)
  IF length(COALESCE(_pedido->>'cliente_nome','')) > 120 THEN
    RAISE EXCEPTION 'Nome do cliente muito longo';
  END IF;
  IF length(COALESCE(_pedido->>'cliente_telefone','')) > 30 THEN
    RAISE EXCEPTION 'Telefone inválido';
  END IF;
  IF length(COALESCE(_pedido->>'cliente_endereco','')) > 300 THEN
    RAISE EXCEPTION 'Endereço muito longo';
  END IF;
  IF length(COALESCE(_pedido->>'observacoes','')) > 500 THEN
    RAISE EXCEPTION 'Observações muito longas';
  END IF;
  IF length(COALESCE(_pedido->>'forma_pagamento','')) > 40 THEN
    RAISE EXCEPTION 'Forma de pagamento inválida';
  END IF;
  IF length(COALESCE(_pedido->>'mesa_numero','')) > 20 THEN
    RAISE EXCEPTION 'Número de mesa inválido';
  END IF;
  IF COALESCE((_pedido->>'desconto')::numeric, 0) < 0 THEN
    RAISE EXCEPTION 'Desconto inválido';
  END IF;

  -- Validar cada item
  FOR _it IN SELECT * FROM jsonb_array_elements(_itens) LOOP
    IF GREATEST(COALESCE((_it->>'quantidade')::int, 1), 1) > 99 THEN
      RAISE EXCEPTION 'Quantidade por item excede o limite (99)';
    END IF;
    IF length(COALESCE(_it->>'nome','')) > 200 THEN
      RAISE EXCEPTION 'Nome de item muito longo';
    END IF;
    IF length(COALESCE(_it->>'observacao','')) > 500 THEN
      RAISE EXCEPTION 'Observação de item muito longa';
    END IF;
  END LOOP;

  -- Recalcula subtotal a partir do preço autoritativo do produto no banco.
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