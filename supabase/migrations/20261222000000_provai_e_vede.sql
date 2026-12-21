-- Provai e Vede da semana: o vídeo oficial (canal "Provai e Vede | Oficial")
-- de cada sábado, sincronizado uma vez por dia pelo /api/cron/tick.
-- Vale para todas as igrejas; só o cron (service role) grava.
create table provai_e_vede (
  data date primary key,
  video_id text not null check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  titulo text not null check (char_length(titulo) <= 200),
  atualizado_em timestamptz not null default now()
);

alter table provai_e_vede enable row level security;
create policy "todos leem o provai e vede" on provai_e_vede for select to authenticated using (true);

revoke all on provai_e_vede from anon, authenticated;
grant select on provai_e_vede to authenticated;
grant select, insert, update, delete on provai_e_vede to service_role;
