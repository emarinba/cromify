-- Kromly · Migración 1: Esquema relacional base del catálogo compartido
-- Referencia: docs/arquitectura/modelo-datos-catalogo.md
--
-- Alcance de esta migración:
--   - Tipos ENUM del catálogo.
--   - Las 11 tablas del catálogo con PKs, FKs simples y compuestas, UNIQUE, CHECK e índices.
--
-- Garantías y piezas diferidas explícitamente a migraciones posteriores:
--   - Políticas RLS de Supabase y permisos de roles (pendiente de decisión de auth/roles).
--   - CONSTRAINT TRIGGER DEFERRABLE INITIALLY DEFERRED sobre album_nodes, album_sections
--     y stickers para garantizar especialización completa de nodos.
--   - Trigger de prevención de ciclos profundos en album_nodes al mover secciones.
--   - Validación de compatibilidad de catalog_assets.asset_kind según su uso concreto.
--   - Triggers de actualización automática de updated_at y funciones RPC de publicación.

-- ============================================================================
-- 1. Tipos ENUM
-- ============================================================================

CREATE TYPE catalog_album_status AS ENUM (
  'draft',
  'in_review',
  'published',
  'archived'
);

CREATE TYPE catalog_node_type AS ENUM (
  'section',
  'sticker'
);

CREATE TYPE catalog_sticker_kind AS ENUM (
  'standard',
  'special'
);

CREATE TYPE catalog_proposal_source AS ENUM (
  'manual',
  'import',
  'ai_assisted'
);

CREATE TYPE catalog_proposal_status AS ENUM (
  'draft',
  'in_review',
  'approved',
  'rejected'
);

CREATE TYPE catalog_page_kind AS ENUM (
  'single',
  'double_spread',
  'cover',
  'insert'
);

CREATE TYPE catalog_slot_kind AS ENUM (
  'sticker',
  'gap',
  'decoration',
  'composite_piece'
);

CREATE TYPE catalog_asset_kind AS ENUM (
  'album_cover',
  'sticker_image',
  'variant_image',
  'page_background',
  'proposal_reference'
);

-- ============================================================================
-- 2. Núcleo del catálogo y recursos visuales
-- ============================================================================

CREATE TABLE albums (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  subtitle text NULL,
  description text NULL,
  publisher text NULL,
  release_year smallint NULL,
  status catalog_album_status NOT NULL DEFAULT 'draft',
  cover_asset_id uuid NULL,
  created_by uuid NULL,
  reviewed_by uuid NULL,
  published_by uuid NULL,
  published_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT albums_title_not_empty CHECK (char_length(trim(title)) > 0),
  CONSTRAINT albums_release_year_range CHECK (
    release_year IS NULL OR release_year BETWEEN 1850 AND 2100
  ),
  CONSTRAINT albums_published_requires_timestamp CHECK (
    status <> 'published' OR published_at IS NOT NULL
  ),
  CONSTRAINT albums_draft_in_review_no_published_at CHECK (
    status NOT IN ('draft', 'in_review') OR published_at IS NULL
  )
);

CREATE TABLE catalog_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id uuid NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  asset_kind catalog_asset_kind NOT NULL,
  storage_bucket text NOT NULL,
  storage_path text NOT NULL,
  mime_type text NOT NULL,
  byte_size bigint NULL,
  width_px integer NULL,
  height_px integer NULL,
  alt_text text NULL,
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT catalog_assets_id_album_unique UNIQUE (id, album_id),
  CONSTRAINT catalog_assets_storage_unique UNIQUE (storage_bucket, storage_path),
  CONSTRAINT catalog_assets_bucket_not_empty CHECK (char_length(trim(storage_bucket)) > 0),
  CONSTRAINT catalog_assets_path_not_empty CHECK (char_length(trim(storage_path)) > 0),
  CONSTRAINT catalog_assets_mime_not_empty CHECK (char_length(trim(mime_type)) > 0),
  CONSTRAINT catalog_assets_byte_size_positive CHECK (byte_size IS NULL OR byte_size > 0),
  CONSTRAINT catalog_assets_width_positive CHECK (width_px IS NULL OR width_px > 0),
  CONSTRAINT catalog_assets_height_positive CHECK (height_px IS NULL OR height_px > 0)
);

