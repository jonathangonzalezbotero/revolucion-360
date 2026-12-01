-- Patrimonio y flujo de caja (decidido por Jonathan el 1 dic 2026). Solo agrega: columnas, una tabla, una función y metas nuevas.

-- ───────────── Metas y cuentas: la cuenta es dónde está la plata, la meta es para qué es ─────────────
-- own: la cuenta es solo de esta meta (lo ahorrado = el saldo de la cuenta) · shared: la cuenta tiene varias metas (lo
-- ahorrado = sus aportes) · null: sin cuenta (aportes). Las metas que ya tenían cuenta quedan como compartidas: así su
-- avance no cambia hasta que la persona diga que la cuenta es solo de esa meta.
alter table public.goals add column if not exists account_mode text check (account_mode is null or account_mode in ('own','shared'));
update public.goals set account_mode = 'shared' where account_id is not null and account_mode is null;

-- ───────────── Bienes (casa, carro): en Inversiones, pero no cuentan como invertido para la libertad financiera ─────────────
alter table public.assets add column if not exists belonging boolean not null default false;
update public.assets set belonging = true where kind = 'property' and belonging = false;

-- ───────────── Ingresos pasivos del plan (arriendos, dividendos): cuentan para la libertad financiera ─────────────
alter table public.plan_lines add column if not exists passive boolean not null default false;

-- ───────────── Patrimonio mes a mes (para "subió $X desde noviembre" y el gráfico) ─────────────
-- Una fila por mes: la escribe Patrimonio/Inicio mientras el mes está abierto y el Cierre de mes al cerrarlo. Sin datos de nadie más.
create table if not exists public.networth_months (
  user_id uuid not null references auth.users(id) on delete cascade,
  year int not null,
  month smallint not null check (month between 1 and 12),
  total_cents bigint not null,
  have_cents bigint not null,
  owe_cents bigint not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, year, month)
);
alter table public.networth_months enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'networth_months' and policyname = 'own_select') then
    create policy own_select on public.networth_months for select to authenticated using (user_id = auth.uid());
    create policy own_insert on public.networth_months for insert to authenticated with check (user_id = auth.uid() and public.can_write());
    create policy own_update on public.networth_months for update to authenticated using (user_id = auth.uid() and public.can_write()) with check (user_id = auth.uid());
    create policy own_delete on public.networth_months for delete to authenticated using (user_id = auth.uid() and public.can_write());
  end if;
end $$;

-- ───────────── Comunidad: cuántas personas cerraron un mes (solo un conteo, nunca quién ni montos) ─────────────
create or replace function public.community_closed_count(p_year int, p_month int) returns int
language sql stable security definer set search_path = public as $$
  -- Por debajo de 10 personas devuelve 0: con pocos usuarios, mirar el conteo podría delatar cuándo cerró alguien.
  select case when public.can_write() and n >= 10 then n else 0 end
  from (select count(*)::int as n from public.month_closures where year = p_year and month = p_month and reopened_at is null) c;
$$;
revoke all on function public.community_closed_count(int, int) from public, anon;
grant execute on function public.community_closed_count(int, int) to authenticated;

-- ───────────── Fondo de emergencia: un tipo de meta, uno solo ─────────────
-- Cada cuenta marcada como fondo cuyo dueño no tiene ya una meta de fondo recibe una meta "Fondo de emergencia" unida a
-- esa cuenta (una por persona: la de mayor saldo). Si la cuenta ya tiene otras metas, la nueva queda 'shared' (si fuera
-- 'own' tomaría todo el saldo, también lo apartado para las otras). Se puede correr dos veces sin duplicar.
insert into public.goals (user_id, name, kind, target_cents, is_emergency_fund, account_id, account_mode, account_linked_on)
select distinct on (a.user_id) a.user_id, 'Fondo de emergencia', 'emergency', 0, true, a.id,
  case when exists (select 1 from public.goals g2 where g2.account_id = a.id and g2.archived_at is null and g2.completed_at is null)
       then 'shared' else 'own' end,
  current_date
from public.accounts a
where a.is_emergency_fund and a.archived_at is null
  and not exists (select 1 from public.goals g where g.user_id = a.user_id and g.is_emergency_fund and g.archived_at is null)
order by a.user_id, a.balance_cents desc;
