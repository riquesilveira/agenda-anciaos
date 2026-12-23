-- Programa do culto: em vez de todo o ancionato, só pessoas escolhidas pelo
-- master editam (perfis.edita_culto), além do próprio master. Ninguém se dá a
-- permissão: perfis só tem update por coluna (e esta não está na lista).
alter table perfis add column edita_culto boolean not null default false;

drop policy "ancionato edita o programa" on culto_modelos;
create policy "quem edita o programa" on culto_modelos for all to authenticated
  using (igreja_id = minha_igreja() and exists (select 1 from perfis p where p.id = auth.uid() and (p.edita_culto or p.master)))
  with check (igreja_id = minha_igreja() and exists (select 1 from perfis p where p.id = auth.uid() and (p.edita_culto or p.master)));
