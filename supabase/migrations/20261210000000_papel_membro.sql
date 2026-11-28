-- Novo papel: membro (associado de uma equipe com conta). Vê a agenda e as
-- escalas da igreja, mas não grava nada. Fica sozinho nesta migration porque
-- o Postgres não deixa usar um valor novo de enum na mesma transação.
alter type papel_usuario add value if not exists 'membro';
