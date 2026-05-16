-- comandas_mesa
CREATE TABLE public.comandas_mesa (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  mesa_numero   text NOT NULL,
  status        text NOT NULL DEFAULT 'aberta'
                  CHECK (status IN ('aberta','fechada')),
  total         numeric NOT NULL DEFAULT 0,
  aberta_em     timestamptz NOT NULL DEFAULT now(),
  fechada_em    timestamptz,
  aberta_por    uuid REFERENCES public.usuarios(id) ON DELETE SET NULL,
  fechada_por   uuid REFERENCES public.usuarios(id) ON DELETE SET NULL,
  criado_em     timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_comandas_mesa_tenant_status
  ON public.comandas_mesa (tenant_id, status);

CREATE UNIQUE INDEX uniq_comanda_aberta_por_mesa
  ON public.comandas_mesa (tenant_id, mesa_numero)
  WHERE status = 'aberta';

CREATE TRIGGER trg_comandas_mesa_atualizado
BEFORE UPDATE ON public.comandas_mesa
FOR EACH ROW EXECUTE FUNCTION public.update_atualizado_em();

ALTER TABLE public.comandas_mesa ENABLE ROW LEVEL SECURITY;

CREATE POLICY comandas_mesa_select_public
  ON public.comandas_mesa FOR SELECT TO public USING (true);

CREATE POLICY comandas_mesa_write_auth
  ON public.comandas_mesa FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

-- RPC atomico
CREATE OR REPLACE FUNCTION public.incrementar_total_comanda(_id uuid, _delta numeric)
RETURNS void
LANGUAGE sql
SET search_path = public
AS $$
  UPDATE public.comandas_mesa
  SET total = GREATEST(total + _delta, 0)
  WHERE id = _id AND status = 'aberta';
$$;

-- pedidos.comanda_id
ALTER TABLE public.pedidos
  ADD COLUMN comanda_id uuid REFERENCES public.comandas_mesa(id) ON DELETE SET NULL;

CREATE INDEX idx_pedidos_comanda_id ON public.pedidos(comanda_id);

-- pagamentos
CREATE TABLE public.pagamentos (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid REFERENCES public.tenants(id),
  comanda_id   uuid REFERENCES public.comandas_mesa(id),
  pedido_id    uuid REFERENCES public.pedidos(id),
  forma        text,
  valor        numeric,
  status       text NOT NULL DEFAULT 'pendente'
                 CHECK (status IN ('pendente','confirmado','estornado')),
  criado_em    timestamptz DEFAULT now()
);

CREATE INDEX idx_pagamentos_tenant ON public.pagamentos(tenant_id);
CREATE INDEX idx_pagamentos_comanda ON public.pagamentos(comanda_id);

ALTER TABLE public.pagamentos ENABLE ROW LEVEL SECURITY;
CREATE POLICY pagamentos_select_public ON public.pagamentos FOR SELECT TO public USING (true);
CREATE POLICY pagamentos_write_auth ON public.pagamentos FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- movimentacoes_caixa.comanda_id
ALTER TABLE public.movimentacoes_caixa
  ADD COLUMN comanda_id uuid REFERENCES public.comandas_mesa(id) ON DELETE SET NULL;

-- historico_status_pedido
CREATE TABLE public.historico_status_pedido (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id       uuid REFERENCES public.pedidos(id),
  tenant_id       uuid REFERENCES public.tenants(id),
  status_anterior text,
  status_novo     text,
  usuario_id      uuid REFERENCES public.usuarios(id),
  criado_em       timestamptz DEFAULT now()
);

CREATE INDEX idx_historico_pedido ON public.historico_status_pedido(pedido_id);

ALTER TABLE public.historico_status_pedido ENABLE ROW LEVEL SECURITY;
CREATE POLICY historico_select ON public.historico_status_pedido FOR SELECT TO public USING (true);
CREATE POLICY historico_write ON public.historico_status_pedido FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.registrar_historico_status()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.historico_status_pedido
      (pedido_id, tenant_id, status_anterior, status_novo)
    VALUES
      (NEW.id, NEW.tenant_id, OLD.status, NEW.status);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_historico_status_pedido
AFTER UPDATE ON public.pedidos
FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_status();

-- estacoes
CREATE TABLE public.estacoes (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  nome      text NOT NULL,
  icone     text NOT NULL DEFAULT 'flame',
  ordem     integer DEFAULT 0,
  ativo     boolean DEFAULT true
);

CREATE INDEX idx_estacoes_tenant ON public.estacoes(tenant_id);

ALTER TABLE public.estacoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY estacoes_select ON public.estacoes FOR SELECT TO public USING (true);
CREATE POLICY estacoes_write ON public.estacoes FOR ALL TO authenticated USING (true) WITH CHECK (true);

ALTER TABLE public.produtos
  ADD COLUMN estacao_id uuid REFERENCES public.estacoes(id) ON DELETE SET NULL;

-- print_jobs
CREATE TABLE public.print_jobs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid REFERENCES public.tenants(id),
  pedido_id   uuid REFERENCES public.pedidos(id),
  tipo        text,
  payload     jsonb,
  impresso_em timestamptz,
  status      text DEFAULT 'pendente',
  tentativas  integer DEFAULT 0,
  criado_em   timestamptz DEFAULT now()
);

