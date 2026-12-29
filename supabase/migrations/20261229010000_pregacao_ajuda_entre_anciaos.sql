-- Um ancião pode cadastrar/editar o pregador da semana de outro (ajuda entre anciãos);
-- o responsável gravado é o ancião da semana (o app escolhe), não quem cadastrou.
drop policy if exists "assumir culto" on escala_pregacao;
create policy "assumir culto" on escala_pregacao
  for insert to authenticated
  with check (
    igreja_id = minha_igreja()
    and meu_papel() in ('anciao', 'pastor')
    and exists (
      select 1 from perfis p
      where p.id = escala_pregacao.anciao_id and p.igreja_id = minha_igreja() and p.papel in ('anciao', 'pastor')
    )
  );

drop policy if exists "responsável edita" on escala_pregacao;
create policy "responsável edita" on escala_pregacao
  for update to authenticated
  using (igreja_id = minha_igreja() and meu_papel() in ('anciao', 'pastor'))
  with check (
    igreja_id = minha_igreja()
    and exists (
      select 1 from perfis p
      where p.id = escala_pregacao.anciao_id and p.igreja_id = minha_igreja() and p.papel in ('anciao', 'pastor')
    )
  );

-- Cultos já cadastrados dentro do rodízio passam para o ancião da semana (quando ele tem conta).
update escala_pregacao e
set anciao_id = (r.anciaos -> ((((e.data - ((extract(dow from e.data)::int + 1) % 7)) - r.inicio) / 7) % jsonb_array_length(r.anciaos))::int ->> 'perfil_id')::uuid
from rodizio_semana r
where r.igreja_id = e.igreja_id
  and jsonb_array_length(r.anciaos) > 0
  and (e.data - ((extract(dow from e.data)::int + 1) % 7)) >= r.inicio
  and (r.anciaos -> ((((e.data - ((extract(dow from e.data)::int + 1) % 7)) - r.inicio) / 7) % jsonb_array_length(r.anciaos))::int ->> 'perfil_id') is not null
  and e.anciao_id is distinct from (r.anciaos -> ((((e.data - ((extract(dow from e.data)::int + 1) % 7)) - r.inicio) / 7) % jsonb_array_length(r.anciaos))::int ->> 'perfil_id')::uuid;
