-- Música: quem canta a mensagem musical do dia, por nome (quase sempre alguém de fora da equipe).
alter table escala_dias add column if not exists mensagem_musical text
  check (char_length(mensagem_musical) <= 120);
