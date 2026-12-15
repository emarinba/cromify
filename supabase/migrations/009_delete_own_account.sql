-- Kromly · Migración 009: eliminación de la propia cuenta (RPC public.delete_own_account).
-- Estado: revisada estáticamente, NO ejecutada. Idempotente. Se ejecuta DESPUÉS de 001–008.
--
-- Qué borra el DELETE sobre auth.users, por ON DELETE CASCADE (revisado en 001–008):
--   profiles, user_albums (incluye el share_code: los enlaces compartidos dejan de funcionar al instante),
--   user_stickers, user_favorites, user_trades y, si existe el esquema de identidad, profiles(user_id) y user_roles.
-- Sin cascade:
--   collection_requests.user_id es ON DELETE SET NULL: se borran explícitamente las sugerencias del usuario
--   para no conservar texto escrito por él.
--   user_roles.granted_by es SET NULL: solo desvincula a quien concedió el rol; no es dato del usuario borrado.

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  delete from public.collection_requests where user_id = uid;

  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_own_account() from public;
revoke all on function public.delete_own_account() from anon;
grant execute on function public.delete_own_account() to authenticated;