CREATE INDEX idx_print_jobs_tenant_status ON public.print_jobs(tenant_id, status);

ALTER TABLE public.print_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY print_jobs_select ON public.print_jobs FOR SELECT TO public USING (true);
CREATE POLICY print_jobs_write ON public.print_jobs FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- notificacoes_outbox
CREATE TABLE public.notificacoes_outbox (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid REFERENCES public.tenants(id),
  pedido_id    uuid REFERENCES public.pedidos(id),
  canal        text,
  destinatario text,
  mensagem     text,
  payload      jsonb,
  status       text DEFAULT 'pendente',
  criado_em    timestamptz DEFAULT now()
);

CREATE INDEX idx_notificacoes_tenant_status ON public.notificacoes_outbox(tenant_id, status);

ALTER TABLE public.notificacoes_outbox ENABLE ROW LEVEL SECURITY;
CREATE POLICY notificacoes_select ON public.notificacoes_outbox FOR SELECT TO public USING (true);
CREATE POLICY notificacoes_write ON public.notificacoes_outbox FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- webhooks
CREATE TABLE public.webhooks (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES public.tenants(id),
  evento    text,
  url       text,
  ativo     boolean DEFAULT true,
  secret    text
);

CREATE INDEX idx_webhooks_tenant ON public.webhooks(tenant_id);

ALTER TABLE public.webhooks ENABLE ROW LEVEL SECURITY;
CREATE POLICY webhooks_select ON public.webhooks FOR SELECT TO authenticated USING (true);
CREATE POLICY webhooks_write ON public.webhooks FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- features_tenant
CREATE TABLE public.features_tenant (
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  feature   text,
  ativo     boolean DEFAULT true,
  PRIMARY KEY (tenant_id, feature)
);

ALTER TABLE public.features_tenant ENABLE ROW LEVEL SECURITY;
CREATE POLICY features_select ON public.features_tenant FOR SELECT TO public USING (true);
CREATE POLICY features_write ON public.features_tenant FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Seeds
INSERT INTO public.estacoes (tenant_id, nome, icone, ordem)
SELECT id, 'Chapa', 'flame', 1 FROM public.tenants WHERE slug = 'default'
ON CONFLICT DO NOTHING;

INSERT INTO public.estacoes (tenant_id, nome, icone, ordem)
SELECT id, 'Saladas', 'salad', 2 FROM public.tenants WHERE slug = 'default'
ON CONFLICT DO NOTHING;

INSERT INTO public.estacoes (tenant_id, nome, icone, ordem)
SELECT id, 'Bar', 'wine', 3 FROM public.tenants WHERE slug = 'default'
ON CONFLICT DO NOTHING;

INSERT INTO public.features_tenant (tenant_id, feature, ativo)
SELECT t.id, f.feature, true
FROM public.tenants t
CROSS JOIN (VALUES
  ('pdv'), ('kds'), ('garcom'), ('delivery'),
  ('balcao'), ('mesa'), ('relatorios_avancados'),
  ('impressao_termica'), ('nota_fiscal')
) AS f(feature)
ON CONFLICT DO NOTHING;