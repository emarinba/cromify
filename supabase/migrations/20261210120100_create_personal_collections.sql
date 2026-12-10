-- Kromly · Migración 5: Colecciones personales y estado personal de cromos
-- Referencias:
--   - docs/arquitectura/modelo-datos-usuarios-y-colecciones-personales.md (secciones 2.4, 2.5, 4, 5, 6, 7.1 y 9.3)
--   - supabase/migrations/20261210120000_create_identity_and_roles.sql (roles, funciones auxiliares, kromly_definer)
--   - supabase/migrations/20261209221000_create_catalog_schema.sql (albums, stickers y su unicidad (id, album_id))
--   - supabase/migrations/20261210100300_add_catalog_updated_at_triggers.sql (set_updated_at)
--
-- Estado: revisada estáticamente. NO se ha ejecutado contra ninguna base de datos.
--
-- Alcance de esta migración:
--   - Tipo collection_visibility ('private', 'public').
--   - Tabla personal_collections: una colección vinculada a un álbum publicado.
--   - Tabla personal_sticker_records: cantidad de cada cromo en una colección.
--   - FKs compuestas que fuerzan propietario y álbum coherentes.
--   - Protección de la fila: owner_id, album_id, collection_id, sticker_id son inmutables.
--   - RESTRICT desde albums y stickers: no se borran datos personales al tocar el catálogo.
--   - RLS con denegación por defecto y permisos de columna mínimos.
--   - Función set_sticker_quantity (SECURITY INVOKER: la autorización la impone RLS).
--
-- Fuera de esta migración (documentado al final):
--   - Consulta de faltantes (missing_stickers_for_album): bloqueada por decisiones pendientes.
--   - Lectura ajena de colecciones públicas: bloqueada por el pendiente 3.
--   - Uso de funcionalidades personales por admin y superadmin: pendiente 6.
--   - Comportamiento con álbumes archivados: pendiente 10.
--   - Registros personales nuevos de cromos inactivos: sin regla aprobada.
--   - Políticas RLS del catálogo: pendientes de su migración (ver sección 2).

-- ============================================================================
-- 1. Tipos
-- ============================================================================

CREATE TYPE collection_visibility AS ENUM (
  'private',
  'public'
);

-- ============================================================================
-- 2. Función auxiliar: el álbum existe y está publicado
-- ============================================================================
-- Evita depender de las políticas RLS del catálogo, que aún no existen.
-- Devuelve solo un booleano y no expone datos de álbumes no publicados.
-- SECURITY DEFINER: el propietario lee albums sin depender de la visibilidad del llamador.

CREATE OR REPLACE FUNCTION private.album_is_published(p_album_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.albums AS a
    WHERE a.id = p_album_id
      AND a.status = 'published'
  )
$$;

-- Supabase concede EXECUTE por defecto a anon y authenticated sobre funciones
-- nuevas: se revoca de forma explícita y se concede solo a authenticated
-- (la usa la política INSERT de personal_collections).
REVOKE ALL ON FUNCTION private.album_is_published(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.album_is_published(uuid) TO authenticated;

-- Traspaso de propiedad a kromly_definer (ventana temporal). Ver el comentario de la
-- sección 10 de la migración 4: ALTER FUNCTION ... OWNER TO exige membresía en el
-- nuevo propietario y CREATE en el esquema. Solo se necesita el esquema private.
GRANT kromly_definer TO CURRENT_USER;
GRANT CREATE ON SCHEMA private TO kromly_definer;

ALTER FUNCTION private.album_is_published(uuid) OWNER TO kromly_definer;

REVOKE CREATE ON SCHEMA private FROM kromly_definer;
REVOKE kromly_definer FROM CURRENT_USER;

DO $$
DECLARE
  v_others text;
BEGIN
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

-- Privilegio mínimo de lectura sobre albums: solo las dos columnas que usa la función.
GRANT SELECT (id, status) ON public.albums TO kromly_definer;

-- RLS futura del catálogo (NO implementada aquí; no se inventan políticas de lectura):
--   Hoy albums no tiene RLS, así que el GRANT anterior basta. Cuando se active RLS en
--   albums, kromly_definer (sin BYPASSRLS y sin ser propietario de la tabla) no verá
--   ninguna fila salvo que exista una política que lo nombre; las políticas dirigidas
--   a authenticated no le aplican. El acceso mínimo que necesitará entonces es:
--     una política FOR SELECT TO kromly_definer USING (status = 'published')
--   sobre albums, además del GRANT de columnas ya concedido. Sin ella,
--   private.album_is_published() devolvería siempre false y no se podría crear ninguna
--   colección: falla cerrada, no abierta. Esa política debe añadirse en la migración que
--   active RLS en el catálogo.

-- ============================================================================
-- 3. personal_collections
-- ============================================================================

CREATE TABLE personal_collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  album_id uuid NOT NULL REFERENCES albums(id) ON DELETE RESTRICT,
  visibility collection_visibility NOT NULL DEFAULT 'private',
  share_missing boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Claves auxiliares para FKs compuestas desde personal_sticker_records.
  CONSTRAINT personal_collections_id_owner_unique UNIQUE (id, owner_id),
  CONSTRAINT personal_collections_id_album_unique UNIQUE (id, album_id)
  -- No se impone UNIQUE (owner_id, album_id): pendiente 2 del documento.
);

