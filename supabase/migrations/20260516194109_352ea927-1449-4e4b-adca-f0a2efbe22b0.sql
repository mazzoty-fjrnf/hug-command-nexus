-- 1) Remover SELECT público direto na tabela configuracoes
DROP POLICY IF EXISTS configuracoes_select_public ON public.configuracoes;

-- 2) Recriar get_configuracoes_publicas SEM pix_recebedor
DROP FUNCTION IF EXISTS public.get_configuracoes_publicas(uuid);

CREATE OR REPLACE FUNCTION public.get_configuracoes_publicas(_tenant uuid)
RETURNS TABLE(
  tempo_estimado_minutos integer,
  tempo_rush_adicional integer,
  modo_rush_ativo boolean,
  delivery_ativo boolean,
  balcao_ativo boolean,
  mesa_ativo boolean,
  taxa_entrega numeric,
  horario_abertura time without time zone,
  horario_fechamento time without time zone
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
SET row_security TO 'on'
AS $function$
  SELECT c.tempo_estimado_minutos, c.tempo_rush_adicional, c.modo_rush_ativo,
         c.delivery_ativo, c.balcao_ativo, c.mesa_ativo, c.taxa_entrega,
         c.horario_abertura, c.horario_fechamento
  FROM public.configuracoes c
  JOIN public.tenants t ON t.id = c.tenant_id
  WHERE c.tenant_id = _tenant
    AND t.ativo
    AND t.cardapio_publico = true
  LIMIT 1;
$function$;

-- 3) Nova RPC pública dedicada que retorna SOMENTE a chave PIX
CREATE OR REPLACE FUNCTION public.get_pix_recebedor_publico(_tenant uuid)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT c.pix_recebedor
  FROM public.configuracoes c
  JOIN public.tenants t ON t.id = c.tenant_id
  WHERE c.tenant_id = _tenant
    AND t.ativo
    AND t.cardapio_publico = true
  LIMIT 1;
$function$;