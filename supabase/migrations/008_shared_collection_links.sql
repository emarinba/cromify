-- Kromly · Migración 008: enlaces públicos cortos de solo lectura (/c/:code) para compartir una colección.
-- Estado: revisada estáticamente, NO ejecutada. Idempotente. Se ejecuta DESPUÉS de 001–007.
--
-- Se apoya en el esquema real:
--   user_albums(user_id, album_id)  → álbum que el usuario sigue; aquí se añade share_code (null = no compartido)
--   user_stickers(user_id, album_id, sticker_id, owned, extras, swapped)
--       owned = «Lo tengo»   extras = repetidos   swapped = «Cambiado» (pendiente de recibir)
--
-- Privacidad:
--   * NO se abre ningún SELECT para anon sobre user_albums / user_stickers: las políticas siguen siendo «solo el propio usuario».
--   * El acceso público es únicamente la función get_shared_collection(code), SECURITY DEFINER, que NO devuelve
--     user_id, email, nombres de intercambios ni nada del propietario: solo el álbum del catálogo y el estado de sus cromos.
--   * Activar / revocar el enlace pasa por set_collection_sharing(), que solo actúa sobre las filas del usuario autenticado.

create extension if not exists pgcrypto;

-- 1. Código corto (8 caracteres base62) -----------------------------------
alter table public.user_albums add column if not exists share_code text;

alter table public.user_albums drop constraint if exists user_albums_share_code_check;
alter table public.user_albums
  add constraint user_albums_share_code_check check (share_code is null or share_code ~ '^[A-Za-z0-9]{8}$');

-- Único (distingue mayúsculas, como base62) y parcial: solo indexa los álbumes compartidos.
create unique index if not exists user_albums_share_code_key
  on public.user_albums (share_code) where share_code is not null;

-- 2. Generador de códigos (interno, no expuesto) ---------------------------
create or replace function public.generate_share_code()
returns text
language plpgsql
volatile
set search_path = public, extensions
as $$
declare
  alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  bytes bytea;
  result text := '';
  b int;
  i int := 0;
begin
  while length(result) < 8 loop
    if i = 0 or i >= length(bytes) then
      bytes := gen_random_bytes(16);
      i := 0;
    end if;
    b := get_byte(bytes, i);
    i := i + 1;
    -- Descarta 248..255 para que los 62 símbolos sean equiprobables (248 = 62 * 4).
    if b < 248 then
      result := result || substr(alphabet, (b % 62) + 1, 1);
    end if;
  end loop;
  return result;
end;
$$;

revoke all on function public.generate_share_code() from public, anon, authenticated;

-- 3. Activar / revocar el enlace (solo el propietario) ---------------------
-- p_enabled = true  → conserva el código si ya existe, o genera uno nuevo; devuelve el código.
-- p_enabled = false → revoca el enlace al instante (share_code = null); devuelve null.
create or replace function public.set_collection_sharing(p_album_id uuid, p_enabled boolean)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  uid uuid := auth.uid();
  current_code text;
  new_code text;
  attempts int := 0;
begin
  if uid is null then
    raise exception 'Debes iniciar sesión para compartir una colección.' using errcode = '28000';
  end if;

  select share_code into current_code
  from public.user_albums
  where user_id = uid and album_id = p_album_id
  for update;

  if not found then
    raise exception 'Asocia el álbum a tus colecciones antes de compartirlo.' using errcode = 'P0002';
  end if;

  if not p_enabled then
    update public.user_albums set share_code = null where user_id = uid and album_id = p_album_id;
    return null;
  end if;

  if current_code is not null then
    return current_code;
  end if;

  loop
    new_code := public.generate_share_code();
    begin
      update public.user_albums set share_code = new_code where user_id = uid and album_id = p_album_id;
      return new_code;
    exception when unique_violation then
      attempts := attempts + 1;
      if attempts >= 10 then
        raise exception 'No se ha podido generar un enlace único. Inténtalo de nuevo.';
      end if;
    end;
  end loop;
end;
$$;

revoke all on function public.set_collection_sharing(uuid, boolean) from public, anon;
grant execute on function public.set_collection_sharing(uuid, boolean) to authenticated;

-- 4. Lectura pública por código --------------------------------------------
-- Devuelve null si el código no existe, está desactivado o el álbum ya no está publicado. Si no, un jsonb:
--   { "shared": true,
--     "album":   { id, title, category, kind, cover_url, publisher, season_year, description },
--     "stickers":[ { "sticker_id", "state", "extras" } ... ] }
-- state: 'owned' (lo tengo) | 'duplicate' (repetido, extras > 0) | 'traded' (cambiado, pendiente de recibir).
-- Los cromos que no aparecen en la lista son «me faltan». El catálogo (secciones, nombres) ya es de lectura pública (006).
create or replace function public.get_shared_collection(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_album uuid;
  result jsonb;
begin
  if p_code is null or p_code !~ '^[A-Za-z0-9]{8}$' then
    return null;
  end if;

  select ua.user_id, ua.album_id into v_user, v_album
  from public.user_albums ua
  join public.albums a on a.id = ua.album_id and a.published = true
  where ua.share_code = p_code;

  if not found then
    return null;
  end if;

  select jsonb_build_object(
    'shared', true,
    'album', jsonb_build_object(
      'id', a.id,
      'title', a.title,
      'category', a.category,
      'kind', a.kind,
      'cover_url', a.cover_url,
      'publisher', a.publisher,
      'season_year', a.season_year,
      'description', a.description
    ),
    'stickers', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'sticker_id', us.sticker_id,
          'state', case
            when us.owned and us.extras > 0 then 'duplicate'
            when us.owned then 'owned'
            when us.extras > 0 then 'duplicate'
            else 'traded'
          end,
          'extras', us.extras
        )
      )
      from public.user_stickers us
      where us.user_id = v_user
        and us.album_id = v_album
        and (us.owned or us.extras > 0 or us.swapped)
    ), '[]'::jsonb)
  )
  into result
  from public.albums a
  where a.id = v_album;

  return result;
end;
$$;

revoke all on function public.get_shared_collection(text) from public;
grant execute on function public.get_shared_collection(text) to anon, authenticated;
