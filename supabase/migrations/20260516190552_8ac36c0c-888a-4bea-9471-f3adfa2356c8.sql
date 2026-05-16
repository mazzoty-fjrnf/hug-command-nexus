-- Seed de teste para validar RLS de notificacoes_outbox.
-- Idempotente: pode rodar várias vezes sem duplicar.

INSERT INTO public.usuarios (email, papel, tenant_id, nome)
SELECT 'garcom-teste@comandanamao.local',
       'garcom',
       '628a3b98-d2f0-4da7-9bd2-dbac3e863a2e'::uuid,
       'Garçom Teste RLS'
WHERE NOT EXISTS (
  SELECT 1 FROM public.usuarios
  WHERE email = 'garcom-teste@comandanamao.local'
);

INSERT INTO public.notificacoes_outbox
  (tenant_id, canal, destinatario, mensagem, status)
SELECT '628a3b98-d2f0-4da7-9bd2-dbac3e863a2e'::uuid,
       'whatsapp',
       '+5511999990000',
       'PII de teste — nao deveria ser lida por garcom',
       'pendente'
WHERE NOT EXISTS (
  SELECT 1 FROM public.notificacoes_outbox
  WHERE destinatario = '+5511999990000'
    AND tenant_id = '628a3b98-d2f0-4da7-9bd2-dbac3e863a2e'::uuid
);