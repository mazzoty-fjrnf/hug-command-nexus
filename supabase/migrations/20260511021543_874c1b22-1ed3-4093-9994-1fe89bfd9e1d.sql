
-- pedidos
DROP POLICY IF EXISTS pedidos_select_public ON public.pedidos;
CREATE POLICY pedidos_select_auth ON public.pedidos
  FOR SELECT TO authenticated
  USING (tenant_id = current_tenant_id() OR current_user_papel() = 'master');

-- itens_pedido
DROP POLICY IF EXISTS itens_select_public ON public.itens_pedido;
CREATE POLICY itens_select_auth ON public.itens_pedido
  FOR SELECT TO authenticated
  USING (tenant_id = current_tenant_id() OR current_user_papel() = 'master');

-- avaliacoes
DROP POLICY IF EXISTS avaliacoes_select_public ON public.avaliacoes;
CREATE POLICY avaliacoes_select_auth ON public.avaliacoes
  FOR SELECT TO authenticated
  USING (tenant_id = current_tenant_id() OR current_user_papel() = 'master');