CREATE INDEX idx_personal_collections_owner ON personal_collections (owner_id);
CREATE INDEX idx_personal_collections_album ON personal_collections (album_id);

-- Inmutabilidad de propietario y álbum tras la creación (documento, 4.1).
CREATE OR REPLACE FUNCTION guard_personal_collection_identity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE EXCEPTION 'owner_id de una colección no puede cambiar'
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  IF NEW.album_id IS DISTINCT FROM OLD.album_id THEN
    RAISE EXCEPTION 'album_id de una colección no puede cambiar'
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  RETURN NEW;
END;
$$;

-- Función de trigger: ningún rol de la API la necesita. PostgreSQL no comprueba
-- EXECUTE al disparar un trigger (solo al crearlo). Supuesto de revisión estática,
-- a confirmar en un entorno aislado; si fallara, habría que volver a conceder
-- EXECUTE a authenticated solo en las tres funciones de trigger de esta migración.
REVOKE ALL ON FUNCTION guard_personal_collection_identity() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_personal_collections_guard_identity
  BEFORE UPDATE ON personal_collections
  FOR EACH ROW
  EXECUTE FUNCTION guard_personal_collection_identity();

-- updated_at lo asigna el servidor. El cliente no tiene privilegio sobre esa columna.
CREATE TRIGGER trg_personal_collections_set_updated_at
  BEFORE UPDATE ON personal_collections
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 4. personal_sticker_records
-- ============================================================================
-- Cromos inactivos (stickers.is_active = false): NO existe una regla aprobada sobre
-- si pueden crearse registros personales nuevos de un cromo inactivo. El documento
-- solo fija que un registro existente se conserva y que la consulta de faltantes
-- excluye esos cromos. Esta migración NO añade ninguna comprobación (no se inventa
-- la regla): hoy se pueden insertar registros de cromos inactivos. Es una decisión
-- pendiente; si se aprueba, se resolvería con un trigger BEFORE INSERT o con una
-- validación en set_sticker_quantity.

CREATE TABLE personal_sticker_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  album_id uuid NOT NULL,
  sticker_id uuid NOT NULL,
  -- quantity es la fuente de verdad. Sin fila = falta. quantity >= 1 = tiene (o repetido).
  quantity integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT personal_sticker_records_quantity_positive CHECK (quantity >= 1),
  CONSTRAINT personal_sticker_records_collection_sticker_unique UNIQUE (collection_id, sticker_id),
  -- El propietario del registro coincide siempre con el de la colección.
  CONSTRAINT personal_sticker_records_collection_owner_fkey
    FOREIGN KEY (collection_id, owner_id)
    REFERENCES personal_collections (id, owner_id)
    ON DELETE CASCADE,
  -- El álbum del registro coincide siempre con el de la colección.
  CONSTRAINT personal_sticker_records_collection_album_fkey
    FOREIGN KEY (collection_id, album_id)
    REFERENCES personal_collections (id, album_id)
    ON DELETE CASCADE,
  -- El cromo pertenece al álbum de la colección. RESTRICT: no se borra un cromo con datos personales.
  CONSTRAINT personal_sticker_records_sticker_fkey
    FOREIGN KEY (sticker_id, album_id)
    REFERENCES stickers (id, album_id)
    ON DELETE RESTRICT
);

