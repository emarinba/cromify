-- Kromly · Migración 005: identidad de usuario (nick opcional, nombre, ciudad, bio, avatar).
-- Estado: revisada estáticamente, NO ejecutada. Idempotente. Se ejecuta DESPUÉS de 001–004.
--
-- Regla de identidad que aplica la app: @username > full_name > email.
-- avatar_url guarda una URL (foto de Google), `preset:<id>` (emblema prediseñado) o NULL (iniciales).

-- 1. Columnas ----------------------------------------------------------
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists city text;
alter table public.profiles add column if not exists bio text;

-- Formato del nick (3-20, minúsculas, números y _) y límites de longitud.
alter table public.profiles drop constraint if exists profiles_username_format_check;
alter table public.profiles
  add constraint profiles_username_format_check check (username is null or username ~ '^[a-z0-9_]{3,20}$') not valid;
alter table public.profiles drop constraint if exists profiles_text_length_check;
alter table public.profiles
  add constraint profiles_text_length_check
  check (char_length(coalesce(full_name, '')) <= 60 and char_length(coalesce(city, '')) <= 60 and char_length(coalesce(bio, '')) <= 280) not valid;

create unique index if not exists profiles_username_lower_idx on public.profiles (lower(username)) where username is not null;

-- Rellena el email de perfiles antiguos.
update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id and p.email is null;

-- 2. Alta de perfil ----------------------------------------------------
-- Email siempre desde NEW.email. Nombre y foto solo si el proveedor los trae (Google); un registro solo con
-- email deja full_name, username y avatar_url en NULL (la app muestra el email). No pisa valores ya editados.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), '');
  v_avatar text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture', '')), '');
begin
  insert into public.profiles (id, email, full_name, display_name, avatar_url)
  values (new.id, new.email, v_name, v_name, v_avatar)
  on conflict (id) do update
    set email = coalesce(excluded.email, public.profiles.email),
        full_name = coalesce(public.profiles.full_name, excluded.full_name),
        avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. Disponibilidad del nick -------------------------------------------
create or replace function public.check_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    auth.uid() is not null
    and lower(btrim(coalesce(p_username, ''))) ~ '^[a-z0-9_]{3,20}$'
    and not exists (
      select 1 from public.profiles p
      where lower(p.username) = lower(btrim(p_username)) and p.id is distinct from auth.uid()
    );
$$;

revoke all on function public.check_username_available(text) from public, anon;
grant execute on function public.check_username_available(text) to authenticated;

-- 4. RLS y permisos ----------------------------------------------------
-- Cada usuario lee y actualiza SOLO su fila (políticas de 001; se reafirman). El rol sigue protegido por su trigger.
alter table public.profiles enable row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using (auth.uid() = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Columnas editables (suma a las de 002: display_name, full_name, avatar_url, role).
grant update (username, full_name, avatar_url, city, bio) on public.profiles to authenticated;

-- Datos públicos básicos: vista sin email, rol ni bio. Se ejecuta con los permisos de su propietario
-- (salta la RLS de profiles) pero solo expone estas columnas.
create or replace view public.public_profiles as
  select id, username, full_name, avatar_url, city from public.profiles;

revoke all on public.public_profiles from public, anon;
grant select on public.public_profiles to authenticated;
