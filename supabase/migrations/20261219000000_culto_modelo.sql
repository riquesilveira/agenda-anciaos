-- Programa do culto de sábado (modelo da igreja): etapas em ordem, cada uma com
-- horário opcional e a fonte de quem participa (escala de um departamento,
-- opcionalmente filtrada pela função, ou a escala de pregação). A página
-- /culto/<data> monta a linha do tempo daquele sábado a partir das escalas.
create table culto_modelos (
  igreja_id uuid primary key references igrejas (id) on delete cascade,
  itens jsonb not null default '[]'::jsonb check (jsonb_typeof(itens) = 'array'),
  atualizado_em timestamptz not null default now()
);
alter table culto_modelos enable row level security;

create policy "ver programa do culto" on culto_modelos for select to authenticated
  using (igreja_id = minha_igreja());
create policy "ancionato edita o programa" on culto_modelos for all to authenticated
  using (igreja_id = minha_igreja() and meu_papel() in ('anciao', 'pastor'))
  with check (igreja_id = minha_igreja() and meu_papel() in ('anciao', 'pastor'));

grant select, insert, update, delete on culto_modelos to authenticated;
revoke all on culto_modelos from anon;
grant select, insert, update, delete on culto_modelos to service_role;
