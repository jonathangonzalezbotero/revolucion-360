-- Pagos por fecha (decidido por Jonathan el 3 dic 2026). Solo agrega una columna.
-- Un concepto semanal o quincenal tiene varios pagos en el mes (p. ej. sueldo el 3, 17 y 31). Ahora se marca cada pago:
-- paid_count = cuántos pagos del mes ya se marcaron (1, 2, 3…). null = el mes entero (así quedan todas las marcas que ya
-- existen y los conceptos de un solo pago), por eso no cambia nada de lo que la gente ya marcó.
alter table public.plan_marks add column if not exists paid_count smallint
  check (paid_count is null or paid_count between 1 and 6);
