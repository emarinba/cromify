-- Kromly · Migración 006: catálogo público en vivo, colección personal e intercambios persistentes.
-- Estado: revisada estáticamente, NO ejecutada. Idempotente. Se ejecuta DESPUÉS de 001–005.
--
-- Se apoya en el esquema real de 001–005 (el que usa la app):
--   user_albums(user_id, album_id)                      → álbumes que el usuario sigue
--   user_favorites(user_id, album_id)                   → favoritos (no hay is_favorite en user_albums)
--   user_stickers(user_id, album_id, sticker_id, owned, extras, swapped)
--       owned   = «Lo tengo»      extras = repetidos      swapped = «Cambiado» (pendiente de recibir)
-- Esta migración añade user_trades y user_stickers.trade_id: a qué intercambio pertenece cada cromo «Cambiado».
-- No se crean columnas status / quantity / duplicate_count: serían un duplicado de owned / extras / swapped.

create extension if not exists pgcrypto;

-- 1. Lectura pública del catálogo publicado -----------------------------
-- Visitantes (anon) y usuarios ven álbumes publicados y, solo de ellos, sus secciones y cromos.
alter table public.albums         enable row level security;
alter table public.album_sections enable row level security;
alter table public.stickers       enable row level security;

drop policy if exists albums_select_published on public.albums;
create policy albums_select_published on public.albums
  for select to anon, authenticated using (published = true or public.is_admin());

drop policy if exists album_sections_select_published on public.album_sections;
create policy album_sections_select_published on public.album_sections
  for select to anon, authenticated using (
    public.is_admin()
    or exists (select 1 from public.albums a where a.id = album_id and a.published = true)
  );

drop policy if exists stickers_select_published on public.stickers;
create policy stickers_select_published on public.stickers
  for select to anon, authenticated using (
    public.is_admin()
    or exists (select 1 from public.albums a where a.id = album_id and a.published = true)
  );

grant select on public.albums, public.album_sections, public.stickers to anon, authenticated;

-- 2. Intercambios (user_trades) ------------------------------------------
create table if not exists public.user_trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  album_id uuid not null references public.albums(id) on delete cascade,
  name text not null,
  color text not null default '#F97316',
  created_at timestamptz not null default now()
);

alter table public.user_trades drop constraint if exists user_trades_name_check;
alter table public.user_trades
  add constraint user_trades_name_check check (char_length(btrim(name)) between 1 and 60);
alter table public.user_trades drop constraint if exists user_trades_color_check;
alter table public.user_trades
  add constraint user_trades_color_check check (color ~ '^#[0-9A-Fa-f]{6}$');

-- Un nombre por álbum y usuario (sin distinguir mayúsculas), como exige la app.
create unique index if not exists user_trades_name_unique_idx
  on public.user_trades (user_id, album_id, lower(btrim(name)));
create index if not exists user_trades_user_album_idx on public.user_trades (user_id, album_id);

-- 3. Vínculo cromo → intercambio -----------------------------------------
alter table public.user_stickers add column if not exists trade_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'user_stickers_trade_id_fkey' and conrelid = 'public.user_stickers'::regclass
  ) then
    alter table public.user_stickers
      add constraint user_stickers_trade_id_fkey
      foreign key (trade_id) references public.user_trades(id) on delete set null;
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'user_stickers_trade_requires_swapped_check' and conrelid = 'public.user_stickers'::regclass
  ) then
    alter table public.user_stickers
      add constraint user_stickers_trade_requires_swapped_check check (trade_id is null or swapped) not valid;
  end if;
end $$;

create index if not exists user_stickers_trade_idx on public.user_stickers (trade_id) where trade_id is not null;
-- Carga rápida de los cromos de un álbum de 600+ cromos (ya existe en 001; se reafirma).
create index if not exists user_stickers_user_album_idx on public.user_stickers (user_id, album_id);
create index if not exists user_albums_user_id_idx on public.user_albums (user_id);
create index if not exists user_favorites_user_id_idx on public.user_favorites (user_id);

-- 4. RLS de los datos personales -----------------------------------------
alter table public.user_albums    enable row level security;
alter table public.user_stickers  enable row level security;
alter table public.user_favorites enable row level security;
alter table public.user_trades    enable row level security;

drop policy if exists user_albums_own on public.user_albums;
create policy user_albums_own on public.user_albums
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists user_favorites_own on public.user_favorites;
create policy user_favorites_own on public.user_favorites
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists user_trades_own on public.user_trades;
create policy user_trades_own on public.user_trades
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Un cromo solo puede apuntar a un intercambio propio y del mismo álbum.
drop policy if exists user_stickers_own on public.user_stickers;
create policy user_stickers_own on public.user_stickers
  for all to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      trade_id is null
      or exists (
        select 1 from public.user_trades t
        where t.id = trade_id and t.user_id = auth.uid() and t.album_id = user_stickers.album_id
      )
    )
  );

grant select, insert, update, delete on public.user_albums, public.user_stickers, public.user_favorites, public.user_trades
  to authenticated;
revoke all on public.user_albums, public.user_stickers, public.user_favorites, public.user_trades from anon;
