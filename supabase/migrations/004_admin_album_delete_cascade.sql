-- Kromly · Migración 004: borrado completo de álbumes despublicados.
-- Estado: revisada estáticamente, NO ejecutada. Idempotente (se puede aplicar varias veces).
--
-- 1. Garantiza ON DELETE CASCADE en las FKs que apuntan a albums(id) y stickers(id) desde
--    album_sections, stickers, user_albums, user_stickers y user_favorites.
--    (No toca las tablas del modelo nuevo personal_collections / personal_sticker_records,
--    que usan RESTRICT a propósito.)
-- 2. Función admin_album_deletion_impact(): cuenta cromos y usuarios afectados. Es SECURITY DEFINER
--    porque la RLS de user_albums / user_stickers solo deja ver las filas propias, y un admin
--    vería siempre 0 usuarios.
--
-- El borrado de filas ajenas no necesita función: al borrar el álbum (política albums_admin_delete),
-- las cascadas de FK las ejecuta Postgres sin pasar por RLS.

do $$
declare
  r record;
  new_def text;
begin
  for r in
    select c.oid, c.conname, c.conrelid::regclass as tbl, pg_get_constraintdef(c.oid) as def
    from pg_constraint c
    where c.contype = 'f'
      and c.confdeltype <> 'c'
      and c.confrelid in ('public.albums'::regclass, 'public.stickers'::regclass)
      and c.conrelid in (
        'public.album_sections'::regclass,
        'public.stickers'::regclass,
        'public.user_albums'::regclass,
        'public.user_stickers'::regclass,
        'public.user_favorites'::regclass
      )
  loop
    new_def := regexp_replace(r.def, '\s+ON DELETE (RESTRICT|NO ACTION|SET NULL|SET DEFAULT)(\s*\([^)]*\))?', '', 'gi');
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
    execute format('alter table %s add constraint %I %s on delete cascade', r.tbl, r.conname, new_def);
  end loop;
end
$$;

create or replace function public.admin_album_deletion_impact(p_album_id uuid)
returns table (stickers_count bigint, user_albums_count bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return query
    select
      (select count(*) from public.stickers s where s.album_id = p_album_id),
      (select count(distinct u.user_id) from (
         select ua.user_id from public.user_albums ua where ua.album_id = p_album_id
         union
         select us.user_id from public.user_stickers us where us.album_id = p_album_id
       ) u);
end;
$$;

revoke all on function public.admin_album_deletion_impact(uuid) from public, anon;
grant execute on function public.admin_album_deletion_impact(uuid) to authenticated;
