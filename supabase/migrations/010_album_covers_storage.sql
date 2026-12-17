-- =====================================================================
-- Kromly · 010 · Bucket público `album-covers` para las portadas de álbumes
--
-- Las portadas (albums.cover_url) se guardan siempre en Storage propio: se evitan enlaces externos rotos o
-- bloqueados por hotlinking. Lectura pública; escritura, modificación y borrado solo para administradores
-- (public.is_admin(), definido en la migración 002). Complementa a `album-assets` (migración 003), que sigue
-- guardando las fotos de los cromos.
--
-- Rutas: <album_id>/cover-<uuid>.<ext>  (o  new/cover-<uuid>.<ext>  si el álbum aún no existe).
-- Idempotente: se puede ejecutar varias veces.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('album-covers', 'album-covers', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists album_covers_public_read on storage.objects;
create policy album_covers_public_read on storage.objects
  for select to anon, authenticated using (bucket_id = 'album-covers');

drop policy if exists album_covers_admin_insert on storage.objects;
create policy album_covers_admin_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'album-covers' and public.is_admin());

drop policy if exists album_covers_admin_update on storage.objects;
create policy album_covers_admin_update on storage.objects
  for update to authenticated using (bucket_id = 'album-covers' and public.is_admin())
  with check (bucket_id = 'album-covers' and public.is_admin());

drop policy if exists album_covers_admin_delete on storage.objects;
create policy album_covers_admin_delete on storage.objects
  for delete to authenticated using (bucket_id = 'album-covers' and public.is_admin());
