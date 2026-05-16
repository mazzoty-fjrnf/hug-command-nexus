-- 1. Fix status injection in public RPC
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
  _status text := COALESCE(_pedido->>'status', 'novo');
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

  -- Pedidos públicos sempre nascem como 'novo' (anti workflow bypass)
  IF _status <> 'novo' THEN
    RAISE EXCEPTION 'Status inválido para pedido público';
  END IF;

  _len := jsonb_array_length(_itens);
  IF _len < 1 OR _len > 100 THEN
    RAISE EXCEPTION 'Pedido com número de itens inválido (1 a 100)';
  END IF;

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
    'novo',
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

-- 2. Auditoria por tenant (forense operacional)
CREATE TABLE IF NOT EXISTS public.auditoria_tenant (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  ator_email text NOT NULL,
  ator_papel text,
  acao text NOT NULL,
  alvo_tipo text,
  alvo_id uuid,
  detalhes jsonb,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_auditoria_tenant_tenant_data
  ON public.auditoria_tenant (tenant_id, criado_em DESC);

ALTER TABLE public.auditoria_tenant ENABLE ROW LEVEL SECURITY;

CREATE POLICY auditoria_tenant_select
  ON public.auditoria_tenant
  FOR SELECT
  TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    OR public.current_user_papel() = 'master'
  );

CREATE POLICY auditoria_tenant_insert
  ON public.auditoria_tenant
  FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    OR public.current_user_papel() = 'master'
  );