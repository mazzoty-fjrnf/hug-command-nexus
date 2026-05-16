
INSERT INTO public.tenants (slug, nome, plano)
VALUES ('restaurante-teste', 'Restaurante Teste', 'basico')
ON CONFLICT (slug) DO NOTHING;

UPDATE auth.users
SET email_confirmed_at = COALESCE(email_confirmed_at, now())
WHERE email = 'admin.restauranteteste@gmail.com';

DELETE FROM public.usuarios WHERE email = 'admin.restauranteteste@gmail.com';
INSERT INTO public.usuarios (id, email, nome, papel, tenant_id)
SELECT u.id, u.email, 'Admin Teste', 'admin', t.id
FROM auth.users u, public.tenants t
WHERE u.email = 'admin.restauranteteste@gmail.com' AND t.slug = 'restaurante-teste';

DELETE FROM public.itens_pedido WHERE tenant_id = (SELECT id FROM public.tenants WHERE slug='restaurante-teste');
DELETE FROM public.pedidos WHERE tenant_id = (SELECT id FROM public.tenants WHERE slug='restaurante-teste');
DELETE FROM public.produtos WHERE tenant_id = (SELECT id FROM public.tenants WHERE slug='restaurante-teste');

INSERT INTO public.produtos (tenant_id, nome, preco)
SELECT id, x.nome, x.preco FROM public.tenants, (VALUES
  ('Pizza Teste', 50.0), ('Suco Teste', 10.0), ('Sobremesa Teste', 20.0)
) AS x(nome, preco) WHERE slug='restaurante-teste';

INSERT INTO public.pedidos (tenant_id, numero, modo, status, total, mesa_numero)
SELECT id, x.numero, x.modo, x.status, x.total, x.mesa
FROM public.tenants, (VALUES
  (1001, 'balcao', 'novo', 60.0, NULL),
  (1002, 'mesa', 'preparo', 80.0, '5')
) AS x(numero, modo, status, total, mesa) WHERE slug='restaurante-teste';
