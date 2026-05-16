-- Enums
create type public.unidade_medida as enum ('un','kg','g','l','ml','cx','pct');
create type public.categoria_estoque as enum ('ingrediente','bebida','embalagem','limpeza','outro');
create type public.tipo_movimentacao as enum ('entrada','saida','ajuste_inventario','correcao');

-- Itens
create table public.estoque_itens (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  codigo text,
  nome text not null,
  categoria public.categoria_estoque not null default 'ingrediente',
  unidade public.unidade_medida not null default 'un',
  fornecedor text,
  quantidade_atual numeric(10,3) not null default 0,
  quantidade_minima numeric(10,3) not null default 0,
  quantidade_ideal numeric(10,3),
  custo_unitario numeric(10,2),
  ativo boolean not null default true,
  ultima_movimentacao_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index estoque_itens_tenant_idx on public.estoque_itens(tenant_id);
create index estoque_itens_tenant_cat_idx on public.estoque_itens(tenant_id, categoria);
create index estoque_itens_tenant_ativo_idx on public.estoque_itens(tenant_id, ativo);
create index estoque_itens_tenant_ultmov_idx on public.estoque_itens(tenant_id, ultima_movimentacao_em desc);
create unique index estoque_itens_codigo_unique on public.estoque_itens(tenant_id, codigo) where codigo is not null;

-- Movimentações (imutáveis)
create table public.estoque_movimentacoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  item_id uuid not null references public.estoque_itens(id) on delete cascade,
  tipo public.tipo_movimentacao not null,
  quantidade numeric(10,3) not null check (quantidade > 0),
  quantidade_anterior numeric(10,3) not null,
  quantidade_posterior numeric(10,3) not null,
  motivo text,
  pedido_id uuid references public.pedidos(id) on delete set null,
  usuario_id uuid references public.usuarios(id) on delete set null,
  criado_em timestamptz not null default now()
);

create index estoque_mov_item_idx on public.estoque_movimentacoes(tenant_id, item_id);
create index estoque_mov_criado_idx on public.estoque_movimentacoes(tenant_id, criado_em desc);
create index estoque_mov_tipo_idx on public.estoque_movimentacoes(tenant_id, tipo);

-- RLS
alter table public.estoque_itens enable row level security;
alter table public.estoque_movimentacoes enable row level security;

create policy "estoque_itens_select_auth"
  on public.estoque_itens for select
  to authenticated
  using (tenant_id = public.current_tenant_id() or public.current_user_papel() = 'master');

create policy "estoque_itens_write_admin"
  on public.estoque_itens for all
  to authenticated
  using (
    (public.current_user_papel() = 'master')
    or (tenant_id = public.current_tenant_id() and public.current_user_papel() = 'admin')
  )
  with check (
    (public.current_user_papel() = 'master')
    or (tenant_id = public.current_tenant_id() and public.current_user_papel() = 'admin')
  );

create policy "estoque_mov_select_auth"
  on public.estoque_movimentacoes for select
  to authenticated
  using (tenant_id = public.current_tenant_id() or public.current_user_papel() = 'master');

create policy "estoque_mov_insert_admin"
  on public.estoque_movimentacoes for insert
  to authenticated
  with check (
    (public.current_user_papel() = 'master')
    or (tenant_id = public.current_tenant_id() and public.current_user_papel() = 'admin')
  );

create policy "estoque_mov_no_update"
  on public.estoque_movimentacoes for update
  to authenticated using (false);

create policy "estoque_mov_no_delete"
  on public.estoque_movimentacoes for delete
  to authenticated using (false);

-- Trigger atualizado_em
create trigger estoque_itens_atualizado_em
  before update on public.estoque_itens
  for each row execute function public.update_atualizado_em();

-- Trigger sincroniza ultima_movimentacao_em
create or replace function public.sync_ultima_movimentacao()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  update public.estoque_itens
     set ultima_movimentacao_em = new.criado_em
   where id = new.item_id;
  return new;
end;
$$;

create trigger estoque_sync_ultima_mov
  after insert on public.estoque_movimentacoes
  for each row execute function public.sync_ultima_movimentacao();

-- RPC transacional
create or replace function public.registrar_movimentacao(
  _item_id uuid,
  _tipo public.tipo_movimentacao,
  _quantidade numeric,
  _motivo text default null
)
returns public.estoque_movimentacoes
language plpgsql
security definer
set search_path = public
as $$
declare
  _item public.estoque_itens;
  _tenant uuid;
  _papel text;
  _usuario_id uuid;
  _nova_quantidade numeric;
  _mov public.estoque_movimentacoes;
begin
  _tenant := public.current_tenant_id();
  _papel := public.current_user_papel();

  if _papel is null then
    raise exception 'Não autenticado';
  end if;

  if _quantidade is null or _quantidade <= 0 then
    raise exception 'Quantidade inválida';
  end if;

  select * into _item
  from public.estoque_itens
  where id = _item_id
  for update;

  if not found then
    raise exception 'Item não encontrado';
  end if;

  if _papel <> 'master' and (_papel <> 'admin' or _item.tenant_id is distinct from _tenant) then
    raise exception 'Não autorizado';
  end if;

  case _tipo
    when 'entrada' then
      _nova_quantidade := _item.quantidade_atual + _quantidade;
    when 'saida' then
      if _quantidade > _item.quantidade_atual then
        raise exception 'Quantidade insuficiente em estoque (disponível: %)', _item.quantidade_atual;
      end if;
      _nova_quantidade := _item.quantidade_atual - _quantidade;
    when 'ajuste_inventario', 'correcao' then
      _nova_quantidade := _quantidade;
  end case;

  select id into _usuario_id
  from public.usuarios
  where email = (auth.jwt() ->> 'email')
  order by criado_em asc
  limit 1;

  update public.estoque_itens
     set quantidade_atual = _nova_quantidade
   where id = _item_id;

  insert into public.estoque_movimentacoes (
    tenant_id, item_id, tipo, quantidade,
    quantidade_anterior, quantidade_posterior,
    motivo, usuario_id
  ) values (
    _item.tenant_id, _item_id, _tipo, _quantidade,
    _item.quantidade_atual, _nova_quantidade,
    _motivo, _usuario_id
  ) returning * into _mov;

  return _mov;
end;
$$;

-- Realtime
alter publication supabase_realtime add table public.estoque_itens;
alter publication supabase_realtime add table public.estoque_movimentacoes;