ALTER TABLE albums
  ADD CONSTRAINT albums_cover_asset_fkey
  FOREIGN KEY (cover_asset_id, id)
  REFERENCES catalog_assets(id, album_id)
  ON DELETE SET NULL (cover_asset_id);

-- ============================================================================
-- 3. Estructura lógica del álbum (nodos, secciones, rarezas, cromos, variantes)
-- ============================================================================

CREATE TABLE album_nodes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id uuid NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  parent_node_id uuid NULL,
  parent_node_type catalog_node_type NOT NULL
    GENERATED ALWAYS AS ('section'::catalog_node_type) STORED,
  node_type catalog_node_type NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT album_nodes_id_album_type_unique UNIQUE (id, album_id, node_type),
  CONSTRAINT album_nodes_parent_fkey
    FOREIGN KEY (parent_node_id, album_id, parent_node_type)
    REFERENCES album_nodes(id, album_id, node_type)
    ON DELETE CASCADE,
  CONSTRAINT album_nodes_no_self_parent CHECK (parent_node_id IS DISTINCT FROM id),
  CONSTRAINT album_nodes_sort_order_non_negative CHECK (sort_order >= 0)
);

CREATE TABLE album_sections (
  id uuid PRIMARY KEY,
  album_id uuid NOT NULL,
  node_type catalog_node_type NOT NULL DEFAULT 'section',
  code text NULL,
  title text NOT NULL,
  description text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT album_sections_node_type_check CHECK (node_type = 'section'),
  CONSTRAINT album_sections_title_not_empty CHECK (char_length(trim(title)) > 0),
  CONSTRAINT album_sections_node_fkey
    FOREIGN KEY (id, album_id, node_type)
    REFERENCES album_nodes(id, album_id, node_type)
    ON DELETE CASCADE
);

CREATE TABLE album_rarities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id uuid NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  code text NULL,
  name text NOT NULL,
  description text NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT album_rarities_id_album_unique UNIQUE (id, album_id)
);

CREATE TABLE stickers (
  id uuid PRIMARY KEY,
  album_id uuid NOT NULL,
  node_type catalog_node_type NOT NULL DEFAULT 'sticker',
  visible_code text NULL,
  title text NOT NULL,
  subtitle text NULL,
  description text NULL,
  sticker_kind catalog_sticker_kind NOT NULL DEFAULT 'standard',
  rarity_id uuid NULL,
  image_asset_id uuid NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT stickers_id_album_unique UNIQUE (id, album_id),
  CONSTRAINT stickers_node_type_check CHECK (node_type = 'sticker'),
  CONSTRAINT stickers_title_not_empty CHECK (char_length(trim(title)) > 0),
  CONSTRAINT stickers_node_fkey
    FOREIGN KEY (id, album_id, node_type)
    REFERENCES album_nodes(id, album_id, node_type)
    ON DELETE CASCADE,
  CONSTRAINT stickers_rarity_fkey
    FOREIGN KEY (rarity_id, album_id)
    REFERENCES album_rarities(id, album_id)
    ON DELETE SET NULL (rarity_id),
  CONSTRAINT stickers_image_asset_fkey
    FOREIGN KEY (image_asset_id, album_id)
    REFERENCES catalog_assets(id, album_id)
    ON DELETE SET NULL (image_asset_id)
);

