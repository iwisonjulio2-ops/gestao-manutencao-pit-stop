create table if not exists public.pendencias (
  id uuid primary key default gen_random_uuid(),
  placa text not null,
  modelo text not null,
  data_entrada text not null,
  pendencia text not null,
  previsao_saida text not null,
  observacao text,
  status text not null default 'Pendente',
  created_at timestamptz not null default now()
);

alter table public.pendencias enable row level security;

create policy "Permitir leitura anonima de pendencias"
on public.pendencias for select
to anon
using (true);

create policy "Permitir criacao anonima de pendencias"
on public.pendencias for insert
to anon
with check (true);

create policy "Permitir atualizacao anonima de pendencias"
on public.pendencias for update
to anon
using (true)
with check (true);
