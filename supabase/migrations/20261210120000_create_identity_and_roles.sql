-- Kromly · Migración 4: Identidad, perfiles y roles de tres niveles
-- Referencias:
--   - docs/arquitectura/modelo-datos-usuarios-y-colecciones-personales.md (secciones 2.2, 2.3, 4, 9 y 9.8)
--   - supabase/migrations/20261210100300_add_catalog_updated_at_triggers.sql (función set_updated_at)
--
-- Estado: revisada estáticamente. NO se ha ejecutado contra ninguna base de datos.
--
-- Alcance de esta migración:
--   - Tipo user_role ('user', 'admin', 'superadmin').
--   - Tablas profiles y user_roles (exactamente un rol por cuenta).
--   - Rol propietario dedicado (kromly_definer) para funciones SECURITY DEFINER,
--     sin superusuario ni BYPASSRLS. Se verifica siempre, exista o no el rol.
--   - Esquema private con funciones auxiliares de RLS (no expuesto en la API).
--   - Alta automática de perfil y rol 'user' al registrar una cuenta en auth.users.
--   - Funciones grant_admin y revoke_admin (solo superadmin).
--   - Invariante: siempre existe al menos un superadmin, protegido frente a
--     operaciones concurrentes (ver "Garantía y límites del invariante").
--   - RLS y permisos mínimos en profiles y user_roles.
--
-- Fuera de esta migración (ver comentarios al final):
--   - Alta de superadministradores: se hace con scripts SQL controlados
--     (supabase/scripts/bootstrap_superadmin.sql), nunca desde la API.
--   - Políticas RLS del catálogo: pendientes de su migración correspondiente.
--
-- Garantía y límites del invariante "siempre existe al menos un superadmin":
--   Mecanismo: toda operación que puede REDUCIR el número de superadmins (UPDATE
--   OF role o DELETE sobre una fila con role = 'superadmin') toma, en un trigger
--   BEFORE, un mismo bloqueo consultivo de transacción. Quien lo tiene es el único
--   con cambios sin confirmar sobre superadmins. El comprobador diferido cuenta al
--   cierre de la transacción, con ese bloqueo aún tomado y un snapshot nuevo, de
--   modo que ve lo que otras transacciones ya confirmaron.
--   Requisito que se EXIGE, no se supone: la transacción debe ejecutarse en
--   READ COMMITTED. Bajo REPEATABLE READ o SERIALIZABLE el recuento usaría un
--   snapshot anterior a confirmaciones ajenas y no sería fiable, así que el trigger
--   BEFORE rechaza esas operaciones con un error explícito.
--   Límites conocidos (no se simula seguridad donde no la hay):
--     a) No protege frente a quien desactive triggers (ALTER TABLE ... DISABLE
--        TRIGGER, session_replication_role = replica) ni frente a TRUNCATE: son
--        operaciones reservadas a roles privilegiados.
--     b) Si dos transacciones modifican varias filas en distinto orden, puede
--        producirse un interbloqueo; PostgreSQL aborta una de ellas.
--     c) En una base sin ningún superadmin, borrar un superadmin ya no es posible
--        (no hay filas con ese rol), pero la primera alta debe hacerse con el script.
--     d) El comprobador es VOLATILE a propósito. No debe cambiarse a STABLE, porque
--        reutilizaría el snapshot de la sentencia que lo dispara.

-- ============================================================================
-- 1. Tipo de rol
-- ============================================================================

CREATE TYPE user_role AS ENUM (
  'user',
  'admin',
  'superadmin'
);

-- ============================================================================
-- 2. Rol propietario de funciones SECURITY DEFINER
-- ============================================================================
-- Propietario dedicado, sin inicio de sesión, sin superusuario y sin BYPASSRLS.
-- Como no tiene BYPASSRLS, las políticas de las tablas que toca deben concederle
-- acceso explícito (sección 9.8, punto 3). Ese mecanismo queda pendiente de
-- validación en un entorno aislado de Supabase: ver el bloque final de esta migración.
--
-- El bloque SIEMPRE verifica los atributos del rol. Si el rol ya existía con
-- atributos inseguros, la migración se detiene: no se corrige en silencio un rol
-- ajeno a esta migración.

