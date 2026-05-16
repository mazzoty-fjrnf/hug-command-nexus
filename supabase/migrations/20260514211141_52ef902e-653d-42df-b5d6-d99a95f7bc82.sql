-- 1) WhatsApp em tenants
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS whatsapp text;

-- 2) Tabela chamadas_garcom
CREATE TABLE IF NOT EXISTS public.chamadas_garcom (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  mesa_numero text NOT NULL,
  mesa_id uuid REFERENCES public.mesas(id) ON DELETE SET NULL,
  atendida boolean NOT NULL DEFAULT false,
  atendida_em timestamptz NULL,
  atendida_por uuid NULL REFERENCES public.usuarios(id) ON DELETE SET NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chamadas_garcom_pendentes
  ON public.chamadas_garcom (tenant_id, atendida, criado_em DESC);

ALTER TABLE public.chamadas_garcom ENABLE ROW LEVEL SECURITY;

-- Sem INSERT direto: cliente usa a RPC chamar_garcom (com anti-spam).
-- Equipe/master pode ler e atualizar (marcar como atendida).
CREATE POLICY "chamadas_garcom_select_auth"
  ON public.chamadas_garcom
  FOR SELECT
  TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

CREATE POLICY "chamadas_garcom_update_auth"
  ON public.chamadas_garcom
  FOR UPDATE
  TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master')
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.current_user_papel() = 'master');

-- Realtime
ALTER TABLE public.chamadas_garcom REPLICA IDENTITY FULL;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chamadas_garcom'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.chamadas_garcom';
  END IF;
END $$;

-- 3) RPC pública: chamar_garcom (anti-spam 2 min)
CREATE OR REPLACE FUNCTION public.chamar_garcom(
  _tenant_id uuid,
  _mesa_numero text,
  _mesa_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _id uuid;
BEGIN
  IF _tenant_id IS NULL OR _mesa_numero IS NULL OR length(trim(_mesa_numero)) = 0 THEN
    RAISE EXCEPTION 'Parâmetros inválidos';
  END IF;
  IF length(_mesa_numero) > 20 THEN
    RAISE EXCEPTION 'Número de mesa inválido';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.tenants WHERE id = _tenant_id AND ativo) THEN
    RAISE EXCEPTION 'Restaurante indisponível';
  END IF;

  -- Anti-spam: 2 minutos para a mesma mesa
  IF EXISTS (
    SELECT 1 FROM public.chamadas_garcom
    WHERE tenant_id = _tenant_id
      AND mesa_numero = _mesa_numero
      AND atendida = false
      AND criado_em > now() - interval '2 minutes'
  ) THEN
    RAISE EXCEPTION 'cooldown';
  END IF;

  INSERT INTO public.chamadas_garcom (tenant_id, mesa_numero, mesa_id)
  VALUES (_tenant_id, _mesa_numero, _mesa_id)
  RETURNING id INTO _id;

  RETURN _id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.chamar_garcom(uuid, text, uuid) TO anon, authenticated;