-- Rodízio do "ancião da semana": a semana começa no sábado e cobre os cultos
-- de sábado, domingo e quarta. Um rodízio por igreja: a ordem dos anciãos e o
-- sábado em que o primeiro começa. Cada item tem o nome e, se a pessoa já tem
-- conta, o perfil (para receber a notificação "Feliz semana").
create table rodizio_semana (
  igreja_id uuid primary key references igrejas (id) on delete cascade,
  inicio date not null check (extract(dow from inicio) = 6),
  anciaos jsonb not null default '[]'::jsonb check (jsonb_typeof(anciaos) = 'array'),
  atualizado_em timestamptz not null default now()
);
alter table rodizio_semana enable row level security;

create policy "ver rodízio da igreja" on rodizio_semana for select to authenticated
  using (igreja_id = minha_igreja());
create policy "ancionato gere o rodízio" on rodizio_semana for all to authenticated
  using (igreja_id = minha_igreja() and meu_papel() in ('anciao', 'pastor'))
  with check (igreja_id = minha_igreja() and meu_papel() in ('anciao', 'pastor'));

grant select, insert, update, delete on rodizio_semana to authenticated;
revoke all on rodizio_semana from anon;
grant select, insert, update, delete on rodizio_semana to service_role;