DO $$
DECLARE
  v_attrs record;
  v_unsafe text[] := ARRAY[]::text[];
  v_members text;
  v_memberships text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kromly_definer') THEN
    CREATE ROLE kromly_definer
      NOLOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS
      NOCREATEROLE NOCREATEDB NOREPLICATION;
  END IF;

  SELECT r.rolcanlogin, r.rolinherit, r.rolsuper, r.rolbypassrls,
         r.rolcreaterole, r.rolcreatedb, r.rolreplication
  INTO v_attrs
  FROM pg_roles AS r
  WHERE r.rolname = 'kromly_definer';

  IF v_attrs.rolcanlogin THEN v_unsafe := v_unsafe || 'LOGIN'; END IF;
  IF v_attrs.rolinherit THEN v_unsafe := v_unsafe || 'INHERIT'; END IF;
  IF v_attrs.rolsuper THEN v_unsafe := v_unsafe || 'SUPERUSER'; END IF;
  IF v_attrs.rolbypassrls THEN v_unsafe := v_unsafe || 'BYPASSRLS'; END IF;
  IF v_attrs.rolcreaterole THEN v_unsafe := v_unsafe || 'CREATEROLE'; END IF;
  IF v_attrs.rolcreatedb THEN v_unsafe := v_unsafe || 'CREATEDB'; END IF;
  IF v_attrs.rolreplication THEN v_unsafe := v_unsafe || 'REPLICATION'; END IF;

  IF cardinality(v_unsafe) > 0 THEN
    RAISE EXCEPTION
      'El rol kromly_definer existe con atributos no seguros: %. Se esperaba NOLOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB NOREPLICATION. Corrígelo manualmente o usa otro nombre; la migración se detiene.',
      array_to_string(v_unsafe, ', ');
  END IF;

  -- Ningún otro rol puede ser miembro de kromly_definer: cualquier miembro podría
  -- hacer SET ROLE y usar las políticas de acceso total del propietario.
  -- Se excluye al rol que ejecuta la migración (en PostgreSQL 16+ el creador de un
  -- rol recibe automáticamente una membresía con ADMIN OPTION).
  SELECT string_agg(m.rolname, ', ')
  INTO v_members
  FROM pg_auth_members AS am
  JOIN pg_roles AS g ON g.oid = am.roleid
  JOIN pg_roles AS m ON m.oid = am.member
  WHERE g.rolname = 'kromly_definer'
    AND m.rolname <> current_user;

  IF v_members IS NOT NULL THEN
    RAISE EXCEPTION
      'El rol kromly_definer ya tiene miembros: %. Ningún rol de la API debe poder asumirlo; la migración se detiene.',
      v_members;
  END IF;

  -- kromly_definer no debe pertenecer a ningún otro rol.
  SELECT string_agg(g.rolname, ', ')
  INTO v_memberships
  FROM pg_auth_members AS am
  JOIN pg_roles AS g ON g.oid = am.roleid
  JOIN pg_roles AS m ON m.oid = am.member
  WHERE m.rolname = 'kromly_definer';

  IF v_memberships IS NOT NULL THEN
    RAISE EXCEPTION
      'El rol kromly_definer pertenece a otros roles: %. Debe ser un rol aislado; la migración se detiene.',
      v_memberships;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO kromly_definer;
-- Las políticas RLS llaman a auth.uid(), así que el propietario también necesita
-- uso del esquema auth. No se le concede nada más sobre ese esquema.
GRANT USAGE ON SCHEMA auth TO kromly_definer;

-- ============================================================================
-- 3. Esquema privado para funciones auxiliares de RLS
-- ============================================================================
-- Las funciones de este esquema no se exponen como RPC: el esquema private no
-- figura entre los esquemas expuestos por la API de Supabase.

CREATE SCHEMA IF NOT EXISTS private;

REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, kromly_definer;

-- ============================================================================
-- 4. Tablas
-- ============================================================================

CREATE TABLE profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Sin columna de rol: un rol en el perfil obligaría a proteger una columna
  -- dentro de una tabla que el propio usuario actualiza (documento, 2.2).
  CONSTRAINT profiles_display_name_not_empty CHECK (
    display_name IS NULL OR char_length(trim(display_name)) > 0
  )
);