CREATE INDEX idx_personal_sticker_records_owner ON personal_sticker_records (owner_id);
-- Índice para la futura consulta de faltantes por álbum (sección 7.2).
CREATE INDEX idx_personal_sticker_records_album_sticker ON personal_sticker_records (album_id, sticker_id);

-- owner_id y album_id no los escribe el cliente: se copian de la colección.
-- Si la colección no es visible para el llamador (no es suya), la búsqueda no
-- devuelve fila por RLS y la inserción falla. No se revela si la colección existe.
CREATE OR REPLACE FUNCTION fill_personal_sticker_record_owner_album()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_owner uuid;
  v_album uuid;
BEGIN
  SELECT pc.owner_id, pc.album_id
  INTO v_owner, v_album
  FROM public.personal_collections AS pc
  WHERE pc.id = NEW.collection_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Colección no disponible'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  NEW.owner_id := v_owner;
  NEW.album_id := v_album;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION fill_personal_sticker_record_owner_album() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_personal_sticker_records_fill_owner_album
  BEFORE INSERT ON personal_sticker_records
  FOR EACH ROW
  EXECUTE FUNCTION fill_personal_sticker_record_owner_album();

-- Un registro no cambia de colección, cromo, propietario ni álbum.
CREATE OR REPLACE FUNCTION guard_personal_sticker_record_identity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.collection_id IS DISTINCT FROM OLD.collection_id
     OR NEW.sticker_id IS DISTINCT FROM OLD.sticker_id
     OR NEW.owner_id IS DISTINCT FROM OLD.owner_id
     OR NEW.album_id IS DISTINCT FROM OLD.album_id THEN
    RAISE EXCEPTION 'La identidad de un registro personal no puede cambiar'
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION guard_personal_sticker_record_identity() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_personal_sticker_records_guard_identity
  BEFORE UPDATE ON personal_sticker_records
  FOR EACH ROW
  EXECUTE FUNCTION guard_personal_sticker_record_identity();

CREATE TRIGGER trg_personal_sticker_records_set_updated_at
  BEFORE UPDATE ON personal_sticker_records
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 5. Privilegios y RLS (denegación por defecto)
-- ============================================================================

REVOKE ALL ON personal_collections FROM PUBLIC, anon, authenticated;
REVOKE ALL ON personal_sticker_records FROM PUBLIC, anon, authenticated;

-- personal_collections: el titular crea, lee, cambia la privacidad y borra.
-- owner_id y album_id se conceden en INSERT; en UPDATE solo los campos de privacidad.
GRANT SELECT, DELETE ON personal_collections TO authenticated;
GRANT INSERT (owner_id, album_id, visibility, share_missing) ON personal_collections TO authenticated;
GRANT UPDATE (visibility, share_missing) ON personal_collections TO authenticated;

-- personal_sticker_records: el titular gestiona sus cromos. owner_id y album_id no se conceden.
GRANT SELECT, DELETE ON personal_sticker_records TO authenticated;
GRANT INSERT (collection_id, sticker_id, quantity) ON personal_sticker_records TO authenticated;
GRANT UPDATE (quantity) ON personal_sticker_records TO authenticated;

-- El propietario dedicado (kromly_definer) no recibe ningún privilegio sobre estas
-- tablas: el trigger de registros y set_sticker_quantity actúan como llamador,
-- y así RLS sigue aplicando.

ALTER TABLE personal_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE personal_sticker_records ENABLE ROW LEVEL SECURITY;

-- personal_collections: solo el propietario. Sin lectura directa para otros usuarios,
-- ni siquiera con visibility = 'public' (documento, 7.6 y pendiente 3).
CREATE POLICY personal_collections_select_owner
  ON personal_collections FOR SELECT
  TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE POLICY personal_collections_insert_owner
  ON personal_collections FOR INSERT
  TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND private.album_is_published(album_id)
  );

CREATE POLICY personal_collections_update_owner
  ON personal_collections FOR UPDATE
  TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY personal_collections_delete_owner
  ON personal_collections FOR DELETE
  TO authenticated
  USING (owner_id = (SELECT auth.uid()));

