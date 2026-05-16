create table public.webhook_logs (
  id uuid primary key default gen_random_uuid(),
  origem text not null,
  evento text not null,
  payload jsonb,
  status text not null,
  mensagem_erro text,
  created_at timestamptz not null default now()
);

create index on public.webhook_logs(origem, created_at desc);
create index on public.webhook_logs(evento);

alter table public.webhook_logs enable row level security;

-- Sem políticas: apenas service role (supabaseAdmin) acessa.
-- RLS habilitado para garantir que clientes autenticados/anônimos não leiam.