CREATE TABLE user_roles (
  -- La PK garantiza exactamente un rol efectivo por cuenta.
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL DEFAULT 'user',
  -- NULL para el alta inicial automática y para altas por script.
  granted_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  granted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_user_roles_role ON user_roles (role);

-- ============================================================================
-- 5. updated_at de profiles (trigger del servidor, nunca escrito por el cliente)
-- ============================================================================

CREATE TRIGGER trg_profiles_set_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 6. Funciones auxiliares de RLS (esquema private)
-- ============================================================================
-- Leen user_roles como propietario (SECURITY DEFINER) con search_path vacío.
-- Solo devuelven información sobre el propio llamador (auth.uid()).
-- La propiedad se transfiere a kromly_definer en la sección 10.

CREATE OR REPLACE FUNCTION private.current_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT ur.role
  FROM public.user_roles AS ur
  WHERE ur.user_id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(private.current_user_role() IN ('admin', 'superadmin'), false)
$$;

CREATE OR REPLACE FUNCTION private.is_superadmin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(private.current_user_role() = 'superadmin', false)
$$;

-- EXECUTE: solo usuarios autenticados (las políticas RLS las evalúan con los
-- privilegios del llamador). Supabase concede EXECUTE por defecto a anon y
-- authenticated sobre funciones nuevas; por eso se revoca de forma explícita y
-- no solo de PUBLIC.
REVOKE ALL ON FUNCTION private.current_user_role() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.is_superadmin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_superadmin() TO authenticated;

-- ============================================================================
-- 7. Alta automática de cuenta: perfil y rol 'user'
-- ============================================================================
-- El rol inicial lo fija el trigger; el cliente no puede elegirlo.
-- ON CONFLICT evita fallos si la fila ya existe por un reintento.

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user')
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Función de trigger: ningún rol de la API la necesita. PostgreSQL no comprueba
-- EXECUTE al disparar un trigger (solo al crearlo). Supuesto de revisión estática,
-- a confirmar en un entorno aislado.
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- ============================================================================
-- 8. Invariante: siempre existe al menos un superadmin
-- ============================================================================
-- Ver "Garantía y límites del invariante" en la cabecera.
-- Solo las filas con role = 'superadmin' pueden reducir el número de superadmins;
-- por eso ambos triggers llevan WHEN (OLD.role = 'superadmin'). Las altas,
-- promociones y los cambios entre user y admin no toman el bloqueo.

-- 8.1. Bloqueo común y exigencia de READ COMMITTED (trigger BEFORE).
-- Es SECURITY DEFINER para que el bloqueo y la comprobación no dependan de los
-- privilegios de quien dispara el trigger (por ejemplo, un borrado en cascada
-- desde auth.users).
CREATE OR REPLACE FUNCTION public.lock_superadmin_invariant()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION
      'Modificar o borrar un superadministrador exige aislamiento READ COMMITTED (actual: %)',
      current_setting('transaction_isolation')
      USING ERRCODE = 'invalid_transaction_state';
  END IF;

  -- Clave bigint única para todas las operaciones que pueden reducir superadmins.
  -- El catálogo usa la forma de dos int4 en pg_advisory_xact_lock, que es otro
  -- espacio de claves: no hay colisión.
  PERFORM pg_advisory_xact_lock(
    hashtextextended('kromly:user_roles:superadmin_invariant', 0)
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.lock_superadmin_invariant() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_user_roles_lock_superadmin_invariant
  BEFORE UPDATE OF role OR DELETE ON user_roles
  FOR EACH ROW
  WHEN (OLD.role = 'superadmin')
  EXECUTE FUNCTION public.lock_superadmin_invariant();

-- 8.2. Comprobador diferido: se ejecuta al cierre de la transacción.
-- Es SECURITY DEFINER para contar todas las filas, no solo las visibles por RLS.
-- Debe permanecer VOLATILE (por defecto): una función STABLE reutilizaría el
-- snapshot de la sentencia que la dispara y podría no ver confirmaciones ajenas.
CREATE OR REPLACE FUNCTION public.ensure_superadmin_exists()
RETURNS trigger
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles AS ur WHERE ur.role = 'superadmin'
  ) THEN
    RAISE EXCEPTION 'Debe existir al menos un superadministrador'
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_superadmin_exists() FROM PUBLIC, anon, authenticated;

CREATE CONSTRAINT TRIGGER ctrg_user_roles_ensure_superadmin
  AFTER UPDATE OF role OR DELETE ON user_roles
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  WHEN (OLD.role = 'superadmin')
  EXECUTE FUNCTION public.ensure_superadmin_exists();

-- ============================================================================
-- 9. Asignación de rol admin (solo superadmin)
-- ============================================================================
-- Son la única vía de la API para cambiar user_roles. Reglas (sección 9.6):
--   - El llamador debe ser superadmin.
--   - Nadie se asigna ni revoca roles a sí mismo.
--   - grant_admin solo eleva de 'user' a 'admin'. Nunca crea superadmin.
--   - revoke_admin solo baja de 'admin' a 'user'. Un superadmin no se revoca aquí.
-- Bloquean la fila del destino para evitar carreras (sección 9.8, punto 14).
-- Como no modifican filas con role = 'superadmin', no toman el bloqueo del
-- invariante de la sección 8.
-- El tipo se califica (public.user_role) porque search_path es vacío en ejecución.

CREATE OR REPLACE FUNCTION public.grant_admin(p_target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_current public.user_role;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Se requiere una sesión autenticada'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF NOT private.is_superadmin() THEN
    RAISE EXCEPTION 'No autorizado'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_target_user_id = v_caller THEN
    RAISE EXCEPTION 'Un superadministrador no puede modificar su propio rol'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT ur.role INTO v_current
  FROM public.user_roles AS ur
  WHERE ur.user_id = p_target_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Operación no válida' USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF v_current <> 'user' THEN
    RAISE EXCEPTION 'Operación no válida' USING ERRCODE = 'invalid_parameter_value';
  END IF;

  UPDATE public.user_roles
  SET role = 'admin',
      granted_by = v_caller,
      granted_at = now()
  WHERE user_id = p_target_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_admin(p_target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_current public.user_role;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Se requiere una sesión autenticada'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF NOT private.is_superadmin() THEN
    RAISE EXCEPTION 'No autorizado'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_target_user_id = v_caller THEN
    RAISE EXCEPTION 'Un superadministrador no puede modificar su propio rol'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT ur.role INTO v_current
  FROM public.user_roles AS ur
  WHERE ur.user_id = p_target_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Operación no válida' USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF v_current <> 'admin' THEN
    RAISE EXCEPTION 'Operación no válida' USING ERRCODE = 'invalid_parameter_value';
  END IF;

  UPDATE public.user_roles
  SET role = 'user',
      granted_by = v_caller,
      granted_at = now()
  WHERE user_id = p_target_user_id;
END;
$$;

-- Supabase concede EXECUTE por defecto a anon y authenticated sobre funciones
-- nuevas de public: se revoca de forma explícita y se concede solo a authenticated.
REVOKE ALL ON FUNCTION public.grant_admin(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.revoke_admin(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.grant_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_admin(uuid) TO authenticated;

-- ============================================================================
-- 10. Traspaso de propiedad a kromly_definer (ventana temporal)
-- ============================================================================
-- ALTER FUNCTION ... OWNER TO exige que (a) quien ejecuta la migración sea miembro
-- del nuevo propietario y (b) el nuevo propietario tenga CREATE en el esquema de la
-- función. Ambas capacidades se conceden SOLO durante este bloque y se retiran
-- justo después. Al terminar, kromly_definer no puede crear objetos y nadie, salvo
-- el propio rol, conserva membresía.

GRANT kromly_definer TO CURRENT_USER;
GRANT CREATE ON SCHEMA public, private TO kromly_definer;

ALTER FUNCTION private.current_user_role() OWNER TO kromly_definer;
ALTER FUNCTION private.is_admin() OWNER TO kromly_definer;
ALTER FUNCTION private.is_superadmin() OWNER TO kromly_definer;
ALTER FUNCTION public.handle_new_auth_user() OWNER TO kromly_definer;
ALTER FUNCTION public.lock_superadmin_invariant() OWNER TO kromly_definer;
ALTER FUNCTION public.ensure_superadmin_exists() OWNER TO kromly_definer;
ALTER FUNCTION public.grant_admin(uuid) OWNER TO kromly_definer;
ALTER FUNCTION public.revoke_admin(uuid) OWNER TO kromly_definer;

REVOKE CREATE ON SCHEMA public, private FROM kromly_definer;
REVOKE kromly_definer FROM CURRENT_USER;

-- Aserción: la ventana quedó cerrada. Si falla, el esquema o PUBLIC conservan
-- CREATE por una configuración ajena a esta migración y debe revisarse antes de seguir.
DO $$
DECLARE
  v_others text;
BEGIN
  IF has_schema_privilege('kromly_definer', 'public', 'CREATE') THEN
    RAISE EXCEPTION 'kromly_definer conserva CREATE en el esquema public (directamente o a través de PUBLIC). Revisa los privilegios del esquema antes de continuar.';
  END IF;

  IF has_schema_privilege('kromly_definer', 'private', 'CREATE') THEN
    RAISE EXCEPTION 'kromly_definer conserva CREATE en el esquema private. Revisa los privilegios del esquema antes de continuar.';
  END IF;

  SELECT string_agg(m.rolname, ', ')
  INTO v_others
  FROM pg_auth_members AS am
  JOIN pg_roles AS g ON g.oid = am.roleid
  JOIN pg_roles AS m ON m.oid = am.member
  WHERE g.rolname = 'kromly_definer'
    AND m.rolname <> current_user;

  IF v_others IS NOT NULL THEN
    RAISE EXCEPTION 'kromly_definer tiene miembros inesperados tras el traspaso: %', v_others;
  END IF;

  -- Un superusuario es miembro implícito de todos los roles; en ese caso no aplica.
  IF NOT (SELECT r.rolsuper FROM pg_roles AS r WHERE r.rolname = current_user)
     AND pg_has_role(current_user, 'kromly_definer', 'USAGE') THEN
    RAISE EXCEPTION 'El rol que ejecuta la migración conserva los privilegios de kromly_definer tras el traspaso.';
  END IF;
END
$$;

-- ============================================================================
-- 11. Privilegios y RLS (denegación por defecto)
-- ============================================================================
-- Supabase concede privilegios amplios a anon y authenticated sobre tablas de
-- public. Se revocan y se vuelven a conceder solo lo necesario.

REVOKE ALL ON profiles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON user_roles FROM PUBLIC, anon, authenticated;

-- profiles: el usuario lee y cambia solo display_name de su propia fila.
GRANT SELECT ON profiles TO authenticated;
GRANT UPDATE (display_name) ON profiles TO authenticated;

-- user_roles: el usuario solo lee su propia fila. Ningún rol de la API escribe aquí.
GRANT SELECT ON user_roles TO authenticated;

-- Rol propietario: privilegios mínimos sobre lo que usan las funciones de este archivo.
GRANT SELECT, INSERT ON profiles TO kromly_definer;
GRANT SELECT, INSERT, UPDATE ON user_roles TO kromly_definer;

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

-- profiles
CREATE POLICY profiles_select_own
  ON profiles FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY profiles_update_own
  ON profiles FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- Acceso explícito del propietario dedicado. Sin BYPASSRLS, sin esta política
-- el trigger de alta no podría insertar. Solo lo usan funciones de este archivo.
CREATE POLICY profiles_definer_insert
  ON profiles FOR INSERT
  TO kromly_definer
  WITH CHECK (true);

-- user_roles: lectura de la propia fila. No hay políticas de escritura para
-- ningún rol de la API, así que INSERT, UPDATE y DELETE quedan denegados.
CREATE POLICY user_roles_select_own
  ON user_roles FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Acceso explícito del propietario dedicado. Permite a las funciones auxiliares
-- leer cualquier fila, a grant_admin/revoke_admin escribir y al invariante contar.
-- Es seguro solo mientras kromly_definer no tenga miembros (verificado arriba).
CREATE POLICY user_roles_definer_select
  ON user_roles FOR SELECT
  TO kromly_definer
  USING (true);

CREATE POLICY user_roles_definer_insert
  ON user_roles FOR INSERT
  TO kromly_definer
  WITH CHECK (true);

CREATE POLICY user_roles_definer_update
  ON user_roles FOR UPDATE
  TO kromly_definer
  USING (true)
  WITH CHECK (true);

-- ============================================================================
-- Pendientes y bloqueos documentados (no resueltos en esta migración)
-- ============================================================================
-- 1. Validar en un entorno Supabase aislado que:
--    a) CREATE ROLE, GRANT/REVOKE de membresía y GRANT CREATE ON SCHEMA funcionan con
--       el rol que ejecuta las migraciones.
--    b) Crear un trigger sobre auth.users está permitido.
--    c) El rol propietario no hereda BYPASSRLS ni privilegios de superusuario.
--    d) Los triggers siguen disparándose para authenticated tras revocarles EXECUTE
--       sobre las funciones de trigger (supuesto: PostgreSQL no comprueba EXECUTE al
--       disparar un trigger).
--    Si alguna comprobación falla, esta migración no debe aplicarse hasta
--    resolverla. No se improvisa un mecanismo alternativo.
-- 2. Pendiente 8 del documento: si un superadmin puede revocar a otro superadmin.
--    Esta migración no ofrece esa vía; solo el script controlado puede hacerlo, y el
--    invariante exige que siga existiendo al menos uno.
-- 3. Pendiente 6 del documento: si admin o superadmin pueden tener colecciones
--    personales. La migración siguiente no concede esa capacidad por rol.
-- 4. service_role conserva EXECUTE sobre estas funciones por los privilegios por
--    defecto de Supabase. Esa clave es de servidor y no debe llegar nunca al cliente.
-- 5. RLS futura del catálogo: private.album_is_published() (migración 5) leerá albums
--    como kromly_definer. Ver el acceso mínimo que necesitará en esa migración.
