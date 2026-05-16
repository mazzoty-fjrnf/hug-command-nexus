
-- =========================================================================
-- 1) Função para descobrir o tenant do usuário logado
-- =========================================================================
CREATE OR REPLACE FUNCTION public.current_tenant_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id
  FROM public.usuarios
  WHERE email = (auth.jwt() ->> 'email')
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.current_user_papel()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT papel
  FROM public.usuarios
  WHERE email = (auth.jwt() ->> 'email')
  LIMIT 1
$$;

-- =========================================================================
-- 2) Drop policies antigas (todas têm qual=true)
-- =========================================================================
DROP POLICY IF EXISTS adicionais_write_auth ON public.adicionais;
DROP POLICY IF EXISTS categorias_write_auth ON public.categorias;
DROP POLICY IF EXISTS comandas_mesa_select_public ON public.comandas_mesa;
DROP POLICY IF EXISTS comandas_mesa_write_auth ON public.comandas_mesa;
DROP POLICY IF EXISTS configuracoes_write_auth ON public.configuracoes;
DROP POLICY IF EXISTS estacoes_write ON public.estacoes;
DROP POLICY IF EXISTS features_write ON public.features_tenant;
DROP POLICY IF EXISTS historico_select ON public.historico_status_pedido;
DROP POLICY IF EXISTS historico_write ON public.historico_status_pedido;
DROP POLICY IF EXISTS itens_all_auth ON public.itens_pedido;
DROP POLICY IF EXISTS itens_select_public ON public.itens_pedido;
DROP POLICY IF EXISTS itens_insert_public ON public.itens_pedido;
DROP POLICY IF EXISTS mov_caixa_all_auth ON public.movimentacoes_caixa;
DROP POLICY IF EXISTS notificacoes_select ON public.notificacoes_outbox;
DROP POLICY IF EXISTS notificacoes_write ON public.notificacoes_outbox;
DROP POLICY IF EXISTS pagamentos_select_public ON public.pagamentos;
DROP POLICY IF EXISTS pagamentos_write_auth ON public.pagamentos;
DROP POLICY IF EXISTS pedidos_all_auth ON public.pedidos;
DROP POLICY IF EXISTS pedidos_select_public ON public.pedidos;
DROP POLICY IF EXISTS pedidos_insert_public ON public.pedidos;
DROP POLICY IF EXISTS print_jobs_select ON public.print_jobs;
DROP POLICY IF EXISTS print_jobs_write ON public.print_jobs;
DROP POLICY IF EXISTS produtos_write_auth ON public.produtos;
DROP POLICY IF EXISTS tenants_write_auth ON public.tenants;
DROP POLICY IF EXISTS usuarios_all_auth ON public.usuarios;
DROP POLICY IF EXISTS webhooks_select ON public.webhooks;
DROP POLICY IF EXISTS webhooks_write ON public.webhooks;

-- =========================================================================
-- 3) Cardápio público — leitura pública mantida; escrita só pelo próprio tenant
-- =========================================================================
CREATE POLICY produtos_write_auth ON public.produtos FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY categorias_write_auth ON public.categorias FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY adicionais_write_auth ON public.adicionais FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY configuracoes_write_auth ON public.configuracoes FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY estacoes_write ON public.estacoes FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY features_write ON public.features_tenant FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

-- =========================================================================
-- 4) Pedidos / Itens — INSERT anônimo permitido (cardápio); SELECT público
--    para acompanhamento mantido (acompanhar/comprovante usam realtime e id);
--    UPDATE/DELETE/leitura ampla apenas dentro do tenant
-- =========================================================================
CREATE POLICY pedidos_select_public ON public.pedidos FOR SELECT TO public
  USING (true);

CREATE POLICY pedidos_insert_public ON public.pedidos FOR INSERT TO anon
  WITH CHECK (EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = tenant_id AND t.ativo));

CREATE POLICY pedidos_write_auth ON public.pedidos FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY itens_select_public ON public.itens_pedido FOR SELECT TO public
  USING (true);

CREATE POLICY itens_insert_public ON public.itens_pedido FOR INSERT TO anon
  WITH CHECK (EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = tenant_id AND t.ativo));

CREATE POLICY itens_write_auth ON public.itens_pedido FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

-- =========================================================================
-- 5) Operacional sensível — fechado por tenant
-- =========================================================================
CREATE POLICY comandas_mesa_auth ON public.comandas_mesa FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY pagamentos_auth ON public.pagamentos FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY mov_caixa_auth ON public.movimentacoes_caixa FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY historico_auth ON public.historico_status_pedido FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY print_jobs_auth ON public.print_jobs FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY notificacoes_auth ON public.notificacoes_outbox FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY webhooks_auth ON public.webhooks FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

-- =========================================================================
-- 6) Usuários — vê próprio cadastro e colegas do mesmo tenant
-- =========================================================================
CREATE POLICY usuarios_select_self_or_team ON public.usuarios FOR SELECT TO authenticated
  USING (
    email = (auth.jwt() ->> 'email')
    OR tenant_id = public.current_tenant_id()
    OR public.current_user_papel() = 'master'
  );

CREATE POLICY usuarios_write_team ON public.usuarios FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY usuarios_update_team ON public.usuarios FOR UPDATE TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY usuarios_delete_team ON public.usuarios FOR DELETE TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

-- =========================================================================
-- 7) Tenants — leitura pública (resolver slug); escrita só do próprio
-- =========================================================================
CREATE POLICY tenants_write_self ON public.tenants FOR UPDATE TO authenticated
  USING (id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY tenants_insert_master ON public.tenants FOR INSERT TO authenticated
  WITH CHECK (public.current_user_papel() = 'master');

CREATE POLICY tenants_delete_master ON public.tenants FOR DELETE TO authenticated
  USING (public.current_user_papel() = 'master');

-- =========================================================================
-- 8) RPCs públicas (já não dependem de SELECT public, mas mantidas para
--    isolar futuras restrições)
-- =========================================================================
CREATE OR REPLACE FUNCTION public.get_pedido_publico(_id uuid)
RETURNS SETOF public.pedidos
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM public.pedidos WHERE id = _id LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.get_itens_pedido_publico(_id uuid)
RETURNS SETOF public.itens_pedido
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM public.itens_pedido WHERE pedido_id = _id
$$;

GRANT EXECUTE ON FUNCTION public.get_pedido_publico(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_itens_pedido_publico(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.current_tenant_id() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_papel() TO anon, authenticated;
