
-- TENANTS
CREATE TABLE public.tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  nome text NOT NULL,
  logo_url text,
  plano text NOT NULL DEFAULT 'basico',
  ativo boolean NOT NULL DEFAULT true,
  cor_principal text NOT NULL DEFAULT '#FF5A1F',
  telefone text,
  endereco text,
  criado_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;

-- USUARIOS
CREATE TABLE public.usuarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  email text NOT NULL,
  papel text NOT NULL,
  nome text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, email)
);
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_usuarios_tenant ON public.usuarios(tenant_id);

-- CATEGORIAS
CREATE TABLE public.categorias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  nome text NOT NULL,
  ordem integer NOT NULL DEFAULT 0,
  ativo boolean NOT NULL DEFAULT true
);
ALTER TABLE public.categorias ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_categorias_tenant ON public.categorias(tenant_id);

-- PRODUTOS
CREATE TABLE public.produtos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  categoria_id uuid REFERENCES public.categorias(id) ON DELETE SET NULL,
  nome text NOT NULL,
  descricao text,
  preco numeric(10,2) NOT NULL DEFAULT 0,
  imagem_url text,
  ativo boolean NOT NULL DEFAULT true,
  destaque boolean NOT NULL DEFAULT false,
  vendidos_hoje integer NOT NULL DEFAULT 0,
  criado_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.produtos ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_produtos_tenant ON public.produtos(tenant_id);
CREATE INDEX idx_produtos_tenant_ativo ON public.produtos(tenant_id, ativo);

-- ADICIONAIS
CREATE TABLE public.adicionais (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  produto_id uuid NOT NULL REFERENCES public.produtos(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  nome text NOT NULL,
  preco numeric(10,2) NOT NULL DEFAULT 0,
  obrigatorio boolean NOT NULL DEFAULT false
);
ALTER TABLE public.adicionais ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_adicionais_tenant ON public.adicionais(tenant_id);
CREATE INDEX idx_adicionais_produto ON public.adicionais(produto_id);

-- PEDIDOS
CREATE TABLE public.pedidos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  numero integer NOT NULL,
  modo text NOT NULL,
  status text NOT NULL DEFAULT 'novo',
  cliente_nome text,
  cliente_telefone text,
  cliente_endereco text,
  mesa_numero text,
  origem text,
  total numeric(10,2) NOT NULL DEFAULT 0,
  desconto numeric(10,2) NOT NULL DEFAULT 0,
  forma_pagamento text,
  observacoes text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pedidos ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_pedidos_tenant ON public.pedidos(tenant_id);
CREATE INDEX idx_pedidos_tenant_status ON public.pedidos(tenant_id, status);

-- ITENS_PEDIDO
CREATE TABLE public.itens_pedido (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid NOT NULL REFERENCES public.pedidos(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  produto_id uuid REFERENCES public.produtos(id) ON DELETE SET NULL,
  nome text NOT NULL,
  preco_unitario numeric(10,2) NOT NULL,
  quantidade integer NOT NULL DEFAULT 1,
  observacao text,
  subtotal numeric(10,2) NOT NULL
);
ALTER TABLE public.itens_pedido ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_itens_tenant ON public.itens_pedido(tenant_id);
CREATE INDEX idx_itens_pedido ON public.itens_pedido(pedido_id);

-- CONFIGURACOES
CREATE TABLE public.configuracoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  tempo_estimado_minutos integer NOT NULL DEFAULT 25,
  tempo_rush_adicional integer NOT NULL DEFAULT 15,
  modo_rush_ativo boolean NOT NULL DEFAULT false,
  delivery_ativo boolean NOT NULL DEFAULT true,
  balcao_ativo boolean NOT NULL DEFAULT true,
  mesa_ativo boolean NOT NULL DEFAULT true,
  taxa_entrega numeric(10,2) NOT NULL DEFAULT 0,
  chave_pix text,
  horario_abertura time,
  horario_fechamento time,
  produto_destaque_id uuid REFERENCES public.produtos(id) ON DELETE SET NULL
);
ALTER TABLE public.configuracoes ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_configuracoes_tenant ON public.configuracoes(tenant_id);

-- AVALIACOES
CREATE TABLE public.avaliacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid NOT NULL REFERENCES public.pedidos(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  estrelas integer NOT NULL,
  comentario text,
  criado_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.avaliacoes ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_avaliacoes_tenant ON public.avaliacoes(tenant_id);

-- MOVIMENTACOES_CAIXA
CREATE TABLE public.movimentacoes_caixa (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  tipo text NOT NULL,
  valor numeric(10,2) NOT NULL,
  motivo text,
  usuario_id uuid REFERENCES public.usuarios(id) ON DELETE SET NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.movimentacoes_caixa ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_mov_caixa_tenant ON public.movimentacoes_caixa(tenant_id);

-- POLITICAS RLS PROVISORIAS
-- Leitura publica do tenant pelo slug (necessario para cardapio publico)
CREATE POLICY "tenants_select_public" ON public.tenants FOR SELECT USING (true);

-- Demais tabelas: leitura publica para cardapio/avaliacao; escrita apenas autenticados
CREATE POLICY "categorias_select_public" ON public.categorias FOR SELECT USING (true);
CREATE POLICY "produtos_select_public" ON public.produtos FOR SELECT USING (true);
CREATE POLICY "adicionais_select_public" ON public.adicionais FOR SELECT USING (true);
CREATE POLICY "configuracoes_select_public" ON public.configuracoes FOR SELECT USING (true);

CREATE POLICY "pedidos_all_auth" ON public.pedidos FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "pedidos_insert_public" ON public.pedidos FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "pedidos_select_public" ON public.pedidos FOR SELECT USING (true);

CREATE POLICY "itens_all_auth" ON public.itens_pedido FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "itens_insert_public" ON public.itens_pedido FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "itens_select_public" ON public.itens_pedido FOR SELECT USING (true);

CREATE POLICY "avaliacoes_insert_public" ON public.avaliacoes FOR INSERT WITH CHECK (true);
CREATE POLICY "avaliacoes_select_public" ON public.avaliacoes FOR SELECT USING (true);

CREATE POLICY "tenants_write_auth" ON public.tenants FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "categorias_write_auth" ON public.categorias FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "produtos_write_auth" ON public.produtos FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "adicionais_write_auth" ON public.adicionais FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "configuracoes_write_auth" ON public.configuracoes FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "usuarios_all_auth" ON public.usuarios FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "mov_caixa_all_auth" ON public.movimentacoes_caixa FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- TRIGGER para atualizado_em em pedidos
CREATE OR REPLACE FUNCTION public.update_atualizado_em()
RETURNS TRIGGER AS $$
BEGIN
  NEW.atualizado_em = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_pedidos_atualizado
BEFORE UPDATE ON public.pedidos
FOR EACH ROW EXECUTE FUNCTION public.update_atualizado_em();

-- SEED
INSERT INTO public.tenants (slug, nome, plano)
VALUES ('default', 'Restaurante Demo', 'restaurante');

INSERT INTO public.usuarios (tenant_id, email, papel, nome)
VALUES (NULL, 'master@comanda.app', 'master', 'Master');

INSERT INTO public.usuarios (tenant_id, email, papel, nome)
SELECT id, 'admin@default.app', 'admin', 'Admin Demo' FROM public.tenants WHERE slug = 'default';

INSERT INTO public.configuracoes (tenant_id)
SELECT id FROM public.tenants WHERE slug = 'default';
