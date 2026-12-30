-- Classes gamificadas (fase 1: só o professor usa). Um departamento "ativa" as classes
-- (ex: Ministério do Adolescente); quem coordena é quem edita o departamento (líderes e
-- ancionato); cada classe tem professores (contas da igreja). Alunos são só um nome.
-- Pontos do ano definem o nível; o ranking é por pontos do ano.

create table classes_config (
  departamento_id uuid primary key references departamentos (id) on delete cascade,
  igreja_id uuid not null references igrejas (id) on delete cascade,
  pontos_presenca int not null default 10 check (pontos_presenca between 0 and 1000),
  pontos_biblia int not null default 5 check (pontos_biblia between 0 and 1000),
  pontos_visitante int not null default 20 check (pontos_visitante between 0 and 1000),
  -- [{"nome": "Iniciante", "min": 0}, ...] em ordem crescente de "min".
  niveis jsonb not null default '[{"nome":"Iniciante","min":0},{"nome":"Explorador","min":101},{"nome":"Estudioso","min":301},{"nome":"Discípulo","min":601},{"nome":"Sábio","min":1001}]',
  created_at timestamptz not null default now()
);

create table classes (
  id uuid primary key default gen_random_uuid(),
  igreja_id uuid not null references igrejas (id) on delete cascade,
  departamento_id uuid not null references classes_config (departamento_id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 60),
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);
create index classes_dep_idx on classes (departamento_id);

create table classe_professores (
  classe_id uuid not null references classes (id) on delete cascade,
  perfil_id uuid not null references perfis (id) on delete cascade,
  primary key (classe_id, perfil_id)
);
create index classe_professores_perfil_idx on classe_professores (perfil_id);

create table alunos (
  id uuid primary key default gen_random_uuid(),
  igreja_id uuid not null references igrejas (id) on delete cascade,
  classe_id uuid not null references classes (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 80),
  -- Inativo (afastado) some da chamada, mas guarda o histórico.
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);
create index alunos_classe_idx on alunos (classe_id);

create table pontos_alunos (
  id uuid primary key default gen_random_uuid(),
  igreja_id uuid not null references igrejas (id) on delete cascade,
  aluno_id uuid not null references alunos (id) on delete cascade,
  -- Classe em que o ponto foi dado (o aluno pode mudar de classe depois).
  classe_id uuid not null references classes (id) on delete cascade,
  data date not null,
  tipo text not null check (tipo in ('presenca', 'biblia', 'visitante', 'avulso')),
  pontos int not null check (pontos between -1000 and 1000),
  motivo text check (char_length(motivo) <= 120),
  criado_por uuid references perfis (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
-- Chamada: um de cada por aluno e dia.
create unique index pontos_chamada_unica on pontos_alunos (aluno_id, data, tipo) where tipo <> 'avulso';
create index pontos_alunos_aluno_idx on pontos_alunos (aluno_id, data);
create index pontos_alunos_classe_idx on pontos_alunos (classe_id, data);

-- Coordena: quem edita o departamento, na própria igreja.
create or replace function posso_coordenar_classes(dep uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from departamentos d where d.id = dep and d.igreja_id = minha_igreja())
     and posso_editar_departamento(dep)
$$;

-- Usa a classe: coordenação do departamento ou professor da classe.
create or replace function posso_na_classe(cl uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from classes c
    where c.id = cl and c.igreja_id = minha_igreja()
      and (posso_coordenar_classes(c.departamento_id)
           or exists (select 1 from classe_professores p where p.classe_id = c.id and p.perfil_id = auth.uid()))
  )
$$;

alter table classes_config enable row level security;
alter table classes enable row level security;
alter table classe_professores enable row level security;
alter table alunos enable row level security;
alter table pontos_alunos enable row level security;

create policy "ver config das classes" on classes_config for select to authenticated using (igreja_id = minha_igreja());
create policy "coordenação edita a config" on classes_config for all to authenticated
  using (posso_coordenar_classes(departamento_id))
  with check (igreja_id = minha_igreja() and posso_coordenar_classes(departamento_id));

create policy "ver classes" on classes for select to authenticated using (igreja_id = minha_igreja());
create policy "coordenação edita classes" on classes for all to authenticated
  using (posso_coordenar_classes(departamento_id))
  with check (igreja_id = minha_igreja() and posso_coordenar_classes(departamento_id));

create policy "ver professores" on classe_professores for select to authenticated
  using (exists (select 1 from classes c where c.id = classe_id and c.igreja_id = minha_igreja()));
create policy "coordenação escolhe professores" on classe_professores for all to authenticated
  using (exists (select 1 from classes c where c.id = classe_id and posso_coordenar_classes(c.departamento_id)))
  with check (
    exists (select 1 from classes c where c.id = classe_id and posso_coordenar_classes(c.departamento_id))
    and exists (select 1 from perfis p where p.id = perfil_id and p.igreja_id = minha_igreja())
  );

-- Alunos e pontos (dados de adolescentes): só coordenação e professores da classe.
create policy "ver alunos" on alunos for select to authenticated using (posso_na_classe(classe_id));
create policy "cadastrar aluno" on alunos for insert to authenticated
  with check (igreja_id = minha_igreja() and posso_na_classe(classe_id));
create policy "editar aluno" on alunos for update to authenticated
  using (posso_na_classe(classe_id))
  with check (igreja_id = minha_igreja() and posso_na_classe(classe_id));

create policy "ver pontos" on pontos_alunos for select to authenticated using (posso_na_classe(classe_id));
create policy "lançar pontos" on pontos_alunos for insert to authenticated
  with check (
    igreja_id = minha_igreja() and posso_na_classe(classe_id)
    and exists (select 1 from alunos a where a.id = aluno_id and a.classe_id = pontos_alunos.classe_id)
  );
create policy "tirar pontos" on pontos_alunos for delete to authenticated using (posso_na_classe(classe_id));

grant select, insert, update, delete on classes_config, classes, classe_professores to authenticated;
grant select, insert, update on alunos to authenticated;
grant select, insert, delete on pontos_alunos to authenticated;
grant all on classes_config, classes, classe_professores, alunos, pontos_alunos to service_role;
