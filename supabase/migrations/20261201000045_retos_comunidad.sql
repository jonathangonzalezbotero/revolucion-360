-- Retos de la comunidad (1 dic 2026): cuántas personas participan en un reto con fecha fija, SOLO como número.
-- SOLO AGREGA: una función nueva. No toca tablas ni filas. Nunca devuelve quién: si hay menos de 10 personas devuelve 0
-- (con pocas personas el número podría señalar a alguien). Solo retos publicados con fecha fija que la persona puede ver.
-- Depende de 20261125000037_retos.sql (challenges, challenge_members, challenge_visible).
create or replace function public.challenge_community() returns table (challenge_id uuid, people int)
language sql stable security definer set search_path = public as $$
  select c.id,
         case when coalesce(n.n, 0) >= 10 then n.n else 0 end
    from public.challenges c
    left join lateral (
      select count(distinct m.user_id)::int as n
        from public.challenge_members m
       where m.challenge_id = c.id and m.status in ('active', 'done')
    ) n on true
   where auth.uid() is not null and c.status = 'published' and c.starts_on is not null
     and public.challenge_visible(c.id, auth.uid());
$$;
revoke execute on function public.challenge_community() from public, anon;
grant execute on function public.challenge_community() to authenticated;
