-- minhas_escalas: associado só com o primeiro nome liga se só uma conta da igreja tem esse primeiro nome.
create or replace function minhas_escalas(de date, ate date)
returns table (
  data date,
  horario time,
  titulo text,
  departamento_id uuid,
  departamento_nome text,
  funcao text,
  resposta text
)
language sql stable security definer set search_path = public as $$
  with eu as (
    select p.igreja_id,
           lower(nullif(trim(p.email), '')) as email,
           nullif(right(regexp_replace(coalesce(p.whatsapp, ''), '\D', '', 'g'), 10), '') as zap,
           nome_e_sobrenome(p.nome) as nome_completo,
           split_part(nome_e_sobrenome(p.nome || ' x'), ' ', 1) as primeiro
    from perfis p where p.id = auth.uid()
  ),
  -- Primeiro nome sozinho só identifica se só uma conta da igreja tem esse primeiro nome.
  primeiro_unico as (
    select split_part(nome_e_sobrenome(p.nome || ' x'), ' ', 1) as n from perfis p
    where p.igreja_id = (select igreja_id from eu)
    group by 1 having count(*) = 1
  ),
  -- Nome e sobrenome só identificam se nenhuma outra conta da igreja tem o mesmo.
  nome_unico as (
    select nome_e_sobrenome(p.nome) as n from perfis p
    where p.igreja_id = (select igreja_id from eu) and nome_e_sobrenome(p.nome) is not null
    group by 1 having count(*) = 1
  ),
  equipe as (
    select m.id, split_part(lower(trim(m.nome)), ' ', 1) as nome, lower(nullif(trim(m.email), '')) as email,
           nullif(right(regexp_replace(coalesce(m.whatsapp, ''), '\D', '', 'g'), 10), '') as zap,
           nome_e_sobrenome(m.nome) as nome_completo,
           case when nome_e_sobrenome(m.nome) is null then split_part(nome_e_sobrenome(m.nome || ' x'), ' ', 1) end as so_primeiro
    from departamento_membros m
    join departamentos d on d.id = m.departamento_id
    where d.igreja_id = (select igreja_id from eu)
  ),
  -- Mesmo número em equipes diferentes com o mesmo primeiro nome (a Joyce na Criança e na Música) é a mesma
  -- pessoa; o mesmo número em nomes diferentes (o líder pôs o próprio WhatsApp em vários) não conta.
  zap_unico as (
    select zap from equipe where zap is not null group by zap having count(distinct nome) = 1
  ),
  meus as (
    select e.id from equipe e, eu
    where (eu.email is not null and e.email = eu.email)
       or (eu.zap is not null and e.zap = eu.zap and e.zap in (select zap from zap_unico))
       -- Sem e-mail nem WhatsApp: o líder só pôs o nome. Vale nome e sobrenome iguais aos da conta.
       or (eu.nome_completo is not null and e.nome_completo = eu.nome_completo and eu.nome_completo in (select n from nome_unico))
       -- Só o primeiro nome ("Bruno"): vale se só uma conta da igreja se chama Bruno.
       or (e.so_primeiro is not null and e.so_primeiro <> '' and e.so_primeiro = eu.primeiro and eu.primeiro in (select n from primeiro_unico))
  )
  select ed.data, ed.horario, ed.titulo, d.id, d.nome, ep.funcao, ep.resposta::text
  from escala_dia_pessoas ep
  join escala_dias ed on ed.id = ep.escala_dia_id
  join departamentos d on d.id = ed.departamento_id
  where ep.membro_id in (select id from meus)
    and ed.data between de and ate
    and d.igreja_id = (select igreja_id from eu)
  order by ed.data, ed.horario nulls first, d.nome
$$;
revoke execute on function minhas_escalas(date, date) from public, anon;
grant execute on function minhas_escalas(date, date) to authenticated;
