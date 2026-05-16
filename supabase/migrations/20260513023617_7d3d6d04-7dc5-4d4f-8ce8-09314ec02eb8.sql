alter table public.notas_fiscais replica identity full;
alter publication supabase_realtime add table public.notas_fiscais;