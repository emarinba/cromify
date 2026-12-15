-- Kromly · Migración 007: buzón de sugerencias de nuevas colecciones.
-- Estado: revisada estáticamente, NO ejecutada. Idempotente. Se ejecuta DESPUÉS de 001–006
-- (usa public.is_admin() de la 002, el mismo helper de rol que 003, 004 y 006).
--
-- Cualquiera (visitante o usuario) puede ENVIAR una sugerencia; solo los administradores pueden leerlas,
-- cambiar su estado o borrarlas.

create extension if not exists pgcrypto;

create table if not exists public.collection_requests (
  id uuid primary key default gen_random_uuid(),
  suggestion text not null,
  user_id uuid references auth.users(id) on delete set null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

alter table public.collection_requests drop constraint if exists collection_requests_suggestion_check;
alter table public.collection_requests
  add constraint collection_requests_suggestion_check check (char_length(btrim(suggestion)) between 3 and 500);
alter table public.collection_requests drop constraint if exists collection_requests_status_check;
alter table public.collection_requests
  add constraint collection_requests_status_check check (status in ('pending', 'added', 'dismissed'));

create index if not exists collection_requests_created_at_idx on public.collection_requests (created_at desc);
create index if not exists collection_requests_status_idx on public.collection_requests (status);

alter table public.collection_requests enable row level security;

-- INSERT abierto a anon y authenticated. Siempre entra como pendiente, y el autor solo puede ser
-- null (visitante) o el propio usuario: nadie puede suplantar a otro ni autoasignarse un estado.
drop policy if exists collection_requests_insert_any on public.collection_requests;
create policy collection_requests_insert_any on public.collection_requests
  for insert to anon, authenticated
  with check (status = 'pending' and (user_id is null or user_id = auth.uid()));

-- SELECT / UPDATE / DELETE: solo administradores.
drop policy if exists collection_requests_select_admin on public.collection_requests;
create policy collection_requests_select_admin on public.collection_requests
  for select to authenticated using (public.is_admin());

drop policy if exists collection_requests_update_admin on public.collection_requests;
create policy collection_requests_update_admin on public.collection_requests
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists collection_requests_delete_admin on public.collection_requests;
create policy collection_requests_delete_admin on public.collection_requests
  for delete to authenticated using (public.is_admin());

revoke all on public.collection_requests from anon, authenticated;
grant insert on public.collection_requests to anon, authenticated;
grant select, update, delete on public.collection_requests to authenticated;
