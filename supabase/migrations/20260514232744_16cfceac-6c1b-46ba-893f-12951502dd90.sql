-- 1. Renomear tenant default -> demo (sem criar novo)
UPDATE public.tenants
SET slug = 'demo', nome = 'Comanda Demo'
WHERE slug = 'default';

-- 2. Distribuir produtos entre as estações para o KDS
WITH t AS (SELECT id FROM public.tenants WHERE slug = 'demo'),
est AS (
  SELECT
    (SELECT id FROM public.estacoes WHERE tenant_id = (SELECT id FROM t) AND nome = 'Chapa')   AS chapa,
    (SELECT id FROM public.estacoes WHERE tenant_id = (SELECT id FROM t) AND nome = 'Bar')     AS bar,
    (SELECT id FROM public.estacoes WHERE tenant_id = (SELECT id FROM t) AND nome = 'Saladas') AS saladas
),
cat AS (
  SELECT
    (SELECT id FROM public.categorias WHERE tenant_id = (SELECT id FROM t) AND nome = 'Hambúrgueres')    AS burger,
    (SELECT id FROM public.categorias WHERE tenant_id = (SELECT id FROM t) AND nome = 'Acompanhamentos') AS acomp,
    (SELECT id FROM public.categorias WHERE tenant_id = (SELECT id FROM t) AND nome = 'Bebidas')         AS beb,
    (SELECT id FROM public.categorias WHERE tenant_id = (SELECT id FROM t) AND nome = 'Sobremesas')      AS sob
)
UPDATE public.produtos p
SET estacao_id = CASE
  WHEN p.categoria_id = (SELECT burger FROM cat) THEN (SELECT chapa   FROM est)
  WHEN p.categoria_id = (SELECT acomp  FROM cat) THEN (SELECT chapa   FROM est)
  WHEN p.categoria_id = (SELECT beb    FROM cat) THEN (SELECT bar     FROM est)
  WHEN p.categoria_id = (SELECT sob    FROM cat) THEN (SELECT saladas FROM est)
  ELSE p.estacao_id
END
WHERE p.tenant_id = (SELECT id FROM t);

-- 3. Espalhar status dos pedidos existentes para popular KDS / Garçom / Caixa
WITH t AS (SELECT id FROM public.tenants WHERE slug = 'demo'),
ranked AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY criado_em DESC) AS rn
  FROM public.pedidos
  WHERE tenant_id = (SELECT id FROM t)
)
UPDATE public.pedidos p
SET status = CASE
    WHEN r.rn % 5 = 0 THEN 'novo'
    WHEN r.rn % 5 = 1 THEN 'preparo'
    WHEN r.rn % 5 = 2 THEN 'pronto'
    WHEN r.rn % 5 = 3 THEN 'conta'
    ELSE 'finalizado'
  END
FROM ranked r
WHERE p.id = r.id;