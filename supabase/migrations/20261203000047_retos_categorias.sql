-- Retos por categoría (decidido por Jonathan el 3 dic 2026). Solo agrega: una columna y una función nueva.
-- En el Cierre de mes se invita a un reto. Si la persona se pasó en una categoría ("Comida y ocio"), se ofrece un reto de
-- esa categoría. Las categorías son de cada persona (las puede renombrar), así que el reto guarda PALABRAS que se buscan
-- en el nombre de la categoría ("comida", "delivery", "restaurante"). Vacío = el reto sirve para cualquiera.
alter table public.challenges add column if not exists categories text[] not null default '{}'
  check (cardinality(categories) <= 8);

-- Lo que el usuario ve: solo las palabras de los retos que ya puede ver con `challenge_list()` (mismo filtro).
-- Función aparte para no tocar `challenge_list()` (cambiar su forma obligaría a borrarla y crearla de nuevo).
create or replace function public.challenge_categories() returns table (challenge_id uuid, categories text[])
language sql stable security definer set search_path = public as $$
  select c.id, c.categories
    from public.challenges c
   where auth.uid() is not null and c.status = 'published' and cardinality(c.categories) > 0
     and (public.challenge_visible(c.id, auth.uid())
          or exists (select 1 from public.challenge_members m where m.challenge_id = c.id and m.user_id = auth.uid()));
$$;
revoke all on function public.challenge_categories() from public, anon;
grant execute on function public.challenge_categories() to authenticated;
