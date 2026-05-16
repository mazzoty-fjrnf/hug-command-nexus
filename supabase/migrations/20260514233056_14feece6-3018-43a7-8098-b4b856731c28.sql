WITH t AS (SELECT id AS tid FROM public.tenants WHERE slug='demo'),
base AS (SELECT COALESCE(MAX(numero),0) AS n FROM public.pedidos, t WHERE tenant_id=tid),
prod AS (
  SELECT
    (SELECT id FROM produtos WHERE nome='Cheeseburger Clássico'         AND tenant_id=(SELECT tid FROM t)) AS cheese,
    (SELECT id FROM produtos WHERE nome='Bacon Duplo'                   AND tenant_id=(SELECT tid FROM t)) AS bacon,
    (SELECT id FROM produtos WHERE nome='Veggie Grelhado'               AND tenant_id=(SELECT tid FROM t)) AS veggie,
    (SELECT id FROM produtos WHERE nome='Batata Rústica'                AND tenant_id=(SELECT tid FROM t)) AS batata,
    (SELECT id FROM produtos WHERE nome='Onion Rings'                   AND tenant_id=(SELECT tid FROM t)) AS onion,
    (SELECT id FROM produtos WHERE nome='Nuggets de Frango'             AND tenant_id=(SELECT tid FROM t)) AS nugg,
    (SELECT id FROM produtos WHERE nome='Coca-Cola Lata'                AND tenant_id=(SELECT tid FROM t)) AS coca,
    (SELECT id FROM produtos WHERE nome='Cerveja Artesanal'             AND tenant_id=(SELECT tid FROM t)) AS cerv,
    (SELECT id FROM produtos WHERE nome='Suco de Laranja'               AND tenant_id=(SELECT tid FROM t)) AS suco,
    (SELECT id FROM produtos WHERE nome='Pudim de Leite'                AND tenant_id=(SELECT tid FROM t)) AS pud,
    (SELECT id FROM produtos WHERE nome='Brownie com Sorvete'           AND tenant_id=(SELECT tid FROM t)) AS brown,
    (SELECT id FROM produtos WHERE nome='Cheesecake de Frutas Vermelhas' AND tenant_id=(SELECT tid FROM t)) AS chee
),
seed (rn, modo, status, mesa_numero, cliente_nome, cliente_telefone, cliente_endereco, forma_pagamento, observacoes, minutes_ago, items) AS (
  VALUES
    (1,  'mesa',    'novo',       '5',  NULL::text, NULL::text, NULL::text, 'na conta',  'Sem cebola no burger', 2,
      '[{"k":"cheese","q":2},{"k":"batata","q":1},{"k":"coca","q":2}]'::jsonb),
    (2,  'mesa',    'preparo',    '12', NULL,NULL,NULL,'na conta',NULL, 7,
      '[{"k":"bacon","q":1},{"k":"onion","q":1},{"k":"cerv","q":2}]'::jsonb),
    (3,  'mesa',    'preparo',    '3',  NULL,NULL,NULL,'na conta','Ponto: mal passado', 11,
      '[{"k":"cheese","q":1},{"k":"veggie","q":1},{"k":"suco","q":2}]'::jsonb),
    (4,  'mesa',    'pronto',     '8',  NULL,NULL,NULL,'na conta',NULL, 14,
      '[{"k":"nugg","q":1},{"k":"batata","q":1},{"k":"coca","q":1}]'::jsonb),
    (5,  'mesa',    'pronto',     '17', NULL,NULL,NULL,'na conta',NULL, 18,
      '[{"k":"bacon","q":2},{"k":"onion","q":1},{"k":"cerv","q":3}]'::jsonb),
    (6,  'mesa',    'conta',      '1',  NULL,NULL,NULL,'pix',NULL, 35,
      '[{"k":"cheese","q":2},{"k":"batata","q":2},{"k":"coca","q":2},{"k":"pud","q":2}]'::jsonb),
    (7,  'mesa',    'conta',      '21', NULL,NULL,NULL,'crédito',NULL, 42,
      '[{"k":"veggie","q":1},{"k":"suco","q":1},{"k":"chee","q":1}]'::jsonb),
    (8,  'balcao',  'novo',       NULL, 'Lucas',NULL,NULL,'pix',NULL, 1,
      '[{"k":"cheese","q":1},{"k":"coca","q":1}]'::jsonb),
    (9,  'balcao',  'preparo',    NULL, 'Bia',NULL,NULL,'crédito',NULL, 5,
      '[{"k":"bacon","q":1},{"k":"batata","q":1},{"k":"cerv","q":1}]'::jsonb),
    (10, 'balcao',  'pronto',     NULL, 'Marcos',NULL,NULL,'dinheiro',NULL, 9,
      '[{"k":"nugg","q":2},{"k":"coca","q":2}]'::jsonb),
    (11, 'balcao',  'finalizado', NULL, 'Sofia',NULL,NULL,'débito',NULL, 60,
      '[{"k":"veggie","q":1},{"k":"suco","q":1}]'::jsonb),
    (12, 'balcao',  'finalizado', NULL, 'Pedro',NULL,NULL,'pix',NULL, 90,
      '[{"k":"cheese","q":1},{"k":"batata","q":1},{"k":"coca","q":1}]'::jsonb),
    (13, 'delivery','novo',       NULL, 'Ana Souza','11988880001','Av. Paulista 1000, ap 52','pix','Tocar interfone', 3,
      '[{"k":"bacon","q":2},{"k":"onion","q":1},{"k":"coca","q":2}]'::jsonb),
    (14, 'delivery','preparo',    NULL, 'Renato Costa','11988880002','Rua Augusta 250','crédito',NULL, 8,
      '[{"k":"cheese","q":1},{"k":"batata","q":1},{"k":"brown","q":1}]'::jsonb),
    (15, 'delivery','pronto',     NULL, 'Camila Lima','11988880003','Rua dos Pinheiros 500','dinheiro','Troco para 100', 16,
      '[{"k":"nugg","q":1},{"k":"veggie","q":1},{"k":"suco","q":2}]'::jsonb),
    (16, 'delivery','finalizado', NULL, 'João Pereira','11988880004','Av. Brigadeiro 900','pix',NULL, 75,
      '[{"k":"cheese","q":2},{"k":"coca","q":2},{"k":"pud","q":1}]'::jsonb),
    (17, 'mesa',    'finalizado', '7',  NULL,NULL,NULL,'crédito',NULL, 120,
      '[{"k":"bacon","q":2},{"k":"onion","q":2},{"k":"cerv","q":4}]'::jsonb),
    (18, 'mesa',    'finalizado', '14', NULL,NULL,NULL,'pix',NULL, 150,
      '[{"k":"cheese","q":3},{"k":"batata","q":2},{"k":"coca","q":3},{"k":"chee","q":2}]'::jsonb)
),
expanded AS (
  SELECT s.rn, s.modo, s.status, s.mesa_numero, s.cliente_nome, s.cliente_telefone,
         s.cliente_endereco, s.forma_pagamento, s.observacoes, s.minutes_ago,
         (jsonb_array_elements(s.items)->>'k') AS k,
         (jsonb_array_elements(s.items)->>'q')::int AS q
  FROM seed s
),
linhas AS (
  SELECT e.rn,
    CASE e.k
      WHEN 'cheese' THEN (SELECT cheese FROM prod) WHEN 'bacon' THEN (SELECT bacon FROM prod)
      WHEN 'veggie' THEN (SELECT veggie FROM prod) WHEN 'batata' THEN (SELECT batata FROM prod)
      WHEN 'onion'  THEN (SELECT onion  FROM prod) WHEN 'nugg'   THEN (SELECT nugg   FROM prod)
      WHEN 'coca'   THEN (SELECT coca   FROM prod) WHEN 'cerv'   THEN (SELECT cerv   FROM prod)
      WHEN 'suco'   THEN (SELECT suco   FROM prod) WHEN 'pud'    THEN (SELECT pud    FROM prod)
      WHEN 'brown'  THEN (SELECT brown  FROM prod) WHEN 'chee'   THEN (SELECT chee   FROM prod)
    END AS produto_id,
    e.q AS quantidade
  FROM expanded e
),
linhas_full AS (
  SELECT l.rn, l.produto_id, l.quantidade, p.nome AS produto_nome, p.preco AS preco_unit
  FROM linhas l JOIN produtos p ON p.id = l.produto_id
),
totais AS (SELECT rn, SUM(preco_unit * quantidade) AS subtotal FROM linhas_full GROUP BY rn),
ins_pedidos AS (
  INSERT INTO public.pedidos
    (tenant_id, numero, modo, status, origem, mesa_numero, total, desconto,
     cliente_nome, cliente_telefone, cliente_endereco, forma_pagamento,
     observacoes, criado_em, atualizado_em)
  SELECT
    (SELECT tid FROM t),
    (SELECT n FROM base) + s.rn,
    s.modo, s.status, 'demo-seed', s.mesa_numero,
    tot.subtotal + CASE WHEN s.modo='mesa' THEN ROUND(tot.subtotal*0.10, 2) ELSE 0 END,
    0,
    s.cliente_nome, s.cliente_telefone, s.cliente_endereco, s.forma_pagamento,
    s.observacoes,
    now() - make_interval(mins => s.minutes_ago),
    now() - make_interval(mins => s.minutes_ago)
  FROM seed s JOIN totais tot USING (rn)
  RETURNING id, numero
),
mapped AS (
  SELECT ip.id AS pedido_id, (ip.numero - (SELECT n FROM base)) AS rn
  FROM ins_pedidos ip
)
INSERT INTO public.itens_pedido
  (tenant_id, pedido_id, produto_id, nome, preco_unitario, quantidade, subtotal, observacao)
SELECT
  (SELECT tid FROM t), m.pedido_id, l.produto_id, l.produto_nome,
  l.preco_unit, l.quantidade, l.preco_unit * l.quantidade, NULL
FROM linhas_full l
JOIN mapped m ON m.rn = l.rn;