-- personal_sticker_records: solo el propietario de la fila.
CREATE POLICY personal_sticker_records_select_owner
  ON personal_sticker_records FOR SELECT
  TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE POLICY personal_sticker_records_insert_owner
  ON personal_sticker_records FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY personal_sticker_records_update_owner
  ON personal_sticker_records FOR UPDATE
  TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY personal_sticker_records_delete_owner
  ON personal_sticker_records FOR DELETE
  TO authenticated
  USING (owner_id = (SELECT auth.uid()));

-- ============================================================================
-- 6. set_sticker_quantity: única vía recomendada para cambiar cantidades
-- ============================================================================
-- SECURITY INVOKER: se ejecuta con los privilegios del llamador, así que RLS
-- impone la propiedad. No necesita un propietario con privilegios elevados.
-- Esta decisión se aparta de la mención "SECURITY DEFINER si se define así" de
-- la sección 9.8, porque aquí no hace falta elevar privilegios.
--   - quantity = 0 borra el registro (sin fila = falta).
--   - quantity >= 1 inserta o actualiza.
--   - Valores negativos o nulos se rechazan.
-- No comprueba is_active del cromo: ver el comentario de la sección 4 (pendiente).

CREATE OR REPLACE FUNCTION public.set_sticker_quantity(
  p_collection_id uuid,
  p_sticker_id uuid,
  p_quantity integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF p_quantity IS NULL OR p_quantity < 0 THEN
    RAISE EXCEPTION 'La cantidad debe ser un entero mayor o igual que 0'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF p_quantity = 0 THEN
    DELETE FROM public.personal_sticker_records AS r
    WHERE r.collection_id = p_collection_id
      AND r.sticker_id = p_sticker_id;
    RETURN;
  END IF;

  INSERT INTO public.personal_sticker_records AS r (collection_id, sticker_id, quantity)
  VALUES (p_collection_id, p_sticker_id, p_quantity)
  ON CONFLICT (collection_id, sticker_id)
  DO UPDATE SET quantity = EXCLUDED.quantity;
END;
$$;

-- Supabase concede EXECUTE por defecto a anon y authenticated: se revoca de forma
-- explícita y se concede solo a authenticated.
REVOKE ALL ON FUNCTION public.set_sticker_quantity(uuid, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_sticker_quantity(uuid, uuid, integer) TO authenticated;

-- ============================================================================
-- Bloqueos documentados (no implementados)
-- ============================================================================
-- A. Consulta de faltantes (missing_stickers_for_album): NO implementada.
--    Requiere decidir antes:
--      - pendiente 4: si solo se muestran faltas o también el cruce con repetidos;
--      - pendiente 5: cómo se identifica a cada participante (participant_ref);
--      - pendiente 7: si hace falta tener colección propia en el álbum;
--      - pendiente 3: si hay lectura de colecciones públicas.
--    Cuando se apruebe, debe excluir cromos con stickers.is_active = false y
--    su propietario debe tener solo SELECT sobre las tablas que consulta.
-- B. Lectura ajena de colecciones públicas: NO implementada (pendiente 3).
--    Ninguna política concede SELECT a otros usuarios sobre estas tablas.
-- C. Admin y superadmin con colecciones propias: no se concede por rol
--    (pendiente 6). Hoy sus políticas son las del propietario y dependen de
--    que tengan una colección creada, cosa que el modelo no decide todavía.
-- D. Álbum archivado (pendiente 10): la creación de colecciones exige
--    status = 'published', pero no hay regla para las colecciones existentes.
-- E. Registros personales nuevos de cromos inactivos: sin regla aprobada. Hoy se
--    permiten. Debe decidirse y, en su caso, añadirse como pendiente al documento
--    de modelo y resolverse con un trigger BEFORE INSERT o en set_sticker_quantity.
-- F. RLS del catálogo: al activarse, debe añadirse a albums una política FOR SELECT
--    TO kromly_definer USING (status = 'published') (ver sección 2). Sin ella no se
--    pueden crear colecciones.
-- G. service_role conserva EXECUTE por los privilegios por defecto de Supabase. Esa
--    clave es de servidor y no debe llegar nunca al cliente. public.set_updated_at()
--    (migración 3 del catálogo) conserva EXECUTE para PUBLIC: es una candidata a una
--    migración correctiva futura, no se modifica aquí.
