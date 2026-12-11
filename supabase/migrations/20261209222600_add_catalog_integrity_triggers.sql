-- Kromly · Migración 2: Triggers de integridad estructural, jerarquía y tipos de recursos
-- Referencias:
--   - docs/arquitectura/modelo-datos-catalogo.md
--   - supabase/migrations/20261209221000_create_catalog_schema.sql
--
-- Alcance de esta migración:
--   1. CONSTRAINT TRIGGER diferido para especialización completa de album_nodes
--      (album_nodes <-> album_sections / stickers).
--   2. Prevención de ciclos indirectos y carreras concurrentes en album_nodes.
--   3. Validación de compatibilidad de catalog_assets.asset_kind en referencias
--      y ante cambios posteriores de asset_kind.
--
-- No incluye todavía: políticas RLS, roles, autenticación ni RPCs de publicación.

-- ============================================================================
-- 1. Especialización completa de album_nodes (DEFERRABLE INITIALLY DEFERRED)
-- ============================================================================
-- Nota: Las FKs compuestas y CHECKs de la migración 1 ya impiden subtipos
-- equivocados, nodos duplicados en ambas tablas o cambios de album_id incoherentes.
-- Este trigger diferido garantiza al cierre de la transacción que ningún nodo en
-- album_nodes quede huérfano sin su fila correspondiente en album_sections o stickers.

CREATE OR REPLACE FUNCTION verify_album_node_specialization()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_ids_to_check uuid[] := ARRAY[]::uuid[];
  v_node_id uuid;
  v_node_type catalog_node_type;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_ids_to_check := ARRAY[NEW.id];
  ELSIF TG_OP = 'DELETE' THEN
    v_ids_to_check := ARRAY[OLD.id];
  ELSIF TG_OP = 'UPDATE' THEN
    v_ids_to_check := ARRAY[NEW.id];
    IF OLD.id IS DISTINCT FROM NEW.id THEN
      v_ids_to_check := v_ids_to_check || OLD.id;
    END IF;
  END IF;

  FOREACH v_node_id IN ARRAY v_ids_to_check LOOP
    SELECT n.node_type
    INTO v_node_type
    FROM album_nodes n
    WHERE n.id = v_node_id;

    -- Si el nodo ya no existe al finalizar la transacción (p. ej. borrado en cascada
    -- desde albums o desde una sección padre), no hay especialización que exigir.
    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    IF v_node_type = 'section' THEN
      IF NOT EXISTS (SELECT 1 FROM album_sections s WHERE s.id = v_node_id) THEN
        RAISE EXCEPTION
          'Integridad de especialización: el nodo % de tipo section carece de registro en album_sections',
          v_node_id
          USING ERRCODE = 'integrity_constraint_violation';
      END IF;
    ELSIF v_node_type = 'sticker' THEN
      IF NOT EXISTS (SELECT 1 FROM stickers st WHERE st.id = v_node_id) THEN
        RAISE EXCEPTION
          'Integridad de especialización: el nodo % de tipo sticker carece de registro en stickers',
          v_node_id
          USING ERRCODE = 'integrity_constraint_violation';
      END IF;
    END IF;
  END LOOP;

  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER ctrg_album_nodes_verify_specialization
  AFTER INSERT OR UPDATE OF id, album_id, node_type ON album_nodes
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION verify_album_node_specialization();

CREATE CONSTRAINT TRIGGER ctrg_album_sections_verify_specialization
  AFTER INSERT OR UPDATE OF id, album_id, node_type OR DELETE ON album_sections
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION verify_album_node_specialization();

CREATE CONSTRAINT TRIGGER ctrg_stickers_verify_specialization
  AFTER INSERT OR UPDATE OF id, album_id, node_type OR DELETE ON stickers
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION verify_album_node_specialization();

-- ============================================================================
-- 2. Prevención de ciclos indirectos y concurrencia en album_nodes
-- ============================================================================
-- Nota: La migración 1 ya garantiza mediante CHECK que parent_node_id <> id y
-- mediante FK compuesta que el padre pertenece al mismo álbum y es 'section'.
-- Para evitar carreras concurrentes bajo READ COMMITTED y ciclos introducidos
-- dentro de una misma sentencia UPDATE multifila:
--   1. El trigger BEFORE adquiere pg_advisory_xact_lock limitado al álbum afectado
--      antes de modificar filas.
--   2. El trigger AFTER recorre los ancestros cuando todas las filas de la
--      sentencia ya son visibles y, en transacciones concurrentes, tras haber
--      adquirido el bloqueo (obteniendo un snapshot READ COMMITTED actualizado).

