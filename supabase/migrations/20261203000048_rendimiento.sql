-- Rendimiento de la base (3 dic 2026, decidido por Jonathan). Solo agrega o ajusta: no borra tablas, columnas, filas ni políticas.
--
-- 1) Políticas RLS: `auth.uid()`, `can_write()` e `is_admin()` escritos sueltos se evalúan UNA VEZ POR FILA. Envueltos en
--    `(select …)` Postgres los calcula una sola vez por consulta (recomendación de Supabase). Mismo resultado: ninguna de
--    las tres depende de la fila. Se ajustan con ALTER POLICY (misma política, mismo nombre, mismos roles y comando),
--    leyendo el texto real de pg_policies. Idempotente: una llamada que ya va precedida de "select" no se vuelve a envolver.
-- 2) Índices en `user_id`: toda consulta de un usuario filtra por `user_id` (lo impone RLS). Se crea uno en cada tabla de
--    `public` que tiene esa columna y aún no tiene un índice que empiece por ella.
-- 3) `my_points()`: total de puntos del usuario en una sola cifra (el menú traía hasta 5,000 filas para sumarlas).

-- 1) Políticas ----------------------------------------------------------------------------------------------------------
do $$
declare
  p record;
  q text;
  c text;
  sql text;
  -- auth.uid() → (select auth.uid()); can_write() / is_admin() (con o sin "public.") → (select public.…()). Solo llamadas sin argumentos.
  re_uid constant text := '(^|[^.[:alnum:]_])(?<!select )auth\.uid\(\)';
  re_fn constant text := '(^|[^.[:alnum:]_])(?<!select )(public\.)?(can_write|is_admin)\(\)';
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (coalesce(qual, '') ~ '(auth\.uid|can_write|is_admin)\(\)' or coalesce(with_check, '') ~ '(auth\.uid|can_write|is_admin)\(\)')
  loop
    q := case when p.qual is null then null else regexp_replace(regexp_replace(p.qual, re_uid, '\1(select auth.uid())', 'gi'), re_fn, '\1(select public.\3())', 'gi') end;
    c := case when p.with_check is null then null else regexp_replace(regexp_replace(p.with_check, re_uid, '\1(select auth.uid())', 'gi'), re_fn, '\1(select public.\3())', 'gi') end;
    -- Nada que cambiar (ya envuelto: "select" justo antes de la llamada) → la política queda igual.
    if q is not distinct from p.qual and c is not distinct from p.with_check then continue; end if;
    sql := format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    if q is not null then sql := sql || format(' using (%s)', q); end if;
    if c is not null then sql := sql || format(' with check (%s)', c); end if;
    execute sql;
  end loop;
end
$$;

-- 2) Índices en user_id ----------------------------------------------------------------------------------------------------
do $$
declare
  t record;
begin
  for t in
    select c.relname as tbl
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
    join pg_attribute a on a.attrelid = c.oid and a.attname = 'user_id' and not a.attisdropped
    where c.relkind = 'r'
      and not exists (
        select 1 from pg_index i
        where i.indrelid = c.oid and i.indkey[0] = a.attnum
      )
  loop
    execute format('create index if not exists %I on public.%I (user_id)', left(t.tbl, 50) || '_user_id_idx', t.tbl);
  end loop;
end
$$;

-- 3) Total de puntos ------------------------------------------------------------------------------------------------------
create or replace function public.my_points() returns bigint
language sql stable security invoker set search_path = public
as $$
  select coalesce(sum(points), 0)::bigint from public.point_events where user_id = (select auth.uid())
$$;
revoke execute on function public.my_points() from public, anon;
grant execute on function public.my_points() to authenticated;
