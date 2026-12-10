-- Kromly · Migración 3: Mantenimiento automático de updated_at en el catálogo
-- Referencias:
--   - docs/arquitectura/modelo-datos-catalogo.md
--   - supabase/migrations/20261209221000_create_catalog_schema.sql
--   - supabase/migrations/20261209222600_add_catalog_integrity_triggers.sql
--
-- Alcance:
--   - Función reutilizable set_updated_at() para actualizar NEW.updated_at := now()
--     únicamente en operaciones UPDATE (sin alterar INSERT ni su DEFAULT now()).
--   - Triggers BEFORE UPDATE exclusivamente en las 9 tablas que tienen columna updated_at.
--   - Quedan excluidas catalog_assets y catalog_proposal_materials por carecer de updated_at.

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_albums_set_updated_at
  BEFORE UPDATE ON albums
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_album_nodes_set_updated_at
  BEFORE UPDATE ON album_nodes
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_album_sections_set_updated_at
  BEFORE UPDATE ON album_sections
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_album_rarities_set_updated_at
  BEFORE UPDATE ON album_rarities
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_stickers_set_updated_at
  BEFORE UPDATE ON stickers
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_sticker_variants_set_updated_at
  BEFORE UPDATE ON sticker_variants
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_album_pages_set_updated_at
  BEFORE UPDATE ON album_pages
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_album_page_slots_set_updated_at
  BEFORE UPDATE ON album_page_slots
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_catalog_proposals_set_updated_at
  BEFORE UPDATE ON catalog_proposals
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();
