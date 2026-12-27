-- "Minha escala": em quais escalas a pessoa logada está entre duas datas.
-- A conta é ligada ao associado da equipe pelo e-mail ou pelo WhatsApp (os
-- contatos da equipe não são legíveis por todos, por isso a função é
-- security definer e só devolve as linhas da própria pessoa). Um WhatsApp
-- usado por mais de um associado da igreja é ignorado (cadastro com o número
-- de outra pessoa).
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
           nullif(right(regexp_replace(coalesce(p.whatsapp, ''), '\D', '', 'g'), 10), '') as zap
    from perfis p where p.id = auth.uid()
  ),
  equipe as (
    select m.id, lower(nullif(trim(m.email), '')) as email,
           nullif(right(regexp_replace(coalesce(m.whatsapp, ''), '\D', '', 'g'), 10), '') as zap
    from departamento_membros m
    join departamentos d on d.id = m.departamento_id
    where d.igreja_id = (select igreja_id from eu)
  ),
  zap_unico as (
    select zap from equipe where zap is not null group by zap having count(*) = 1
  ),
  meus as (
    select e.id from equipe e, eu
    where (eu.email is not null and e.email = eu.email)
       or (eu.zap is not null and e.zap = eu.zap and e.zap in (select zap from zap_unico))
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
