-- Associado que também tem conta (membro com o mesmo WhatsApp) recebe no
-- celular "você está na escala". O tick (a cada ~10 min) manda para quem foi
-- escalado há alguns minutos e marca conta_avisada_em (não repete).
alter table escala_dia_pessoas
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists conta_avisada_em timestamptz;
-- O que já existe não gera aviso retroativo.
update escala_dia_pessoas set conta_avisada_em = now() where conta_avisada_em is null;
create index if not exists escala_dia_pessoas_pendentes_idx on escala_dia_pessoas (created_at) where conta_avisada_em is null;
