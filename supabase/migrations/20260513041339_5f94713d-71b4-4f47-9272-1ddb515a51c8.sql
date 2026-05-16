
-- 1. Enum de canais
DO $$ BEGIN
  CREATE TYPE public.canal_pedido AS ENUM ('delivery','retirada','mesa','balcao');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Enum de status de mesa
DO $$ BEGIN
  CREATE TYPE public.mesa_status AS ENUM ('livre','ocupada','reservada','bloqueada');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. Tabela mesas
CREATE TABLE IF NOT EXISTS public.mesas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  numero int NOT NULL,
  nome text NOT NULL,
  slug text NOT NULL,
  qrcode_token text NOT NULL DEFAULT encode(gen_random_bytes(16), 'base64'),
  status public.mesa_status NOT NULL DEFAULT 'livre',
  capacidade int NOT NULL DEFAULT 4,
  ativa boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS mesas_qrcode_token_key ON public.mesas(qrcode_token);
CREATE UNIQUE INDEX IF NOT EXISTS mesas_tenant_slug_key ON public.mesas(tenant_id, slug);
CREATE INDEX IF NOT EXISTS mesas_tenant_numero_idx ON public.mesas(tenant_id, numero);

ALTER TABLE public.mesas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS mesas_select_auth ON public.mesas;
CREATE POLICY mesas_select_auth ON public.mesas FOR SELECT TO authenticated
  USING ((tenant_id = current_tenant_id()) OR (current_user_papel() = 'master'));

DROP POLICY IF EXISTS mesas_write_auth ON public.mesas;
CREATE POLICY mesas_write_auth ON public.mesas FOR ALL TO authenticated
  USING ((tenant_id = current_tenant_id()) OR (current_user_papel() = 'master'))
  WITH CHECK ((tenant_id = current_tenant_id()) OR (current_user_papel() = 'master'));

CREATE TRIGGER mesas_set_atualizado
  BEFORE UPDATE ON public.mesas
  FOR EACH ROW EXECUTE FUNCTION public.update_atualizado_em();

-- 4. Extensão de pedidos (aditiva)
ALTER TABLE public.pedidos
  ADD COLUMN IF NOT EXISTS canal public.canal_pedido,
  ADD COLUMN IF NOT EXISTS mesa_id uuid REFERENCES public.mesas(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS origem_detalhe text;

CREATE INDEX IF NOT EXISTS pedidos_mesa_id_idx ON public.pedidos(mesa_id);
CREATE INDEX IF NOT EXISTS pedidos_canal_idx ON public.pedidos(tenant_id, canal);

-- 5. Trigger de retrocompat: sincroniza modo <-> canal
CREATE OR REPLACE FUNCTION public.sync_pedido_canal_modo()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.canal IS NULL AND NEW.modo IS NOT NULL THEN
    BEGIN
      NEW.canal := NEW.modo::public.canal_pedido;
    EXCEPTION WHEN others THEN
      NEW.canal := NULL;
    END;
  END IF;
  IF (NEW.modo IS NULL OR NEW.modo = '') AND NEW.canal IS NOT NULL THEN
    NEW.modo := NEW.canal::text;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS pedidos_sync_canal_modo ON public.pedidos;
CREATE TRIGGER pedidos_sync_canal_modo
  BEFORE INSERT OR UPDATE ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.sync_pedido_canal_modo();

-- Backfill canal a partir de modo nos registros existentes
UPDATE public.pedidos
SET canal = modo::public.canal_pedido
WHERE canal IS NULL
  AND modo IN ('delivery','retirada','mesa','balcao');

-- 6. RPC pública para resolver mesa por token
CREATE OR REPLACE FUNCTION public.get_mesa_by_token(_token text)
RETURNS TABLE (
  tenant_slug text,
  tenant_id uuid,
  mesa_id uuid,
  mesa_numero int,
  mesa_nome text
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT t.slug, t.id, m.id, m.numero, m.nome
  FROM public.mesas m
  JOIN public.tenants t ON t.id = m.tenant_id
  WHERE m.qrcode_token = _token
    AND m.ativa
    AND t.ativo
  LIMIT 1;
$$;

-- 7. Seed: copia mesas_config existentes para mesas (uma vez)
INSERT INTO public.mesas (tenant_id, numero, nome, slug, capacidade, ativa)
SELECT
  mc.tenant_id,
  mc.numero,
  COALESCE(mc.area || ' ' || mc.numero, 'Mesa ' || mc.numero) AS nome,
  'mesa-' || mc.numero AS slug,
  4,
  mc.ativo
FROM public.mesas_config mc
WHERE NOT EXISTS (
  SELECT 1 FROM public.mesas m
  WHERE m.tenant_id = mc.tenant_id AND m.numero = mc.numero
);
