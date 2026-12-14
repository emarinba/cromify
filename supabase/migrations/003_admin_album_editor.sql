-- =====================================================================
-- Kromly · Administración, Bloque A del editor de álbumes (idempotente)
--
-- Se ejecuta DESPUÉS de 001_initial_schema.sql y 002_admin_roles_phase1.sql.
-- Estado: revisado estáticamente, NO ejecutado.
--
-- 1. Todo álbum nace como borrador: default false + trigger que fuerza published = false en los INSERT
--    hechos desde la API (con auth.uid()). Publicar es siempre un UPDATE explícito.
-- 2. Bucket público de Storage `album-assets` (portadas y fotos de cromos): lectura pública,
--    escritura/borrado solo para admin y superadmin.
-- =====================================================================

alter table public.albums alter column published set default false;

create or replace function public.force_album_draft()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  -- SQL Editor / service_role (sin auth.uid()) pueden sembrar datos ya publicados.
  if auth.uid() is not null then
    new.published := false;
  end if;
  return new;
end;
$$;

drop trigger if exists albums_force_draft on public.albums;
create trigger albums_force_draft
  before insert on public.albums
  for each row execute function public.force_album_draft();

-- Storage ---------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('album-assets', 'album-assets', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists album_assets_public_read on storage.objects;
create policy album_assets_public_read on storage.objects
  for select to anon, authenticated using (bucket_id = 'album-assets');

drop policy if exists album_assets_admin_insert on storage.objects;
create policy album_assets_admin_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'album-assets' and public.is_admin());

drop policy if exists album_assets_admin_update on storage.objects;
create policy album_assets_admin_update on storage.objects
  for update to authenticated using (bucket_id = 'album-assets' and public.is_admin())
  with check (bucket_id = 'album-assets' and public.is_admin());

drop policy if exists album_assets_admin_delete on storage.objects;
create policy album_assets_admin_delete on storage.objects
  for delete to authenticated using (bucket_id = 'album-assets' and public.is_admin());
