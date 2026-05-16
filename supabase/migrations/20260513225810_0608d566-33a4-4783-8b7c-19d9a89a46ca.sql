-- 1) Renomear chave_pix -> pix_recebedor
ALTER TABLE public.configuracoes RENAME COLUMN chave_pix TO pix_recebedor;

-- 2) Função para rotação manual de token de mesa
CREATE OR REPLACE FUNCTION public.rotacionar_token_mesa(_mesa_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _tenant uuid;
  _papel text;
  _user_tenant uuid;
  _novo text;
BEGIN
  SELECT tenant_id INTO _tenant FROM public.mesas WHERE id = _mesa_id;
  IF _tenant IS NULL THEN
    RAISE EXCEPTION 'Mesa não encontrada';
  END IF;

  _papel := public.current_user_papel();
  _user_tenant := public.current_tenant_id();

  IF _papel IS NULL THEN
    RAISE EXCEPTION 'Não autorizado';
  END IF;

  IF _papel <> 'master' AND (_papel <> 'admin' OR _user_tenant IS DISTINCT FROM _tenant) THEN
    RAISE EXCEPTION 'Não autorizado';
  END IF;

  _novo := encode(extensions.gen_random_bytes(16), 'base64');

  UPDATE public.mesas
     SET qrcode_token = _novo,
         atualizado_em = now()
   WHERE id = _mesa_id;

  RETURN _novo;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.rotacionar_token_mesa(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rotacionar_token_mesa(uuid) TO authenticated;