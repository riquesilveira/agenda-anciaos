-- Programação cujo pregador é escolhido por quem organiza (ex: Quarta do Poder).
-- O pregador aparece na escala de pregação; o nome pode ficar para depois.
alter table programacoes add column pregador_proprio boolean not null default false;
alter table programacoes add column pregador_nome text check (pregador_nome is null or char_length(pregador_nome) <= 80);
alter table programacoes add column pregador_igreja text check (pregador_igreja is null or char_length(pregador_igreja) <= 80);
