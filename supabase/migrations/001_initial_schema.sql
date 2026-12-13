-- =====================================================================
-- Kromly · Esquema inicial (idempotente, para pegar en el SQL Editor)
--
-- ATENCIÓN: este script es AUTÓNOMO y pensado para un proyecto Supabase NUEVO.
-- Define las tablas public.profiles, albums, album_sections y stickers, que
-- también existen con otra forma en las migraciones con marca de tiempo
-- (20261209…, 20261210…) de esta carpeta. NO ejecutes ambos conjuntos en el
-- mismo proyecto, ni lo pases por `supabase db push` junto a ellas.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'collector' check (role in ('collector', 'admin')),
  created_at timestamptz default now()
);

create table if not exists public.albums (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  category text not null,
  kind text not null,
  cover_url text,
  published boolean not null default true,
  created_at timestamptz default now()
);

create table if not exists public.album_sections (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.albums(id) on delete cascade,
  parent_section_id uuid references public.album_sections(id) on delete cascade,
  title text not null,
  sort_order int not null default 0
);

create table if not exists public.stickers (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.albums(id) on delete cascade,
  section_id uuid references public.album_sections(id) on delete set null,
  code text not null,
  name text,
  variant text,
  image_url text,
  sort_order int not null default 0,
  unique (album_id, code)
);

create table if not exists public.user_albums (
  user_id uuid not null references auth.users(id) on delete cascade,
  album_id uuid not null references public.albums(id) on delete cascade,
  associated_at timestamptz default now(),
  primary key (user_id, album_id)
);

create table if not exists public.user_stickers (
  user_id uuid not null references auth.users(id) on delete cascade,
  album_id uuid not null references public.albums(id) on delete cascade,
  sticker_id uuid not null references public.stickers(id) on delete cascade,
  owned boolean not null default false,
  extras int not null default 0 check (extras >= 0),
  swapped boolean not null default false,
  updated_at timestamptz default now(),
  primary key (user_id, sticker_id)
);

create table if not exists public.user_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  album_id uuid not null references public.albums(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (user_id, album_id)
);

-- ---------------------------------------------------------------------
-- Índices
-- ---------------------------------------------------------------------
create index if not exists album_sections_album_id_idx on public.album_sections (album_id);
create index if not exists album_sections_parent_idx on public.album_sections (parent_section_id);
create index if not exists stickers_album_id_idx on public.stickers (album_id);
create index if not exists stickers_section_id_idx on public.stickers (section_id);
create index if not exists user_albums_user_id_idx on public.user_albums (user_id);
create index if not exists user_albums_album_id_idx on public.user_albums (album_id);
create index if not exists user_stickers_user_id_idx on public.user_stickers (user_id);
create index if not exists user_stickers_album_id_idx on public.user_stickers (album_id);
create index if not exists user_stickers_user_album_idx on public.user_stickers (user_id, album_id);
create index if not exists user_favorites_user_id_idx on public.user_favorites (user_id);
create index if not exists user_favorites_album_id_idx on public.user_favorites (album_id);

-- ---------------------------------------------------------------------
-- Funciones y triggers
-- ---------------------------------------------------------------------

-- ¿El usuario actual es administrador? SECURITY DEFINER para evitar recursión de RLS en profiles.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  );
$$;

