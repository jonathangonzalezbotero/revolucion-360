-- Hitos y Colchón de metas con cuenta propia.
-- Una meta `own` no tiene aportes (goal_entries): su avance es el saldo de su cuenta. award_points('goal_milestone') y la insignia 'shield'
-- sumaban solo aportes, así que esas metas nunca daban nada. Ahora, si la meta es `own` con cuenta, cuenta greatest(0, saldo) de esa cuenta
-- (del mismo usuario). Todo lo demás queda igual que en 20261125000037_retos.sql (últimas definiciones de ambas funciones).

create or replace function public.award_points(p_kind text, p_ref text) returns int
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cfg jsonb := coalesce((select value from public.app_config where key = 'points'), '{}'::jsonb);
  pts int := coalesce((cfg ->> p_kind)::int, 0);
  ok boolean := false;
  month_cap int;
  g_id text;
  g_pct int;
begin
  -- Retos: el premio de terminar lo pone el reto (no la configuración).
  if p_kind = 'challenge_done' then
    pts := coalesce((select c.points from public.challenge_members m join public.challenges c on c.id = m.challenge_id
                      where m.user_id = uid and m.id::text = p_ref and m.status = 'done'), 0);
  elsif p_kind = 'challenge_day' then
    pts := least(pts, 5);                 -- tope aunque alguien suba el valor en la configuración
  end if;
  if uid is null or pts <= 0 then return 0; end if;
  if coalesce((select (value)::text from public.app_config where key = 'gamification_enabled'), 'true') = 'false' then return 0; end if;

  if p_kind = 'lesson' then
    ok := exists (select 1 from public.lesson_progress where user_id = uid and lesson_id::text = p_ref);
    pts := coalesce((select points from public.lessons where id::text = p_ref), pts);
  elsif p_kind = 'course' then
    ok := not exists (select 1 from public.lessons l where l.course_id::text = p_ref
            and not exists (select 1 from public.lesson_progress lp where lp.user_id = uid and lp.lesson_id = l.id))
          and exists (select 1 from public.lessons l where l.course_id::text = p_ref);
  elsif p_kind = 'closure' then           -- ref = 'YYYY-MM'
    ok := exists (select 1 from public.month_closures where user_id = uid and (year::text || '-' || lpad(month::text, 2, '0')) = p_ref);
  elsif p_kind = 'debt_paid' then
    ok := exists (select 1 from public.debts where user_id = uid and id::text = p_ref and closed_at is not null and start_balance_cents > 0);
    month_cap := 2;
  elsif p_kind = 'goal_done' then
    ok := exists (select 1 from public.goals where user_id = uid and id::text = p_ref and completed_at is not null);
    month_cap := 2;
  elsif p_kind = 'goal_contrib' then      -- ref = id del aporte; máximo uno por día
    ok := exists (select 1 from public.goal_entries where user_id = uid and id::text = p_ref and amount_cents > 0)
          and not exists (select 1 from public.point_events where user_id = uid and kind = 'goal_contrib' and at::date = now()::date);
  elsif p_kind = 'week_active' then       -- ref = lunes de la semana
    ok := exists (select 1 from public.activity_weeks where user_id = uid and week_start::text = p_ref and not wildcard);
  elsif p_kind = 'first_step' then        -- ref = clave del primer paso
    ok := p_ref in ('plan','cuenta','gasto','clase');
  elsif p_kind = 'goal_milestone' then    -- ref = '<id de la meta>:<25|50|75|100>'; lo ahorrado llegó a ese % del monto
    g_id := split_part(p_ref, ':', 1);
    g_pct := case split_part(p_ref, ':', 2) when '25' then 25 when '50' then 50 when '75' then 75 when '100' then 100 else null end;
    ok := g_pct is not null and p_ref = g_id || ':' || g_pct::text and exists (
      select 1 from public.goals g
       where g.user_id = uid and g.id::text = g_id and g.archived_at is null and g.target_cents > 0
         and (case when g.account_mode = 'own' and g.account_id is not null
                then coalesce((select greatest(0, a.balance_cents) from public.accounts a where a.id = g.account_id and a.user_id = uid), 0)
                else coalesce((select sum(e.amount_cents) from public.goal_entries e where e.goal_id = g.id), 0) end) * 100 >= g.target_cents * g_pct);
    month_cap := 8;
  elsif p_kind = 'goal_used' then         -- ref = id de la meta; usó la plata para lo que era (una vez por meta)
    ok := exists (select 1 from public.goal_entries e join public.goals g on g.id = e.goal_id
                   where e.user_id = uid and g.id::text = p_ref and g.archived_at is null and e.amount_cents < 0);
    month_cap := 2;
  elsif p_kind = 'goal_leftover' then     -- ref = 'YYYY-MM'; mandó lo que le sobró de ese mes a una meta
    ok := exists (select 1 from public.goal_leftovers where user_id = uid and goal_id is not null and amount_cents > 0
                   and (year::text || '-' || lpad(month::text, 2, '0')) = p_ref);
    month_cap := 1;
  elsif p_kind = 'challenge_day' then     -- ref = '<id del intento>:<clave>'; un día (clase, cierre) cumplido de un reto; uno al día
    ok := exists (select 1 from public.challenge_marks k where k.user_id = uid and k.state in ('yes','auto')
                   and k.member_id::text || ':' || k.key = p_ref)
          and not exists (select 1 from public.point_events where user_id = uid and kind = 'challenge_day' and at::date = now()::date);
  elsif p_kind = 'challenge_done' then    -- ref = id del intento; lo terminó (estado 'done', que solo pone challenge_try_finish) y se recuenta
    ok := exists (select 1 from public.challenge_members m join public.challenges c on c.id = m.challenge_id
                   where m.user_id = uid and m.id::text = p_ref and m.status = 'done' and public.challenge_progress(m.id) >= c.target);
    month_cap := 6;
  end if;
  if not ok then return 0; end if;
  if month_cap is not null and (select count(*) from public.point_events
       where user_id = uid and kind = p_kind and at >= date_trunc('month', now())) >= month_cap then
    return 0;
  end if;

  insert into public.point_events (user_id, kind, ref, points) values (uid, p_kind, p_ref, pts)
  on conflict (user_id, kind, ref) do nothing;
  if not found then return 0; end if;
  return pts;
