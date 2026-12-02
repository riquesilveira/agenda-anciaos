-- E-mail do associado (opcional), para os avisos automáticos da escala por e-mail.
-- Como o WhatsApp, só quem gere a equipe lê: a coluna não entra no grant de
-- select de authenticated; sai por contatos_da_equipe().
alter table departamento_membros add column if not exists email text;

drop function if exists contatos_da_equipe(uuid);
create function contatos_da_equipe(dep uuid)
returns table (id uuid, whatsapp text, token uuid, email text)
language sql stable security definer set search_path = public as $$
  select m.id, m.whatsapp, m.token, m.email
  from departamento_membros m
  where m.departamento_id = dep
    and departamento_da_minha_igreja(dep)
    and posso_editar_departamento(dep)
$$;
revoke execute on function contatos_da_equipe(uuid) from public, anon;
grant execute on function contatos_da_equipe(uuid) to authenticated;
