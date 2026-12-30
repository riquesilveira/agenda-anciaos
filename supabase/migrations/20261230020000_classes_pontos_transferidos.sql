-- Aluno transferido: a nova classe também vê os pontos que ele ganhou antes.
drop policy if exists "ver pontos" on pontos_alunos;
create policy "ver pontos" on pontos_alunos for select to authenticated
  using (posso_na_classe(classe_id) or exists (select 1 from alunos a where a.id = aluno_id and posso_na_classe(a.classe_id)));
