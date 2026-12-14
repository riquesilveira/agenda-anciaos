-- Caixa de notificações (sininho): cadastros novos, programações criadas e
-- recusas na escala. Quem grava é o servidor (service role); cada pessoa só
-- lê as próprias e só marca como lida.
create table notificacoes (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null references perfis (id) on delete cascade,
  igreja_id uuid references igrejas (id) on delete cascade,
  tipo text not null check (tipo in ('cadastro', 'programacao', 'recusa')),
  titulo text not null,
  corpo text,
  url text,
  lida_em timestamptz,
  created_at timestamptz not null default now()
);
create index notificacoes_perfil_idx on notificacoes (perfil_id, created_at desc);
alter table notificacoes enable row level security;

create policy "minhas notificações" on notificacoes for select to authenticated using (perfil_id = auth.uid());
create policy "marcar como lida" on notificacoes for update to authenticated
  using (perfil_id = auth.uid()) with check (perfil_id = auth.uid());

revoke all on notificacoes from anon, authenticated;
grant select on notificacoes to authenticated;
grant update (lida_em) on notificacoes to authenticated;
grant select, insert, update, delete on notificacoes to service_role;
