-- Ministérios em que um membro (associado com conta) serve. Só organiza o que
-- ele vê primeiro nas Escalas; não dá permissão de escrita em nada.
create table perfil_ministerios (
  perfil_id uuid not null references perfis (id) on delete cascade,
  departamento_id uuid not null references departamentos (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (perfil_id, departamento_id)
);
create index perfil_ministerios_dep_idx on perfil_ministerios (departamento_id);
alter table perfil_ministerios enable row level security;

-- A pessoa vê os próprios; anciãos/pastor e líderes veem os da igreja (quem acompanha cada equipe).
create policy "ver ministérios" on perfil_ministerios for select to authenticated
  using (perfil_id = auth.uid() or (departamento_da_minha_igreja(departamento_id) and meu_papel() <> 'membro'));
-- Cada um escolhe só os próprios, e só departamentos da própria igreja.
create policy "escolher meus ministérios" on perfil_ministerios for insert to authenticated
  with check (perfil_id = auth.uid() and departamento_da_minha_igreja(departamento_id));
create policy "sair de ministério" on perfil_ministerios for delete to authenticated
  using (perfil_id = auth.uid());

grant select, insert, delete on perfil_ministerios to authenticated;
revoke all on perfil_ministerios from anon;
grant select, insert, update, delete on perfil_ministerios to service_role;
