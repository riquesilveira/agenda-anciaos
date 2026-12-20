-- Dias da semana em que o associado pode servir (0 = domingo … 6 = sábado).
-- null = qualquer dia. A escala automática só sorteia a pessoa nesses dias.
alter table departamento_membros add column if not exists dias_disponiveis smallint[];
alter table departamento_membros drop constraint if exists dias_disponiveis_validos;
alter table departamento_membros add constraint dias_disponiveis_validos
  check (dias_disponiveis is null or dias_disponiveis <@ array[0,1,2,3,4,5,6]::smallint[]);
grant select (dias_disponiveis) on departamento_membros to authenticated;
