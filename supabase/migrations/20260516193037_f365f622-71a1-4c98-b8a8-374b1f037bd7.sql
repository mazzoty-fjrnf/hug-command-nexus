DROP POLICY IF EXISTS itens_insert_public ON public.itens_pedido;

CREATE POLICY itens_insert_public ON public.itens_pedido
FOR INSERT TO public
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.tenants t
    WHERE t.id = itens_pedido.tenant_id
      AND t.ativo = true
  )
  AND EXISTS (
    SELECT 1 FROM public.pedidos p
    WHERE p.id = itens_pedido.pedido_id
      AND p.tenant_id = itens_pedido.tenant_id
      AND p.status = 'novo'
  )
);