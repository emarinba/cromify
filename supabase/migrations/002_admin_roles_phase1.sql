-- =====================================================================
-- Kromly · Administración Fase 1 (idempotente, para el SQL Editor)
--
-- Se ejecuta DESPUÉS de 001_initial_schema.sql (mismo proyecto Supabase).
-- NO combinar con las migraciones con marca de tiempo (20261209…, 20261210…).
-- Estado: revisado estáticamente, NO ejecutado.
--
-- Qué hace:
--   1. profiles: añade email, full_name, avatar_url y pasa role a user | admin | superadmin.
--   2. Funciones is_admin() (admin o superadmin) e is_superadmin().
--   3. handle_new_user() rellena email, full_name y avatar_url.
--   4. RLS: el superadmin lee todos los perfiles; el admin lee los suyos.
--   5. Trigger que protege el rol: solo un superadmin puede cambiarlo, solo entre user <-> admin,
--      nunca sobre sí mismo ni sobre otro superadmin. (SQL Editor / service_role no pasan por aquí.)
--   6. albums: añade publisher, season_year y description (metadatos del formulario de admin).
-- =====================================================================

-- 1. profiles ----------------------------------------------------------
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists avatar_url text;

alter table public.profiles drop constraint if exists profiles_role_check;
update public.profiles set role = 'user' where role = 'collector';
alter table public.profiles alter column role set default 'user';
alter table public.profiles
  add constraint profiles_role_check check (role in ('user', 'admin', 'superadmin'));

update public.profiles p
set email = coalesce(p.email, u.email),
    full_name = coalesce(p.full_name, p.display_name, u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
    avatar_url = coalesce(p.avatar_url, u.raw_user_meta_data ->> 'avatar_url')
from auth.users u
where u.id = p.id;

-- 2. Funciones de rol --------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin', 'superadmin')
  );
$$;

create or replace function public.is_superadmin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'superadmin'
  );
$$;

-- 3. Alta de perfil ----------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, display_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- 4. RLS de profiles ---------------------------------------------------
drop policy if exists profiles_select_superadmin on public.profiles;
create policy profiles_select_superadmin on public.profiles
  for select to authenticated using (public.is_superadmin());

drop policy if exists profiles_update_superadmin on public.profiles;
create policy profiles_update_superadmin on public.profiles
  for update to authenticated using (public.is_superadmin()) with check (public.is_superadmin());

-- Columnas editables desde la API. `role` se concede porque el superadmin lo cambia; el trigger
-- de abajo impide que cualquier otra persona (o el propio usuario) lo modifique.
revoke update on public.profiles from authenticated;
grant update (display_name, full_name, avatar_url, role) on public.profiles to authenticated;

-- 5. Protección del rol ------------------------------------------------
create or replace function public.guard_profile_role_change()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.role is not distinct from old.role then
    return new;
  end if;
  -- Sin auth.uid() (SQL Editor, service_role, scripts de bootstrap) se permite.
  if auth.uid() is null then
    return new;
  end if;
  if not public.is_superadmin() then
    raise exception 'Solo un superadmin puede cambiar roles' using errcode = '42501';
  end if;
  if old.id = auth.uid() or old.role = 'superadmin' or new.role = 'superadmin' then
    raise exception 'El rol superadmin no se asigna ni se revoca desde la aplicación' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_role_change on public.profiles;
create trigger profiles_guard_role_change
  before update of role on public.profiles
  for each row execute function public.guard_profile_role_change();

-- 6. albums: metadatos para administración -----------------------------
alter table public.albums add column if not exists publisher text;
alter table public.albums add column if not exists season_year text;
alter table public.albums add column if not exists description text;

-- Alta de superadmin (ejecutar a mano, una vez, con TU correo):
--   update public.profiles set role = 'superadmin' where email = 'tu-correo@ejemplo.com';
