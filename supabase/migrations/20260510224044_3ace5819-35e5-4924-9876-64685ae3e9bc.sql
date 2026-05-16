-- Cria usuário admin de exemplo: admin@comanda.app / comanda2026
DO $$
DECLARE
  v_user_id uuid;
  v_tenant_id uuid;
  v_existing uuid;
BEGIN
  SELECT id INTO v_existing FROM auth.users WHERE email = 'admin@comanda.app';

  IF v_existing IS NULL THEN
    v_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, created_at, updated_at,
      raw_app_meta_data, raw_user_meta_data, is_super_admin,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) VALUES (
      '00000000-0000-0000-0000-000000000000', v_user_id, 'authenticated', 'authenticated',
      'admin@comanda.app', crypt('comanda2026', gen_salt('bf')),
      now(), now(), now(),
      '{"provider":"email","providers":["email"]}', '{}', false,
      '', '', '', ''
    );
    INSERT INTO auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    VALUES (gen_random_uuid(), v_user_id, jsonb_build_object('sub', v_user_id::text, 'email', 'admin@comanda.app'), 'email', v_user_id::text, now(), now(), now());
  ELSE
    v_user_id := v_existing;
  END IF;

  SELECT id INTO v_tenant_id FROM public.tenants WHERE slug = 'default' LIMIT 1;

  INSERT INTO public.usuarios (id, email, nome, papel, tenant_id)
  VALUES (v_user_id, 'admin@comanda.app', 'Admin Demo', 'admin', v_tenant_id)
  ON CONFLICT (id) DO UPDATE
    SET papel = EXCLUDED.papel, tenant_id = EXCLUDED.tenant_id, nome = EXCLUDED.nome;
END $$;