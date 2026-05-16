
-- Bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('produtos', 'produtos', true)
ON CONFLICT (id) DO NOTHING;

-- Policies
DROP POLICY IF EXISTS "produtos_public_read" ON storage.objects;
CREATE POLICY "produtos_public_read" ON storage.objects
  FOR SELECT TO public USING (bucket_id = 'produtos');

DROP POLICY IF EXISTS "produtos_auth_insert" ON storage.objects;
CREATE POLICY "produtos_auth_insert" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'produtos');

DROP POLICY IF EXISTS "produtos_auth_update" ON storage.objects;
CREATE POLICY "produtos_auth_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'produtos' AND owner = auth.uid())
  WITH CHECK (bucket_id = 'produtos' AND owner = auth.uid());

DROP POLICY IF EXISTS "produtos_auth_delete" ON storage.objects;
CREATE POLICY "produtos_auth_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'produtos' AND owner = auth.uid());

-- Limpa produto de teste antigo (idempotente)
DELETE FROM produtos WHERE nome = 'teste';

-- Seeds idempotentes
DO $$
DECLARE
  t_id uuid;
  cat_burger uuid;
  cat_acomp  uuid;
  cat_beb    uuid;
  cat_sobr   uuid;
BEGIN
  SELECT id INTO t_id FROM tenants WHERE slug = 'default' LIMIT 1;
  IF t_id IS NULL THEN
    RAISE NOTICE 'Tenant demo (slug=default) nao encontrado, seed ignorado.';
    RETURN;
  END IF;

  INSERT INTO categorias (tenant_id, nome, ordem, ativo)
  SELECT t_id, v.nome, v.ordem, true
  FROM (VALUES
    ('Hambúrgueres', 1),
    ('Acompanhamentos', 2),
    ('Bebidas', 3),
    ('Sobremesas', 4)
  ) AS v(nome, ordem)
  WHERE NOT EXISTS (
    SELECT 1 FROM categorias c WHERE c.tenant_id = t_id AND c.nome = v.nome
  );

  SELECT id INTO cat_burger FROM categorias WHERE tenant_id = t_id AND nome = 'Hambúrgueres';
  SELECT id INTO cat_acomp  FROM categorias WHERE tenant_id = t_id AND nome = 'Acompanhamentos';
  SELECT id INTO cat_beb    FROM categorias WHERE tenant_id = t_id AND nome = 'Bebidas';
  SELECT id INTO cat_sobr   FROM categorias WHERE tenant_id = t_id AND nome = 'Sobremesas';

  INSERT INTO produtos (tenant_id, categoria_id, nome, descricao, preco, imagem_url, destaque, ativo)
  SELECT t_id, v.cat, v.nome, v.descricao, v.preco, v.imagem_url, v.destaque, true
  FROM (VALUES
    (cat_burger, 'Cheeseburger Clássico', 'Blend 160g, queijo cheddar, alface, tomate e molho da casa.', 28.90::numeric, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&q=80', true),
    (cat_burger, 'Bacon Duplo',           'Dois blends 120g, bacon crocante, queijo prato e cebola caramelizada.', 36.50::numeric, 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=800&q=80', false),
    (cat_burger, 'Veggie Grelhado',       'Hambúrguer de grão-de-bico, rúcula, tomate seco e maionese de ervas.', 30.00::numeric, 'https://images.unsplash.com/photo-1520072959219-c595dc870360?w=800&q=80', false),
    (cat_acomp,  'Batata Rústica',        'Porção 300g com alecrim e flor de sal.', 18.00::numeric, 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=800&q=80', false),
    (cat_acomp,  'Onion Rings',           'Anéis de cebola empanados, molho barbecue à parte.', 22.00::numeric, 'https://images.unsplash.com/photo-1639024471283-03518883512d?w=800&q=80', false),
    (cat_acomp,  'Nuggets de Frango',     '10 unidades crocantes com molho mostarda e mel.', 24.00::numeric, 'https://images.unsplash.com/photo-1562967914-608f82629710?w=800&q=80', false),
    (cat_beb,    'Coca-Cola Lata',        '350ml gelada.', 7.00::numeric, 'https://images.unsplash.com/photo-1554866585-cd94860890b7?w=800&q=80', false),
    (cat_beb,    'Suco de Laranja',       '500ml natural feito na hora.', 12.00::numeric, 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?w=800&q=80', false),
    (cat_beb,    'Cerveja Artesanal',     'IPA local 500ml.', 18.00::numeric, 'https://images.unsplash.com/photo-1608270586620-248524c67de9?w=800&q=80', false),
    (cat_sobr,   'Brownie com Sorvete',   'Brownie quente com bola de baunilha e calda de chocolate.', 19.00::numeric, 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=800&q=80', true),
    (cat_sobr,   'Cheesecake de Frutas Vermelhas', 'Fatia individual com calda artesanal.', 17.50::numeric, 'https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=800&q=80', false),
    (cat_sobr,   'Pudim de Leite',        'Receita da casa, calda de caramelo.', 14.00::numeric, 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=800&q=80', false)
  ) AS v(cat, nome, descricao, preco, imagem_url, destaque)
  WHERE NOT EXISTS (
    SELECT 1 FROM produtos p WHERE p.tenant_id = t_id AND p.nome = v.nome
  );
END $$;