end $$;

create or replace function public.award_badge(p_badge text) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); ok boolean := false;
begin
  if uid is null then return false; end if;
  ok := case p_badge
    when 'play' then exists (select 1 from public.lesson_progress where user_id = uid)
    when 'grid' then exists (select 1 from public.profiles where id = uid and onboarding_step = 'done') and exists (select 1 from public.plan_lines where user_id = uid)
    when 'check' then exists (select 1 from public.month_closures where user_id = uid)
    when 'flame' then (select count(*) from public.month_closures where user_id = uid) >= 3
    when 'unlock' then exists (select 1 from public.debts where user_id = uid and closed_at is not null)
    when 'shield' then (
      select greatest(
        coalesce((select sum(case when g.account_mode = 'own' and g.account_id is not null
                                   then coalesce((select greatest(0, a.balance_cents) from public.accounts a where a.id = g.account_id and a.user_id = uid), 0)
                                   else coalesce((select sum(ge.amount_cents) from public.goal_entries ge where ge.goal_id = g.id), 0) end)
                    from public.goals g where g.user_id = uid and g.is_emergency_fund and g.archived_at is null), 0),
        coalesce((select sum(a.balance_cents) from public.accounts a where a.user_id = uid and a.is_emergency_fund and a.archived_at is null), 0))
      >= nullif((select coalesce(sum(pc.amount_cents), 0) from public.plan_cells pc join public.plan_lines pl on pl.id = pc.line_id join public.categories c on c.id = pl.category_id
                  where pl.user_id = uid and c.is_basic and pl.archived_at is null and pl.year = extract(year from now())::int and pc.month = extract(month from now())::int), 0))
    when 'flag' then exists (select 1 from public.goals where user_id = uid and completed_at is not null)
    when 'cap' then exists (select 1 from public.point_events where user_id = uid and kind = 'course')
    when 'sprout' then exists (select 1 from public.assets where user_id = uid)
    when 'star' then (select count(*) from public.month_closures where user_id = uid) >= 12
    else false end;
  if not ok and p_badge like 'reto:%' then
    ok := exists (select 1 from public.challenge_members m join public.challenges c on c.id = m.challenge_id
                   where m.user_id = uid and 'reto:' || c.id::text = p_badge and c.badge_name is not null
                     and m.status = 'done' and public.challenge_progress(m.id) >= c.target);
  end if;
  if not ok then return false; end if;
  insert into public.user_badges (user_id, badge) values (uid, p_badge) on conflict do nothing;
  return found;
end $$;
