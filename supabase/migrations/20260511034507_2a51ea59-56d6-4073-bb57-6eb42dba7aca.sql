-- ============ plataforma_config (singleton) ============
CREATE TABLE IF NOT EXISTS public.plataforma_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL DEFAULT 'Comanda',
  email_suporte text,
  logo_url text,
  mensagem_rodape text,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plataforma_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "plataforma_config_select_public"
  ON public.plataforma_config FOR SELECT TO public USING (true);

CREATE POLICY "plataforma_config_write_master"
  ON public.plataforma_config FOR ALL TO authenticated
  USING (public.current_user_papel() = 'master')
  WITH CHECK (public.current_user_papel() = 'master');

INSERT INTO public.plataforma_config (nome) VALUES ('Comanda')
ON CONFLICT DO NOTHING;

-- ============ planos ============
CREATE TABLE IF NOT EXISTS public.planos (
  slug text PRIMARY KEY,
  nome text NOT NULL,
  descricao text,
  preco_mensal numeric NOT NULL DEFAULT 0,
  preco_anual numeric,
  features_incluidas jsonb NOT NULL DEFAULT '[]'::jsonb,
  destaque boolean NOT NULL DEFAULT false,
  ativo boolean NOT NULL DEFAULT true,
  ordem integer NOT NULL DEFAULT 0
);

ALTER TABLE public.planos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "planos_select_public"
  ON public.planos FOR SELECT TO public USING (true);

CREATE POLICY "planos_write_master"
  ON public.planos FOR ALL TO authenticated
  USING (public.current_user_papel() = 'master')
  WITH CHECK (public.current_user_papel() = 'master');

INSERT INTO public.planos (slug, nome, descricao, preco_mensal, features_incluidas, destaque, ordem) VALUES
  ('balcao', 'Balcão',
   'Para operações de balcão e cardápio digital',
   89,
   '["pdv","balcao","impressao_termica"]'::jsonb,
   false, 1),
  ('completo', 'Completo',
   'Salão, delivery, KDS e relatórios avançados em um só plano',
   269,
   '["pdv","balcao","mesa","garcom","kds","delivery","impressao_termica","relatorios_avancados","nota_fiscal"]'::jsonb,
   true, 2),
  ('empresarial', 'Empresarial',
   'Tudo do Completo + multi-loja, API e suporte dedicado (sob consulta)',
   0,
   '["pdv","balcao","mesa","garcom","kds","delivery","impressao_termica","relatorios_avancados","nota_fiscal"]'::jsonb,
   false, 3)
ON CONFLICT (slug) DO NOTHING;

-- ============ addons ============
CREATE TABLE IF NOT EXISTS public.addons (
  slug text PRIMARY KEY,
  nome text NOT NULL,
  descricao text,
  preco numeric NOT NULL DEFAULT 0,
  unidade text NOT NULL DEFAULT 'mês',
  ativo boolean NOT NULL DEFAULT true,
  ordem integer NOT NULL DEFAULT 0
);

ALTER TABLE public.addons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "addons_select_public"
  ON public.addons FOR SELECT TO public USING (true);

CREATE POLICY "addons_write_master"
  ON public.addons FOR ALL TO authenticated
  USING (public.current_user_papel() = 'master')
  WITH CHECK (public.current_user_papel() = 'master');

INSERT INTO public.addons (slug, nome, descricao, preco, unidade, ordem) VALUES
  ('nfce_100', 'Pacote 100 NFC-e', 'Bloco adicional de 100 emissões de NFC-e por mês', 49, '100 notas/mês', 1),
  ('impressora_extra', 'Impressora térmica adicional', 'Liberar mais uma impressora térmica conectada', 29, 'mês', 2),
  ('usuario_extra', 'Usuário operador extra', 'Adiciona um operador além dos incluídos no plano', 19, 'mês', 3),
  ('whatsapp', 'Integração WhatsApp', 'Notificações automáticas de pedido pelo WhatsApp', 59, 'mês', 4),
  ('dominio_proprio', 'Domínio próprio', 'Cardápio público no seu próprio domínio', 39, 'mês', 5)
ON CONFLICT (slug) DO NOTHING;

-- ============ tenant_addons ============
CREATE TABLE IF NOT EXISTS public.tenant_addons (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  addon_slug text NOT NULL REFERENCES public.addons(slug) ON DELETE CASCADE,
  ativo boolean NOT NULL DEFAULT true,
  ativado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, addon_slug)
);

ALTER TABLE public.tenant_addons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_addons_select_master_or_self"
  ON public.tenant_addons FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY "tenant_addons_write_master"
  ON public.tenant_addons FOR ALL TO authenticated
  USING (public.current_user_papel() = 'master')
  WITH CHECK (public.current_user_papel() = 'master');

-- ============ auditoria_central ============
CREATE TABLE IF NOT EXISTS public.auditoria_central (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ator_email text NOT NULL,
  acao text NOT NULL,
  alvo_tipo text,
  alvo_id uuid,
  detalhes jsonb,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS auditoria_central_criado_em_idx
  ON public.auditoria_central (criado_em DESC);

ALTER TABLE public.auditoria_central ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auditoria_select_master"
  ON public.auditoria_central FOR SELECT TO authenticated
  USING (public.current_user_papel() = 'master');

CREATE POLICY "auditoria_insert_master"
  ON public.auditoria_central FOR INSERT TO authenticated
  WITH CHECK (public.current_user_papel() = 'master');