-- Crea el perfil al registrarse un usuario.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(coalesce(new.email, ''), '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Perfiles de usuarios que ya existían antes de crear el trigger.
insert into public.profiles (id, display_name)
select u.id, split_part(coalesce(u.email, ''), '@', 1)
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles       enable row level security;
alter table public.albums         enable row level security;
alter table public.album_sections enable row level security;
alter table public.stickers       enable row level security;
alter table public.user_albums    enable row level security;
alter table public.user_stickers  enable row level security;
alter table public.user_favorites enable row level security;

-- profiles: cada usuario solo ve y edita el suyo. El rol NO es editable por el usuario
-- (solo display_name); los administradores se asignan desde el panel SQL / service_role.
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using (auth.uid() = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;

-- albums: lectura pública de publicados; administración solo para admin.
drop policy if exists albums_select_published on public.albums;
create policy albums_select_published on public.albums
  for select to anon, authenticated using (published = true or public.is_admin());

drop policy if exists albums_admin_insert on public.albums;
create policy albums_admin_insert on public.albums
  for insert to authenticated with check (public.is_admin());

drop policy if exists albums_admin_update on public.albums;
create policy albums_admin_update on public.albums
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists albums_admin_delete on public.albums;
create policy albums_admin_delete on public.albums
  for delete to authenticated using (public.is_admin());

-- album_sections: visibles si su álbum está publicado.
drop policy if exists album_sections_select_published on public.album_sections;
create policy album_sections_select_published on public.album_sections
  for select to anon, authenticated using (
    public.is_admin()
    or exists (select 1 from public.albums a where a.id = album_id and a.published = true)
  );

drop policy if exists album_sections_admin_insert on public.album_sections;
create policy album_sections_admin_insert on public.album_sections
  for insert to authenticated with check (public.is_admin());

drop policy if exists album_sections_admin_update on public.album_sections;
create policy album_sections_admin_update on public.album_sections
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists album_sections_admin_delete on public.album_sections;
create policy album_sections_admin_delete on public.album_sections
  for delete to authenticated using (public.is_admin());

-- stickers: visibles si su álbum está publicado.
drop policy if exists stickers_select_published on public.stickers;
create policy stickers_select_published on public.stickers
  for select to anon, authenticated using (
    public.is_admin()
    or exists (select 1 from public.albums a where a.id = album_id and a.published = true)
  );

drop policy if exists stickers_admin_insert on public.stickers;
create policy stickers_admin_insert on public.stickers
  for insert to authenticated with check (public.is_admin());

drop policy if exists stickers_admin_update on public.stickers;
create policy stickers_admin_update on public.stickers
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists stickers_admin_delete on public.stickers;
create policy stickers_admin_delete on public.stickers
  for delete to authenticated using (public.is_admin());

-- Datos personales: solo el propio usuario.
drop policy if exists user_albums_own on public.user_albums;
create policy user_albums_own on public.user_albums
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists user_stickers_own on public.user_stickers;
create policy user_stickers_own on public.user_stickers
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists user_favorites_own on public.user_favorites;
create policy user_favorites_own on public.user_favorites
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- Datos semilla (opcionales; se pueden borrar este bloque entero)
-- ---------------------------------------------------------------------
insert into public.albums (id, slug, title, category, kind, published) values
  ('a0000000-0000-4000-8000-000000000001', 'liga-2024-25', 'Liga 2024-25', 'deportes', 'cromos', true),
  ('a0000000-0000-4000-8000-000000000002', 'dragones-y-magia', 'Dragones y magia', 'series', 'cartas', true)
on conflict (slug) do nothing;

insert into public.album_sections (id, album_id, title, sort_order) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Equipos de Primera', 1),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'Estrellas', 2),
  ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000002', 'Dragones', 1),
  ('b0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000002', 'Hechiceros', 2)
on conflict (id) do nothing;

insert into public.stickers (album_id, section_id, code, name, sort_order)
select 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001',
       'LIG-' || lpad(n::text, 3, '0'), 'Escudo ' || n, n
from generate_series(1, 12) as n
on conflict (album_id, code) do nothing;

insert into public.stickers (album_id, section_id, code, name, sort_order)
select 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002',
       'LIG-' || lpad(n::text, 3, '0'), 'Estrella ' || (n - 12), n
from generate_series(13, 20) as n
on conflict (album_id, code) do nothing;

insert into public.stickers (album_id, section_id, code, name, sort_order)
select 'a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000003',
       'DRA-' || lpad(n::text, 3, '0'), 'Dragón ' || n, n
from generate_series(1, 10) as n
on conflict (album_id, code) do nothing;

insert into public.stickers (album_id, section_id, code, name, sort_order)
select 'a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000004',
       'DRA-' || lpad(n::text, 3, '0'), 'Hechicero ' || (n - 10), n
from generate_series(11, 18) as n
on conflict (album_id, code) do nothing;
