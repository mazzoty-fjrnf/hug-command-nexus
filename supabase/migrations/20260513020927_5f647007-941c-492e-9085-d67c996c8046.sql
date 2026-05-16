
-- Tabela de notas fiscais (NFC-e / NF-e via NFe.io)
CREATE TABLE public.notas_fiscais (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  comanda_id uuid REFERENCES public.comandas_mesa(id) ON DELETE SET NULL,
  pedido_id uuid REFERENCES public.pedidos(id) ON DELETE SET NULL,

  -- dados da NFe.io
  nfeio_id text,
  status text NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente','processando','emitida','cancelada','erro')),
  tipo text NOT NULL DEFAULT 'nfce'
    CHECK (tipo IN ('nfce','nfe')),

  -- destinatário (opcional para NFC-e)
  cpf_cnpj text,
  nome_destinatario text,
  email_destinatario text,

  -- valores
  valor_total numeric(10,2) NOT NULL,
  valor_desconto numeric(10,2) DEFAULT 0,
  valor_impostos numeric(10,2),

  -- retorno NFe.io
  numero_nota text,
  serie text,
  chave_acesso text,
  xml_url text,
  pdf_url text,
  mensagem_erro text,

  -- controle
  tentativas int NOT NULL DEFAULT 0,
  emitida_em timestamptz,
  cancelada_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_notas_fiscais_tenant ON public.notas_fiscais(tenant_id);
CREATE INDEX idx_notas_fiscais_comanda ON public.notas_fiscais(comanda_id);
CREATE INDEX idx_notas_fiscais_pedido ON public.notas_fiscais(pedido_id);
CREATE INDEX idx_notas_fiscais_nfeio ON public.notas_fiscais(nfeio_id);
CREATE INDEX idx_notas_fiscais_status ON public.notas_fiscais(status);

-- Trigger updated_at usa função existente update_atualizado_em()
CREATE TRIGGER trg_notas_fiscais_atualizado_em
BEFORE UPDATE ON public.notas_fiscais
FOR EACH ROW EXECUTE FUNCTION public.update_atualizado_em();

-- RLS
ALTER TABLE public.notas_fiscais ENABLE ROW LEVEL SECURITY;

-- Master enxerga tudo; demais usuários só do próprio tenant
CREATE POLICY "notas_fiscais_select"
ON public.notas_fiscais FOR SELECT
TO authenticated
USING (
  public.current_user_papel() = 'master'
  OR tenant_id = public.current_tenant_id()
);

CREATE POLICY "notas_fiscais_insert"
ON public.notas_fiscais FOR INSERT
TO authenticated
WITH CHECK (
  public.current_user_papel() = 'master'
  OR tenant_id = public.current_tenant_id()
);

CREATE POLICY "notas_fiscais_update"
ON public.notas_fiscais FOR UPDATE
TO authenticated
USING (
  public.current_user_papel() = 'master'
  OR tenant_id = public.current_tenant_id()
)
WITH CHECK (
  public.current_user_papel() = 'master'
  OR tenant_id = public.current_tenant_id()
);

CREATE POLICY "notas_fiscais_delete"
ON public.notas_fiscais FOR DELETE
TO authenticated
USING (
  public.current_user_papel() = 'master'
  OR tenant_id = public.current_tenant_id()
);