CREATE TABLE sticker_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sticker_id uuid NOT NULL,
  album_id uuid NOT NULL,
  code text NULL,
  name text NOT NULL,
  description text NULL,
  rarity_id uuid NULL,
  image_asset_id uuid NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sticker_variants_id_sticker_unique UNIQUE (id, sticker_id),
  CONSTRAINT sticker_variants_name_not_empty CHECK (char_length(trim(name)) > 0),
  CONSTRAINT sticker_variants_sort_order_non_negative CHECK (sort_order >= 0),
  CONSTRAINT sticker_variants_sticker_fkey
    FOREIGN KEY (sticker_id, album_id)
    REFERENCES stickers(id, album_id)
    ON DELETE CASCADE,
  CONSTRAINT sticker_variants_rarity_fkey
    FOREIGN KEY (rarity_id, album_id)
    REFERENCES album_rarities(id, album_id)
    ON DELETE SET NULL (rarity_id),
  CONSTRAINT sticker_variants_image_asset_fkey
    FOREIGN KEY (image_asset_id, album_id)
    REFERENCES catalog_assets(id, album_id)
    ON DELETE SET NULL (image_asset_id)
);

-- ============================================================================
-- 4. Disposición física opcional (páginas y huecos/posiciones)
-- ============================================================================

CREATE TABLE album_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id uuid NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  page_number integer NOT NULL,
  page_label text NULL,
  page_kind catalog_page_kind NOT NULL DEFAULT 'single',
  layout_width numeric(8,2) NULL,
  layout_height numeric(8,2) NULL,
  background_asset_id uuid NULL,
  metadata jsonb NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT album_pages_id_album_unique UNIQUE (id, album_id),
  CONSTRAINT album_pages_album_page_number_unique UNIQUE (album_id, page_number),
  CONSTRAINT album_pages_page_number_positive CHECK (page_number >= 1),
  CONSTRAINT album_pages_layout_width_positive CHECK (
    layout_width IS NULL OR layout_width > 0
  ),
  CONSTRAINT album_pages_layout_height_positive CHECK (
    layout_height IS NULL OR layout_height > 0
  ),
  CONSTRAINT album_pages_background_asset_fkey
    FOREIGN KEY (background_asset_id, album_id)
    REFERENCES catalog_assets(id, album_id)
    ON DELETE SET NULL (background_asset_id)
);

CREATE TABLE album_page_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id uuid NOT NULL,
  album_id uuid NOT NULL,
  slot_order integer NOT NULL DEFAULT 0,
  slot_kind catalog_slot_kind NOT NULL DEFAULT 'sticker',
  sticker_id uuid NULL,
  variant_id uuid NULL,
  pos_x numeric(8,2) NULL,
  pos_y numeric(8,2) NULL,
  width numeric(8,2) NULL,
  height numeric(8,2) NULL,
  rotation_deg numeric(5,2) NULL,
  size_preset text NULL,
  composition_group text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT album_page_slots_page_order_unique UNIQUE (page_id, slot_order),
  CONSTRAINT album_page_slots_order_non_negative CHECK (slot_order >= 0),
  CONSTRAINT album_page_slots_width_positive CHECK (width IS NULL OR width > 0),
  CONSTRAINT album_page_slots_height_positive CHECK (height IS NULL OR height > 0),
  CONSTRAINT album_page_slots_rotation_range CHECK (
    rotation_deg IS NULL OR (rotation_deg >= -360 AND rotation_deg <= 360)
  ),
  CONSTRAINT album_page_slots_variant_requires_sticker CHECK (
    variant_id IS NULL OR sticker_id IS NOT NULL
  ),
  CONSTRAINT album_page_slots_non_sticker_slots_empty CHECK (
    slot_kind NOT IN ('gap', 'decoration') OR (sticker_id IS NULL AND variant_id IS NULL)
  ),
  CONSTRAINT album_page_slots_page_fkey
    FOREIGN KEY (page_id, album_id)
    REFERENCES album_pages(id, album_id)
    ON DELETE CASCADE,
  -- En PostgreSQL 15+, ON DELETE SET NULL (col) solo admite columnas de la propia FK,
  -- por lo que album_page_slots_sticker_fkey no puede incluir variant_id en su lista.
  -- Para anular sticker_id y variant_id atómicamente sin depender del orden de las FKs
  -- ni violar album_page_slots_variant_requires_sticker, el trigger BEFORE DELETE sobre
  -- stickers limpia ambas columnas antes de ejecutar las acciones referenciales.
  CONSTRAINT album_page_slots_sticker_fkey
    FOREIGN KEY (sticker_id, album_id)
    REFERENCES stickers(id, album_id)
    ON DELETE NO ACTION,
  CONSTRAINT album_page_slots_variant_fkey
    FOREIGN KEY (variant_id, sticker_id)
    REFERENCES sticker_variants(id, sticker_id)
    ON DELETE SET NULL (variant_id)
);

