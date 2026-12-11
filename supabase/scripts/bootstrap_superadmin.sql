-- Kromly · Alta controlada de un superadministrador
--
-- USO: solo lo ejecuta quien administra la base de datos, desde el editor SQL
-- de Supabase o con psql, nunca desde la aplicación ni desde la API.
-- No es una migración: no se aplica automáticamente. Ver el documento
-- docs/arquitectura/modelo-datos-usuarios-y-colecciones-personales.md (9.6 y pendiente 8).
--
-- Requisitos previos:
--   - La cuenta ya existe en auth.users y, por tanto, tiene perfil y rol 'user'.
--   - Sustituir el marcador por el UUID de la cuenta antes de ejecutar.
--
-- Este script salta la función grant_admin a propósito: es la única vía para
-- crear un superadministrador. Por eso debe quedar registrado fuera del repositorio
-- de aplicación (por ejemplo, en el registro de cambios de la base de datos).
--
-- Relación con el invariante "siempre existe al menos un superadmin"
-- (migración 20261210120000, sección 8):
--   - Promover una cuenta de 'user' o 'admin' a 'superadmin' AUMENTA el número de
--     superadmins, así que no dispara el bloqueo ni el comprobador del invariante
--     (ambos solo actúan sobre filas que ya eran superadmin).
--   - Este script NO sirve para degradar ni borrar superadmins. Si se reutilizara
--     para ello, aplicarían las reglas de esa migración: exigen aislamiento
--     READ COMMITTED (el predeterminado) y fallan si no queda otro superadmin.
--   - Debe ejecutarse en una transacción con el aislamiento predeterminado.

DO $$
DECLARE
  v_user_text text := '<UUID_DE_LA_CUENTA>';
  v_rows integer;
BEGIN
  -- Impide ejecutar el script sin sustituir el marcador.
  IF v_user_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
    RAISE EXCEPTION 'Sustituye <UUID_DE_LA_CUENTA> por un UUID válido antes de ejecutar este script';
  END IF;

  UPDATE public.user_roles
  SET role = 'superadmin',
      granted_by = NULL,
      granted_at = now()
  WHERE user_id = v_user_text::uuid;

  GET DIAGNOSTICS v_rows = ROW_COUNT;

  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'No se encontró una cuenta con ese UUID en user_roles';
  END IF;
END
$$;
