-- 1) Painel master: só quem tem perfis.master = true (o dono do 7Líder) vê o
--    cadastro de todas as igrejas. Ninguém altera essa coluna pela API: não há
--    grant de update nela; é ligada direto no banco.
alter table perfis add column if not exists master boolean not null default false;

-- 2) Contatos da equipe ficam com quem gere a equipe. Com o papel "membro",
--    associados também entram no sistema; eles podem ver os nomes e as fotos
--    da equipe (a escala mostra quem está em cada dia), mas não o WhatsApp
--    nem o link pessoal (/m/<token>) dos outros. Esses dois só por
--    contatos_da_equipe(), que confere posso_editar_departamento().
revoke select on departamento_membros from authenticated;
grant select (id, departamento_id, nome, ativo, created_at, foto_url, lembretes_ativos_em)
  on departamento_membros to authenticated;

create or replace function contatos_da_equipe(dep uuid)
returns table (id uuid, whatsapp text, token uuid)
language sql stable security definer set search_path = public as $$
  select m.id, m.whatsapp, m.token
  from departamento_membros m
  where m.departamento_id = dep
    and departamento_da_minha_igreja(dep)
    and posso_editar_departamento(dep)
$$;
revoke execute on function contatos_da_equipe(uuid) from public, anon;
grant execute on function contatos_da_equipe(uuid) to authenticated;