CREATE OR REPLACE FUNCTION clear_album_page_slots_on_sticker_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE album_page_slots
  SET sticker_id = NULL,
      variant_id = NULL
  WHERE sticker_id = OLD.id;

  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_stickers_clear_page_slots_before_delete
  BEFORE DELETE ON stickers
  FOR EACH ROW
  EXECUTE FUNCTION clear_album_page_slots_on_sticker_delete();

-- ============================================================================
-- 5. Propuestas de creación y materiales de entrada
-- ============================================================================

CREATE TABLE catalog_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id uuid NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  source_type catalog_proposal_source NOT NULL,
  status catalog_proposal_status NOT NULL DEFAULT 'draft',
  source_summary text NULL,
  validation_report jsonb NULL,
  ai_metadata jsonb NULL,
  created_by uuid NULL,
  reviewed_by uuid NULL,
  reviewed_at timestamptz NULL,
  review_notes text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT catalog_proposals_id_album_unique UNIQUE (id, album_id),
  CONSTRAINT catalog_proposals_resolution_requires_reviewer CHECK (
    status NOT IN ('approved', 'rejected') OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
  )
);

CREATE TABLE catalog_proposal_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id uuid NOT NULL,
  album_id uuid NOT NULL,
  material_type text NOT NULL,
  asset_id uuid NULL,
  external_ref text NULL,
  original_filename text NULL,
  metadata jsonb NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT catalog_proposal_materials_source_present CHECK (
    asset_id IS NOT NULL OR external_ref IS NOT NULL
  ),
  CONSTRAINT catalog_proposal_materials_proposal_fkey
    FOREIGN KEY (proposal_id, album_id)
    REFERENCES catalog_proposals(id, album_id)
    ON DELETE CASCADE,
  CONSTRAINT catalog_proposal_materials_asset_fkey
    FOREIGN KEY (asset_id, album_id)
    REFERENCES catalog_assets(id, album_id)
    ON DELETE NO ACTION
    DEFERRABLE INITIALLY DEFERRED
);

-- ============================================================================
-- 6. Índices (evitando duplicar los generados por restricciones UNIQUE)
-- ============================================================================

CREATE INDEX idx_albums_status_title
  ON albums (status, title);

CREATE INDEX idx_album_nodes_album_parent_sort
  ON album_nodes (album_id, parent_node_id, sort_order);

CREATE INDEX idx_stickers_album_visible_code
  ON stickers (album_id, visible_code);

CREATE INDEX idx_stickers_album_rarity
  ON stickers (album_id, rarity_id)
  WHERE rarity_id IS NOT NULL;

CREATE INDEX idx_sticker_variants_sticker_sort
  ON sticker_variants (sticker_id, sort_order);

CREATE INDEX idx_album_page_slots_sticker
  ON album_page_slots (sticker_id)
  WHERE sticker_id IS NOT NULL;

CREATE INDEX idx_catalog_proposals_album_created
  ON catalog_proposals (album_id, created_at DESC);

CREATE INDEX idx_catalog_proposals_status_created
  ON catalog_proposals (status, created_at DESC);

CREATE INDEX idx_catalog_assets_album
  ON catalog_assets (album_id);