CREATE OR REPLACE FUNCTION lock_album_node_hierarchy_for_album()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.parent_node_id IS NOT NULL THEN
    -- Serializa modificaciones de jerarquía únicamente dentro del álbum afectado.
    PERFORM pg_advisory_xact_lock(
      hashtext('album_nodes_hierarchy'),
      hashtext(NEW.album_id::text)
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_album_nodes_lock_hierarchy
  BEFORE INSERT OR UPDATE OF parent_node_id, album_id ON album_nodes
  FOR EACH ROW
  EXECUTE FUNCTION lock_album_node_hierarchy_for_album();

CREATE OR REPLACE FUNCTION prevent_album_node_hierarchy_cycle()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_cycle_found boolean;
BEGIN
  IF NEW.parent_node_id IS NULL THEN
    RETURN NULL;
  END IF;

  -- Garantiza el bloqueo también si la función se invocara de forma aislada.
  PERFORM pg_advisory_xact_lock(
    hashtext('album_nodes_hierarchy'),
    hashtext(NEW.album_id::text)
  );

  WITH RECURSIVE ancestors AS (
    SELECT n.id, n.parent_node_id, ARRAY[n.id] AS path
    FROM album_nodes n
    WHERE n.id = NEW.parent_node_id
    UNION ALL
    SELECT p.id, p.parent_node_id, a.path || p.id
    FROM album_nodes p
    JOIN ancestors a ON p.id = a.parent_node_id
    WHERE NOT (p.id = ANY(a.path))
  )
  SELECT EXISTS (
    SELECT 1
    FROM ancestors
    WHERE id = NEW.id
  ) INTO v_cycle_found;

  IF v_cycle_found THEN
    RAISE EXCEPTION
      'Ciclo detectado en la jerarquía de album_nodes para el nodo %',
      NEW.id
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_album_nodes_prevent_cycle
  AFTER INSERT OR UPDATE OF parent_node_id, album_id ON album_nodes
  FOR EACH ROW
  EXECUTE FUNCTION prevent_album_node_hierarchy_cycle();

-- ============================================================================
-- 3. Validación de compatibilidad de catalog_assets.asset_kind
-- ============================================================================
-- Nota: La pertenencia al mismo álbum ya está garantizada por las FKs compuestas
-- de la migración 1. Estos triggers garantizan que el asset_kind coincide con
-- la finalidad de cada referencia, tanto al asignar como al reclasificar.

CREATE OR REPLACE FUNCTION validate_catalog_asset_kind_reference()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_column_name text := TG_ARGV[0];
  v_expected_kind catalog_asset_kind := TG_ARGV[1]::catalog_asset_kind;
  v_asset_id uuid;
  v_actual_kind catalog_asset_kind;
BEGIN
  IF v_column_name = 'cover_asset_id' THEN
    v_asset_id := NEW.cover_asset_id;
  ELSIF v_column_name = 'image_asset_id' THEN
    v_asset_id := NEW.image_asset_id;
  ELSIF v_column_name = 'background_asset_id' THEN
    v_asset_id := NEW.background_asset_id;
  ELSIF v_column_name = 'asset_id' THEN
    v_asset_id := NEW.asset_id;
  ELSE
    RAISE EXCEPTION 'Columna de recurso no soportada: %', v_column_name;
  END IF;

  IF v_asset_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Bloquea la fila de catalog_assets en modo FOR SHARE para coordinarse con
  -- actualizaciones concurrentes de asset_kind (que adquieren bloqueo exclusivo
  -- de fila en UPDATE) y leer el estado confirmado bajo READ COMMITTED.
  SELECT a.asset_kind
  INTO v_actual_kind
  FROM catalog_assets a
  WHERE a.id = v_asset_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION
      'El recurso % referenciado en %.% no existe o no es visible en la transacción actual',
      v_asset_id,
      TG_TABLE_NAME,
      v_column_name
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  IF v_actual_kind <> v_expected_kind THEN
    RAISE EXCEPTION
      'El recurso % tiene asset_kind "%" pero %.% requiere "%"',
      v_asset_id,
      v_actual_kind,
      TG_TABLE_NAME,
      v_column_name,
      v_expected_kind
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_albums_validate_cover_asset_kind
  BEFORE INSERT OR UPDATE OF cover_asset_id ON albums
  FOR EACH ROW
  EXECUTE FUNCTION validate_catalog_asset_kind_reference('cover_asset_id', 'album_cover');

CREATE TRIGGER trg_stickers_validate_image_asset_kind
  BEFORE INSERT OR UPDATE OF image_asset_id ON stickers
  FOR EACH ROW
  EXECUTE FUNCTION validate_catalog_asset_kind_reference('image_asset_id', 'sticker_image');

CREATE TRIGGER trg_sticker_variants_validate_image_asset_kind
  BEFORE INSERT OR UPDATE OF image_asset_id ON sticker_variants
  FOR EACH ROW
  EXECUTE FUNCTION validate_catalog_asset_kind_reference('image_asset_id', 'variant_image');

CREATE TRIGGER trg_album_pages_validate_background_asset_kind
  BEFORE INSERT OR UPDATE OF background_asset_id ON album_pages
  FOR EACH ROW
  EXECUTE FUNCTION validate_catalog_asset_kind_reference('background_asset_id', 'page_background');

CREATE TRIGGER trg_proposal_materials_validate_asset_kind
  BEFORE INSERT OR UPDATE OF asset_id ON catalog_proposal_materials
  FOR EACH ROW
  EXECUTE FUNCTION validate_catalog_asset_kind_reference('asset_id', 'proposal_reference');

CREATE OR REPLACE FUNCTION prevent_incompatible_catalog_asset_kind_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.asset_kind = OLD.asset_kind THEN
    RETURN NEW;
  END IF;

  -- Al ejecutarse en BEFORE UPDATE sobre catalog_assets, PostgreSQL ya mantiene
  -- el bloqueo exclusivo de fila (FOR NO KEY UPDATE) sobre NEW.id, lo que
  -- serializa este trigger frente a cualquier SELECT ... FOR SHARE concurrente
  -- en validate_catalog_asset_kind_reference() y garantiza que los EXISTS
  -- siguientes ven cualquier referencia recién confirmada antes de este UPDATE.
  IF NEW.asset_kind <> 'album_cover'
     AND EXISTS (SELECT 1 FROM albums WHERE cover_asset_id = NEW.id) THEN
    RAISE EXCEPTION
      'No se puede cambiar asset_kind del recurso % a "%" mientras sea portada de un álbum',
      NEW.id, NEW.asset_kind
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  IF NEW.asset_kind <> 'sticker_image'
     AND EXISTS (SELECT 1 FROM stickers WHERE image_asset_id = NEW.id) THEN
    RAISE EXCEPTION
      'No se puede cambiar asset_kind del recurso % a "%" mientras esté asignado a un cromo',
      NEW.id, NEW.asset_kind
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  IF NEW.asset_kind <> 'variant_image'
     AND EXISTS (SELECT 1 FROM sticker_variants WHERE image_asset_id = NEW.id) THEN
    RAISE EXCEPTION
      'No se puede cambiar asset_kind del recurso % a "%" mientras esté asignado a una variante',
      NEW.id, NEW.asset_kind
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  IF NEW.asset_kind <> 'page_background'
     AND EXISTS (SELECT 1 FROM album_pages WHERE background_asset_id = NEW.id) THEN
    RAISE EXCEPTION
      'No se puede cambiar asset_kind del recurso % a "%" mientras sea fondo de una página',
      NEW.id, NEW.asset_kind
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  IF NEW.asset_kind <> 'proposal_reference'
     AND EXISTS (SELECT 1 FROM catalog_proposal_materials WHERE asset_id = NEW.id) THEN
    RAISE EXCEPTION
      'No se puede cambiar asset_kind del recurso % a "%" mientras sea material de una propuesta',
      NEW.id, NEW.asset_kind
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_catalog_assets_validate_kind_update
  BEFORE UPDATE OF asset_kind ON catalog_assets
  FOR EACH ROW
  EXECUTE FUNCTION prevent_incompatible_catalog_asset_kind_change();
