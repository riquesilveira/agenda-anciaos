-- Uso do app instalado (aberto pelo ícone na tela inicial): visto no painel master.
alter table perfis add column if not exists app_instalado_em timestamptz;
alter table perfis add column if not exists app_usado_em timestamptz;

-- A pessoa só marca a si mesma (a identidade vem da sessão).
create or replace function registrar_app_instalado()
returns void language sql security definer set search_path = public as $$
  update perfis
     set app_instalado_em = coalesce(app_instalado_em, now()),
         app_usado_em = now()
   where id = auth.uid();
$$;
revoke execute on function registrar_app_instalado() from public, anon;
grant execute on function registrar_app_instalado() to authenticated;
