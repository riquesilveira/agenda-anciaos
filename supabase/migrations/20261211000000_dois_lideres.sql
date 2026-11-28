-- No máximo 2 líderes por departamento (líder + co-líder). Vale para todos os
-- caminhos: link de entrada, convite do ancião e qualquer gravação direta.
create or replace function limitar_lideres() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Trava o departamento para dois cadastros ao mesmo tempo não passarem juntos.
  perform 1 from departamentos where id = new.departamento_id for update;
  if (select count(*) from departamento_lideres
      where departamento_id = new.departamento_id and perfil_id <> new.perfil_id) >= 2 then
    raise exception 'Este departamento já tem 2 líderes.' using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists departamento_lideres_limite on departamento_lideres;
create trigger departamento_lideres_limite before insert or update on departamento_lideres
  for each row execute function limitar_lideres();
