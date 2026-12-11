# Kromly · Diseño del modelo de datos del catálogo

## 1. Objetivo y alcance

Este documento define el diseño lógico-relacional para PostgreSQL (sobre Supabase) del **catálogo compartido de álbumes de Kromly**, alineado con las decisiones aprobadas en [05-arquitectura-y-modelo-conceptual.md](../definicion-producto/05-arquitectura-y-modelo-conceptual.md), el [backlog candidato](../definicion-producto/02-backlog-candidato.md) y los [flujos UX/UI](../definicion-producto/04-flujos-y-sistema-ux-ui.md).

### Qué cubre este diseño

- Álbumes y su ciclo de vida administrativo (`draft`, `in_review`, `published`, con soporte preparado para futura retirada/archivo).
- Estructura lógica jerárquica y opcional: cromos en la raíz, secciones, subsecciones y cromos dentro de secciones en un único modelo.
- Identidad interna estable de cada cromo, independiente de su código visible, numeración y orden.
- Tipos de cromo (`standard` / `special`), rarezas y variantes opcionales.
- Disposición física separada: páginas del álbum y posiciones/huecos con soporte para tamaños, geometría y composiciones.
- Recursos visuales del catálogo asociados a álbumes, cromos, variantes y páginas.
- Propuestas de creación del catálogo (manual, importación de ficheros y asistencia de IA) convergiendo en el mismo flujo de borrador, revisión administrativa, aprobación y publicación.
- Preparación de claves estables para enlazar en el futuro con colecciones personales sin que las modificaciones del catálogo sobrescriban el estado personal de los cromos de cada usuario.
- Ampliación conceptual (sin migraciones SQL todavía) del sistema de identidad, roles de tres niveles (**Superadministrador (Power)**, **Administrador**, **Usuario normal**), permisos, separación entre colecciones administradas por la plataforma y colecciones personales, y consulta de faltas entre usuarios para intercambio sin mensajería.
- Estrategia de protección mediante restricciones SQL, lógica transaccional y Supabase RLS.

### Qué queda fuera de alcance

- Diseño de tablas concretas y migraciones SQL ejecutables para identidad/roles, colecciones personales, enlaces compartidos o consulta de faltas (se mantienen a nivel conceptual y con frontera limpia mediante las claves estables del catálogo hasta cerrar las ambigüedades pendientes).
- Escritura de migraciones SQL ejecutables o creación de proyectos/recursos en Supabase.
- Funcionalidades sociales no aprobadas (foro, conversaciones privadas, chat o mensajería).
- Definición cerrada de reglas de producto aún pendientes (se señalan explícitamente en la sección 9).

---

## 2. Principios del diseño

1. **Identidad interna estable (`uuid`):** Todas las entidades principales usan `uuid` generado internamente como clave primaria. El código impreso (`visible_code`), el título y el orden de presentación pueden corregirse sin romper referencias futuras desde colecciones personales.
2. **Modelo único flexible sin categorías paralelas:** Un álbum sencillo (lista plana de cromos), uno medio (secciones de un nivel) y uno complejo (secciones anidadas, cromos directos en raíz, variantes y páginas físicas) utilizan exactamente las mismas tablas. No existe un sistema paralelo de categorías.
3. **Separación entre estructura lógica y disposición física:** El árbol de contenido (`album_nodes`, `album_sections`, `stickers`) es independiente de las páginas y huecos físicos (`album_pages`, `album_page_slots`). Un álbum puede publicarse sin definir páginas físicas.
4. **Opcionalidad real:** No se obliga a crear secciones, rarezas, variantes ni páginas físicas cuando un álbum no las necesita.
5. **Códigos visibles no restrictivos:** `visible_code` se almacena como `text` y no es clave primaria ni único por defecto, permitiendo numeraciones numéricas, alfabéticas, mixtas o códigos repetidos mientras no se cierre la regla de unicidad en producto.
6. **Convergencia de vías de creación:** Las entradas manual, importada y asistida por IA alimentan el mismo modelo de álbum en estado `draft` y quedan trazadas en `catalog_proposals`. Ninguna vía automática puede publicar sin aprobación administrativa explícita.
7. **Integridad garantizada en base de datos:** La pertenencia al mismo álbum y la validez estructural (por ejemplo, que solo una sección pueda ser nodo padre) se fuerzan mediante claves foráneas compuestas y restricciones SQL, no solo desde la interfaz Angular.
8. **Separación estricta entre catálogo compartido y colecciones personales:** El catálogo compartido (álbumes, cromos y colecciones administradas por la plataforma) está separado de las colecciones personales de los usuarios. Las modificaciones del catálogo nunca sobrescriben el estado personal de los cromos de cada usuario.
9. **Autorización en tres niveles impuesta en backend:** La interfaz Angular muestra u oculta opciones según el rol (**Superadministrador (Power)**, **Administrador**, **Usuario normal**), pero la seguridad real se impone en Supabase mediante RLS y controles de backend; ningún usuario puede modificar sus propios permisos ni elevar su rol.

---

## 3. Diagrama de entidades y relaciones

```mermaid
erDiagram
    albums ||--o{ catalog_proposals : "se origina o edita via"
    catalog_proposals ||--o{ catalog_proposal_materials : "adjunta"
    albums ||--o{ album_nodes : "contiene"
    album_nodes ||--o{ album_nodes : "parent_node_id (solo section)"
    album_nodes ||--o| album_sections : "especializa (section)"
    album_nodes ||--o| stickers : "especializa (sticker)"
    albums ||--o{ album_rarities : "define (opcional)"
    album_rarities ||--o{ stickers : "clasifica (opcional)"
    stickers ||--o{ sticker_variants : "tiene (opcional)"
    album_rarities ||--o{ sticker_variants : "clasifica (opcional)"
    albums ||--o{ album_pages : "tiene (opcional)"
    album_pages ||--o{ album_page_slots : "contiene"
    stickers ||--o{ album_page_slots : "ocupa (opcional)"
    sticker_variants ||--o{ album_page_slots : "ocupa (opcional)"
    albums ||--o{ catalog_assets : "almacena recursos"
    catalog_assets ||--o{ albums : "cover_asset_id"
    catalog_assets ||--o{ stickers : "image_asset_id"
    catalog_assets ||--o{ sticker_variants : "image_asset_id"
    catalog_assets ||--o{ album_pages : "background_asset_id"
    catalog_assets ||--o{ catalog_proposal_materials : "asset_id"
```

---

## 4. Definición de tablas, columnas y tipos PostgreSQL

### Tipos enumerados propuestos

| Tipo ENUM | Valores | Uso |
|---|---|---|
| `catalog_album_status` | `'draft'`, `'in_review'`, `'published'`, `'archived'` | Estado del ciclo de vida del álbum. (`'archived'` queda preparado para futura política de retirada sin borrado destructivo). |
| `catalog_node_type` | `'section'`, `'sticker'` | Discriminador del nodo en el árbol lógico del álbum. |
| `catalog_sticker_kind` | `'standard'`, `'special'` | Distinción básica entre cromo normal y especial. |
| `catalog_proposal_source` | `'manual'`, `'import'`, `'ai_assisted'` | Origen de la propuesta de catálogo. |
| `catalog_proposal_status` | `'draft'`, `'in_review'`, `'approved'`, `'rejected'` | Estado de revisión de la propuesta. |
| `catalog_page_kind` | `'single'`, `'double_spread'`, `'cover'`, `'insert'` | Tipo de página física. |
| `catalog_slot_kind` | `'sticker'`, `'gap'`, `'decoration'`, `'composite_piece'` | Naturaleza del hueco dentro de una página. |
| `catalog_asset_kind` | `'album_cover'`, `'sticker_image'`, `'variant_image'`, `'page_background'`, `'proposal_reference'` | Rol del recurso visual/fichero en Storage. |

---

### 4.1. `albums`

Entidad raíz del catálogo compartido.

| Columna | Tipo PostgreSQL | Nulabilidad | Default | Descripción |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | Identificador interno estable del álbum. |
| `title` | `text` | `NOT NULL` | — | Título principal del álbum. |
| `subtitle` | `text` | `NULL` | `NULL` | Subtítulo o edición descriptiva opcional. |
| `description` | `text` | `NULL` | `NULL` | Descripción opcional. |
| `publisher` | `text` | `NULL` | `NULL` | Editorial o marca opcional. |
| `release_year` | `smallint` | `NULL` | `NULL` | Año de publicación opcional. |
| `status` | `catalog_album_status` | `NOT NULL` | `'draft'` | Estado administrativo (`draft`, `in_review`, `published`, `archived`). |
| `cover_asset_id` | `uuid` | `NULL` | `NULL` | Referencia opcional a portada en `catalog_assets`. |
| `created_by` | `uuid` | `NULL` | `NULL` | Identificador de la cuenta creadora (pendiente de decisión de auth). |
| `reviewed_by` | `uuid` | `NULL` | `NULL` | Administrador que revisó el álbum. |
| `published_by` | `uuid` | `NULL` | `NULL` | Administrador que aprobó y publicó el álbum. |
| `published_at` | `timestamptz` | `NULL` | `NULL` | Fecha y hora de publicación. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de creación. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de última actualización. |

---

### 4.2. `album_nodes`

Árbol unificado de estructura lógica del álbum. Permite que cromos y secciones coexistan tanto en la raíz (`parent_node_id IS NULL`) como dentro de cualquier sección, compartiendo un orden explícito común (`sort_order`) independiente del código impreso.

| Columna | Tipo PostgreSQL | Nulabilidad | Default / Generación | Descripción |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | Identificador estable del nodo. |
| `album_id` | `uuid` | `NOT NULL` | — | Álbum al que pertenece el nodo. |
| `parent_node_id` | `uuid` | `NULL` | `NULL` | Nodo padre (`NULL` si está en la raíz del álbum). |
| `parent_node_type` | `catalog_node_type` | `NOT NULL` | `GENERATED ALWAYS AS ('section'::catalog_node_type) STORED` | Columna técnica fija (con cast explícito a enum) para forzar por FK que el padre sea siempre `'section'`. |
| `node_type` | `catalog_node_type` | `NOT NULL` | — | Tipo de nodo: `'section'` o `'sticker'`. |
| `sort_order` | `integer` | `NOT NULL` | `0` | Orden relativo entre hermanos bajo el mismo padre (o raíz). |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de creación. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de actualización. |

---

### 4.3. `album_sections`

Datos propios de los nodos de tipo `'section'`.

| Columna | Tipo PostgreSQL | Nulabilidad | Default | Descripción |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | — | Clave primaria compartida con `album_nodes.id`. |
| `album_id` | `uuid` | `NOT NULL` | — | Álbum al que pertenece (para integridad por FK compuesta). |
| `node_type` | `catalog_node_type` | `NOT NULL` | `'section'` | Fijado a `'section'` por `CHECK`. |
| `code` | `text` | `NULL` | `NULL` | Código o prefijo visible opcional de la sección. |
| `title` | `text` | `NOT NULL` | — | Nombre visible de la sección/subsección. |
| `description` | `text` | `NULL` | `NULL` | Descripción opcional. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de creación. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de actualización. |

---

### 4.4. `album_rarities`

Catálogo opcional de rarezas o clasificaciones especiales definidas por álbum (por ejemplo: *Normal*, *Brillante*, *Holográfico*, *Escudo*, *Edición Limitada*).

| Columna | Tipo PostgreSQL | Nulabilidad | Default | Descripción |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | Identificador estable de la rareza. |
| `album_id` | `uuid` | `NOT NULL` | — | Álbum en el que aplica esta rareza. |
| `code` | `text` | `NULL` | `NULL` | Código corto opcional. |
| `name` | `text` | `NOT NULL` | — | Nombre visible de la rareza. |
| `description` | `text` | `NULL` | `NULL` | Descripción opcional. |
| `sort_order` | `integer` | `NOT NULL` | `0` | Orden de presentación. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de creación. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de actualización. |

---

### 4.5. `stickers`

Datos propios de los nodos de tipo `'sticker'`. Su `id` es la **identidad interna estable** a la que apuntarán en el futuro las colecciones personales.

| Columna | Tipo PostgreSQL | Nulabilidad | Default | Descripción |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | — | Clave primaria compartida con `album_nodes.id`. Identidad estable del cromo. |
| `album_id` | `uuid` | `NOT NULL` | — | Álbum al que pertenece. |
| `node_type` | `catalog_node_type` | `NOT NULL` | `'sticker'` | Fijado a `'sticker'` por `CHECK`. |
| `visible_code` | `text` | `NULL` | `NULL` | Número o código impreso visible (`'1'`, `'001'`, `'A1'`, `'ESC-1'`, etc.). No es único por defecto. |
| `title` | `text` | `NOT NULL` | — | Nombre o título del cromo. |
| `subtitle` | `text` | `NULL` | `NULL` | Subtítulo o dato secundario opcional (equipo, personaje, serie). |
| `description` | `text` | `NULL` | `NULL` | Descripción opcional. |
| `sticker_kind` | `catalog_sticker_kind` | `NOT NULL` | `'standard'` | `'standard'` (normal) o `'special'` (especial). |
| `rarity_id` | `uuid` | `NULL` | `NULL` | Rareza opcional del mismo álbum (`album_rarities`). |
| `image_asset_id` | `uuid` | `NULL` | `NULL` | Imagen principal opcional en `catalog_assets`. |
| `is_active` | `boolean` | `NOT NULL` | `true` | Marca de vigencia lógica para futura política de archivo sin borrado físico. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de creación. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de actualización. |

---

### 4.6. `sticker_variants`

Variantes opcionales vinculadas a un cromo (por ejemplo, versión normal vs. holográfica/dorada/paralela). Si un cromo no tiene variantes, no existen filas en esta tabla.

| Columna | Tipo PostgreSQL | Nulabilidad | Default | Descripción |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | Identificador interno estable de la variante. |
| `sticker_id` | `uuid` | `NOT NULL` | — | Cromo base al que pertenece. |
| `album_id` | `uuid` | `NOT NULL` | — | Álbum al que pertenece (integridad compuesta). |
| `code` | `text` | `NULL` | `NULL` | Código o sufijo visible opcional. |
| `name` | `text` | `NOT NULL` | — | Nombre descriptivo de la variante. |
| `description` | `text` | `NULL` | `NULL` | Descripción opcional. |
| `rarity_id` | `uuid` | `NULL` | `NULL` | Rareza específica opcional de la variante. |
| `image_asset_id` | `uuid` | `NULL` | `NULL` | Imagen específica opcional de la variante. |
| `sort_order` | `integer` | `NOT NULL` | `0` | Orden de presentación entre variantes del cromo. |
| `is_active` | `boolean` | `NOT NULL` | `true` | Marca de vigencia lógica. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de creación. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de actualización. |

---

### 4.7. `album_pages`

Representación física opcional del álbum en páginas. Totalmente desacoplada de `album_nodes`.

| Columna | Tipo PostgreSQL | Nulabilidad | Default | Descripción |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | Identificador estable de la página. |
| `album_id` | `uuid` | `NOT NULL` | — | Álbum al que pertenece. |
| `page_number` | `integer` | `NOT NULL` | — | Posición ordinal física de la página (`>= 1`). |
| `page_label` | `text` | `NULL` | `NULL` | Etiqueta visible opcional (`'1'`, `'2-3'`, `'Póster central'`). |
| `page_kind` | `catalog_page_kind` | `NOT NULL` | `'single'` | Tipo de página (`single`, `double_spread`, `cover`, `insert`). |
| `layout_width` | `numeric(8,2)` | `NULL` | `NULL` | Ancho lógico opcional para maquetación. |
| `layout_height` | `numeric(8,2)` | `NULL` | `NULL` | Alto lógico opcional para maquetación. |
| `background_asset_id` | `uuid` | `NULL` | `NULL` | Imagen de fondo opcional de la página. |
| `metadata` | `jsonb` | `NULL` | `NULL` | Metadatos extensibles de composición hasta cerrar especificación geométrica. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de creación. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de actualización. |

---

### 4.8. `album_page_slots`

Posiciones o huecos dentro de una página física. Permite representar distintos tamaños, coordenadas, rotaciones, huecos vacíos (`gap`), piezas de composición (`composite_piece`) y asociar opcionalmente un cromo o variante.

| Columna | Tipo PostgreSQL | Nulabilidad | Default | Descripción |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | Identificador estable del hueco/posición. |
| `page_id` | `uuid` | `NOT NULL` | — | Página física a la que pertenece. |
| `album_id` | `uuid` | `NOT NULL` | — | Álbum al que pertenece (garantiza que cromo y página son del mismo álbum). |
| `slot_order` | `integer` | `NOT NULL` | `0` | Orden de lectura/tabulación dentro de la página. |
| `slot_kind` | `catalog_slot_kind` | `NOT NULL` | `'sticker'` | Tipo de hueco (`sticker`, `gap`, `decoration`, `composite_piece`). |
| `sticker_id` | `uuid` | `NULL` | `NULL` | Cromo asociado (nulo si es `gap` o `decoration`). |
| `variant_id` | `uuid` | `NULL` | `NULL` | Variante específica asociada (opcional, requiere `sticker_id`). |
| `pos_x` | `numeric(8,2)` | `NULL` | `NULL` | Coordenada X opcional en la página. |
| `pos_y` | `numeric(8,2)` | `NULL` | `NULL` | Coordenada Y opcional en la página. |
| `width` | `numeric(8,2)` | `NULL` | `NULL` | Ancho del hueco opcional. |
| `height` | `numeric(8,2)` | `NULL` | `NULL` | Alto del hueco opcional. |
| `rotation_deg` | `numeric(5,2)` | `NULL` | `NULL` | Rotación opcional en grados. |
| `size_preset` | `text` | `NULL` | `NULL` | Etiqueta de tamaño opcional (`standard`, `wide`, `tall`, `double`, etc.). |
| `composition_group` | `text` | `NULL` | `NULL` | Identificador opcional para agrupar huecos de una misma composición o puzzle. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de creación. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de actualización. |

---

### 4.9. `catalog_assets`

Registro de metadatos de recursos visuales y ficheros almacenados en Supabase Storage pertenecientes al catálogo.

| Columna | Tipo PostgreSQL | Nulabilidad | Default | Descripción |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | Identificador estable del recurso. |
| `album_id` | `uuid` | `NOT NULL` | — | Álbum propietario del recurso (obligatorio para aislar RLS, limpieza y FKs compuestas por álbum). |
| `asset_kind` | `catalog_asset_kind` | `NOT NULL` | — | Propósito del recurso. |
| `storage_bucket` | `text` | `NOT NULL` | — | Nombre del bucket en Storage. |
| `storage_path` | `text` | `NOT NULL` | — | Ruta del objeto en Storage. |
| `mime_type` | `text` | `NOT NULL` | — | Tipo MIME verificado. |
| `byte_size` | `bigint` | `NULL` | `NULL` | Tamaño en bytes. |
| `width_px` | `integer` | `NULL` | `NULL` | Ancho en píxeles (si es imagen). |
| `height_px` | `integer` | `NULL` | `NULL` | Alto en píxeles (si es imagen). |
| `alt_text` | `text` | `NULL` | `NULL` | Texto alternativo accesible opcional. |
| `created_by` | `uuid` | `NULL` | `NULL` | Cuenta que subió el recurso. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de alta. |

---

### 4.10. `catalog_proposals` y `catalog_proposal_materials`

Trazabilidad de las vías de creación del catálogo (`manual`, `import`, `ai_assisted`) y de su flujo de revisión administrativa.

#### `catalog_proposals`

| Columna | Tipo PostgreSQL | Nulabilidad | Default | Descripción |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | Identificador de la propuesta. |
| `album_id` | `uuid` | `NOT NULL` | — | Álbum en borrador/revisión asociado. |
| `source_type` | `catalog_proposal_source` | `NOT NULL` | — | Vía de origen: `'manual'`, `'import'` o `'ai_assisted'`. |
| `status` | `catalog_proposal_status` | `NOT NULL` | `'draft'` | Estado de la propuesta (`draft`, `in_review`, `approved`, `rejected`). |
| `source_summary` | `text` | `NULL` | `NULL` | Resumen legible del origen o lote. |
| `validation_report` | `jsonb` | `NULL` | `NULL` | Advertencias, duplicados detectados o errores de validación. |
| `ai_metadata` | `jsonb` | `NULL` | `NULL` | Metadatos de extracción/asistencia cuando `source_type = 'ai_assisted'`. |
| `created_by` | `uuid` | `NULL` | `NULL` | Cuenta o proceso que inició la propuesta. |
| `reviewed_by` | `uuid` | `NULL` | `NULL` | Administrador que revisó la propuesta. |
| `reviewed_at` | `timestamptz` | `NULL` | `NULL` | Fecha de revisión/resolución. |
| `review_notes` | `text` | `NULL` | `NULL` | Notas de revisión o motivo de rechazo. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de creación. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de actualización. |

#### `catalog_proposal_materials`

| Columna | Tipo PostgreSQL | Nulabilidad | Default | Descripción |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | Identificador del material aportado. |
| `proposal_id` | `uuid` | `NOT NULL` | — | Propuesta a la que pertenece. |
| `album_id` | `uuid` | `NOT NULL` | — | Álbum asociado a la propuesta (para garantizar FKs compuestas de recursos del mismo álbum). |
| `material_type` | `text` | `NOT NULL` | — | Tipo de material (`csv`, `json`, `pdf`, `image`, `url_reference`, etc.). |
| `asset_id` | `uuid` | `NULL` | `NULL` | Referencia a fichero subido en `catalog_assets`. |
| `external_ref` | `text` | `NULL` | `NULL` | Referencia externa opcional si aplica. |
| `original_filename` | `text` | `NULL` | `NULL` | Nombre original del archivo aportado. |
| `metadata` | `jsonb` | `NULL` | `NULL` | Metadatos auxiliares de extracción/importación. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de incorporación. |

---

## 5. Claves primarias y foráneas

| Tabla | Clave primaria (PK) | Claves únicas auxiliares (para FKs compuestas) | Claves foráneas (FK) |
|---|---|---|---|
| `albums` | `(id)` | — | `(cover_asset_id, id)` -> `catalog_assets(id, album_id) ON DELETE SET NULL (cover_asset_id)` *(permite `cover_asset_id = NULL` sin afectar `albums.id`; al crear el álbum se inserta con `cover_asset_id = NULL` y se actualiza tras subir la portada)* |
| `album_nodes` | `(id)` | `UNIQUE (id, album_id, node_type)` | `album_id` -> `albums(id) ON DELETE CASCADE`<br>`(parent_node_id, album_id, parent_node_type)` -> `album_nodes(id, album_id, node_type) ON DELETE CASCADE` |
| `album_sections` | `(id)` | — | `(id, album_id, node_type)` -> `album_nodes(id, album_id, node_type) ON DELETE CASCADE` |
| `album_rarities` | `(id)` | `UNIQUE (id, album_id)` | `album_id` -> `albums(id) ON DELETE CASCADE` |
| `stickers` | `(id)` | `UNIQUE (id, album_id)` | `(id, album_id, node_type)` -> `album_nodes(id, album_id, node_type) ON DELETE CASCADE`<br>`(rarity_id, album_id)` -> `album_rarities(id, album_id) ON DELETE SET NULL (rarity_id)`<br>`(image_asset_id, album_id)` -> `catalog_assets(id, album_id) ON DELETE SET NULL (image_asset_id)` |
| `sticker_variants` | `(id)` | `UNIQUE (id, sticker_id)` | `(sticker_id, album_id)` -> `stickers(id, album_id) ON DELETE CASCADE`<br>`(rarity_id, album_id)` -> `album_rarities(id, album_id) ON DELETE SET NULL (rarity_id)`<br>`(image_asset_id, album_id)` -> `catalog_assets(id, album_id) ON DELETE SET NULL (image_asset_id)` |
| `album_pages` | `(id)` | `UNIQUE (id, album_id)` | `album_id` -> `albums(id) ON DELETE CASCADE`<br>`(background_asset_id, album_id)` -> `catalog_assets(id, album_id) ON DELETE SET NULL (background_asset_id)` |
| `album_page_slots` | `(id)` | — | `(page_id, album_id)` -> `album_pages(id, album_id) ON DELETE CASCADE`<br>`(sticker_id, album_id)` -> `stickers(id, album_id) ON DELETE SET NULL (sticker_id)`<br>`(variant_id, sticker_id)` -> `sticker_variants(id, sticker_id) ON DELETE SET NULL (variant_id)` |
| `catalog_assets` | `(id)` | `UNIQUE (id, album_id)`<br>`UNIQUE (storage_bucket, storage_path)` | `album_id` -> `albums(id) ON DELETE CASCADE` |
| `catalog_proposals` | `(id)` | `UNIQUE (id, album_id)` | `album_id` -> `albums(id) ON DELETE CASCADE` |
| `catalog_proposal_materials` | `(id)` | — | `(proposal_id, album_id)` -> `catalog_proposals(id, album_id) ON DELETE CASCADE`<br>`(asset_id, album_id)` -> `catalog_assets(id, album_id) ON DELETE NO ACTION DEFERRABLE INITIALLY DEFERRED` *(impide borrar directamente un recurso si sigue referenciado por un material de propuesta, evitando incumplir `CHECK (asset_id IS NOT NULL OR external_ref IS NOT NULL)`; al ser diferida, permite el borrado en cascada completo desde `albums`)* |

> **Compatibilidad PostgreSQL de `ON DELETE SET NULL (columna)`:** Todas las FKs compuestas opcionales con anulación (`albums`, `stickers`, `sticker_variants`, `album_pages`, `album_page_slots`) usan la sintaxis `ON DELETE SET NULL (columna_opcional)` (disponible en PostgreSQL 15+, motor de Supabase) para anular **únicamente** la referencia opcional y preservar intactas las columnas obligatorias de pertenencia (`album_id`, `sticker_id`, `albums.id`). Asimismo, gracias al comportamiento `MATCH SIMPLE` de PostgreSQL, cuando la columna opcional es `NULL` la FK compuesta no exige coincidencia.

> **Alcance de `asset_kind` en las FKs de recursos visuales:** Las FKs compuestas hacia `catalog_assets(id, album_id)` garantizan que el recurso pertenece al mismo álbum, **pero no validan por sí solas la compatibilidad de `asset_kind` con su uso concreto** (por ejemplo, que `albums.cover_asset_id` apunte a `'album_cover'` o `stickers.image_asset_id` a `'sticker_image'`). Esa compatibilidad deberá validarse mediante restricciones adicionales (como FKs compuestas incluyendo `asset_kind`) o lógica transaccional, según se concrete en el diseño de migraciones.

> **Nota sobre la futura relación con colecciones personales:** Cuando se diseñen las tablas de colecciones, cada colección personal se vinculará conceptualmente a un álbum, referenciando `albums(id)` (idealmente con `ON DELETE RESTRICT` para impedir borrados accidentales de álbumes con colecciones activas); sus registros personales referenciarán `stickers(id)` (también con `ON DELETE RESTRICT`). La relación con una posible colección administrada por la plataforma queda pendiente (sección 9).

---

## 6. Restricciones e índices

### Restricciones `CHECK` relevantes

- **`albums`:**
  - `CHECK (char_length(trim(title)) > 0)`
  - `CHECK (release_year IS NULL OR release_year BETWEEN 1850 AND 2100)`
  - `CHECK (status <> 'published' OR published_at IS NOT NULL)` (exige marca temporal al publicar, pero permite pasar a `'archived'` conservando `published_at` como histórico).
  - `CHECK (status NOT IN ('draft', 'in_review') OR published_at IS NULL)` (un borrador o elemento en revisión inicial no debe figurar como publicado).
- **`album_nodes`:**
  - `CHECK (parent_node_id IS DISTINCT FROM id)` (evita autorreferencia directa).
  - `CHECK (sort_order >= 0)`
  - *Nota de especialización completa:* Las FKs de `album_sections` y `stickers` hacia `album_nodes` impiden que un nodo tenga un subtipo equivocado o doble, pero no bastan por sí solas en SQL estándar para impedir un `album_nodes` huérfano sin fila en su tabla hija. Esto se garantiza mediante un `CONSTRAINT TRIGGER ... AFTER INSERT OR UPDATE OR DELETE ... DEFERRABLE INITIALLY DEFERRED` aplicado sobre las tres tablas (`album_nodes`, `album_sections` y `stickers`) que comprueba el estado final de las tres al terminar la transacción, sin depender exclusivamente de RPC para garantizar la integridad.
- **`album_sections`:**
  - `CHECK (node_type = 'section')`
  - `CHECK (char_length(trim(title)) > 0)`
- **`stickers`:**
  - `CHECK (node_type = 'sticker')`
  - `CHECK (char_length(trim(title)) > 0)`
- **`sticker_variants`:**
  - `CHECK (char_length(trim(name)) > 0)`
  - `CHECK (sort_order >= 0)`
- **`album_pages`:**
  - `CHECK (page_number >= 1)`
  - `CHECK (layout_width IS NULL OR layout_width > 0)`
  - `CHECK (layout_height IS NULL OR layout_height > 0)`
  - `UNIQUE (album_id, page_number)`
- **`album_page_slots`:**
  - `CHECK (slot_order >= 0)`
  - `CHECK (width IS NULL OR width > 0)`
  - `CHECK (height IS NULL OR height > 0)`
  - `CHECK (rotation_deg IS NULL OR (rotation_deg >= -360 AND rotation_deg <= 360))`
  - `CHECK (variant_id IS NULL OR sticker_id IS NOT NULL)` (imprescindible porque la FK compuesta `(variant_id, sticker_id)` usa `MATCH SIMPLE` y no validaría `variant_id` si `sticker_id` fuese `NULL`).
  - `CHECK (slot_kind NOT IN ('gap', 'decoration') OR (sticker_id IS NULL AND variant_id IS NULL))` (huecos vacíos y decoraciones no pueden referenciar cromos ni variantes).
  - `UNIQUE (page_id, slot_order)`
  - *Nota sobre huecos `'sticker'` y `'composite_piece'` sin cromo asignado:* Se permite `sticker_id IS NULL` en esta tabla para soportar maquetación en borrador o borrado previo de un cromo (`ON DELETE SET NULL (sticker_id)`). Si en producto se decide que un álbum publicado no puede tener huecos `'sticker'`/`'composite_piece'` sin `sticker_id`, esa regla se validará en la transición a `'published'` (RPC).
- **`catalog_assets`:**
  - `CHECK (char_length(trim(storage_bucket)) > 0)`
  - `CHECK (char_length(trim(storage_path)) > 0)`
  - `CHECK (char_length(trim(mime_type)) > 0)`
- **`catalog_proposals`:**
  - `CHECK (status NOT IN ('approved', 'rejected') OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL))`
- **`catalog_proposal_materials`:**
  - `CHECK (asset_id IS NOT NULL OR external_ref IS NOT NULL)` *(coherente con `ON DELETE NO ACTION DEFERRABLE INITIALLY DEFERRED` en `asset_id`: no se puede eliminar un `catalog_assets` referenciado mientras exista el material, evitando dejar ambos campos en `NULL`)*.

### Índices recomendados

- `albums (status, title)`: listado de álbumes publicados para usuarios y filtrado por estado en administración.
- `album_nodes (album_id, parent_node_id, sort_order)`: lectura ordenada de hijos de una sección o de la raíz del álbum.
- `stickers (album_id, visible_code)` (no único): búsqueda rápida por código visible dentro de un álbum.
- `stickers (album_id, rarity_id)` parcial `WHERE rarity_id IS NOT NULL`: filtrado opcional por rareza.
- `sticker_variants (sticker_id, sort_order)`: lectura de variantes de un cromo.
- `album_pages (album_id, page_number)`: navegación secuencial de páginas físicas.
- `album_page_slots (page_id, slot_order)` y `album_page_slots (sticker_id)` parcial `WHERE sticker_id IS NOT NULL`: carga de una página y localización física de un cromo.
- `catalog_proposals (album_id, created_at DESC)` y `catalog_proposals (status, created_at DESC)`: bandeja de revisión administrativa.
- `catalog_assets (album_id)`: gestión y políticas RLS de recursos por álbum.

---

## 7. Estrategia de Supabase RLS

El modelo separa qué garantiza **PostgreSQL a nivel estructural**, qué controlan las **políticas RLS**, y qué debe ejecutarse mediante **transacciones o funciones RPC** en servidor.

### 7.1. Reparto de responsabilidades

| Capa | Qué garantiza | Ejemplos concretos |
|---|---|---|
| **Restricciones SQL** | Integridad referencial y estructural, independientemente de quién escriba. | Un `sticker` nunca puede ser padre en `album_nodes`; rarezas, cromos, huecos y recursos visuales pertenecen siempre al mismo `album_id`; un álbum `published` tiene `published_at` y puede archivarse conservándolo; `variant_id` en un hueco exige `sticker_id`. |
| **Políticas RLS** | Quién puede leer o escribir cada fila según rol (`superadmin`, `admin`, `user`) y estado del álbum. | Usuarios normales (y anónimos si el catálogo básico público lo permite) solo leen filas cuyo álbum tenga `status = 'published'`. Solo administradores y superadministradores leen `draft`/`in_review` y ejecutan `INSERT`/`UPDATE`/`DELETE` sobre el catálogo compartido. Ningún usuario puede modificar sus propios permisos ni elevar su rol. |
| **Lógica transaccional / Triggers / RPC** | Operaciones compuestas, especialización completa de nodos, validación de `asset_kind`, validación previa a publicar, detección de ciclos profundos y control de acciones de IA. | *Constraint trigger* `DEFERRABLE INITIALLY DEFERRED` sobre `album_nodes`, `album_sections` y `stickers` que comprueba al cierre de la transacción que todo nodo tiene exactamente su fila correspondiente; validación de compatibilidad de `asset_kind` (si no se fija por FK compuesta); transición `in_review -> published` verificando cromo mínimo y huecos válidos; detección de ciclos al mover secciones; reordenación atómica de `sort_order`. |

### 7.2. Matriz de acceso esperada por tabla

- **`albums`, `album_nodes`, `album_sections`, `album_rarities`, `stickers`, `sticker_variants`, `album_pages`, `album_page_slots`, `catalog_assets`:**
  - `SELECT` (usuario normal autenticado): permitido **únicamente** cuando el álbum padre tiene `status = 'published'` (en el caso de tablas hijas, mediante `EXISTS (SELECT 1 FROM albums a WHERE a.id = tabla.album_id AND a.status = 'published')`).
  - `SELECT` (administrador / superadministrador): permitido para todos los estados (`draft`, `in_review`, `published`, `archived`).
  - `INSERT` / `UPDATE` / `DELETE`: **denegado por defecto** para usuarios normales; permitido **únicamente** a administradores y superadministradores.
- **`catalog_proposals` y `catalog_proposal_materials`:**
  - `SELECT` / `INSERT` / `UPDATE` / `DELETE`: **inaccesible para usuarios normales** (`false` por defecto). Acceso exclusivo para administradores y superadministradores (y, si en el futuro se habilita un proceso backend de importación/IA con clave de servicio controlada en servidor, nunca desde el navegador del usuario normal y sin capacidad de publicar).
- **Supabase Storage (`catalog_assets`):**
  - Las rutas de archivos asociados a álbumes en `draft`/`in_review` o a `proposal_reference` no deben exponerse en buckets públicos sin control; la lectura pública/autenticada de imágenes debe corresponder solo a recursos vinculados a álbumes `published`.

### 7.3. Ampliación conceptual: identidad, roles, permisos, colecciones personales y consulta de faltas

Sin diseñar todavía las migraciones SQL de estas nuevas entidades, el modelo conceptual que enmarca al catálogo contempla los siguientes elementos y reglas de autorización:

1. **Modelo de usuarios y roles en tres niveles** (cada cuenta tiene exactamente un único rol efectivo, mutuamente excluyente):
   - **Superadministrador (Power):** posee todos los permisos; puede nombrar y revocar administradores normales; pueden existir varios superadministradores de confianza; su alta y la de otros superadministradores se realiza **exclusivamente mediante scripts SQL en la base de datos**.
   - **Administrador:** es nombrado y revocado por un superadministrador; puede crear, consultar, editar y eliminar álbumes, cromos y colecciones administradas por la plataforma; nunca puede nombrar, revocar ni elevar roles de administrador o superadministrador.
   - **Usuario normal:** puede consultar el catálogo publicado, unirse a colecciones y gestionar su colección personal y sus álbumes, y consultar las faltas de otros usuarios en un mismo álbum cuando estos permitan compartir esa información; no tiene acceso a opciones de administración.
2. **Reglas de seguridad e inmutabilidad de permisos:**
   - La interfaz Angular muestra u oculta opciones según el rol, pero **la seguridad real se impone en Supabase mediante RLS y controles de backend**.
   - Ningún usuario puede modificar sus propios permisos ni elevar su rol (en ningún caso se derivan privilegios de atributos editables del perfil ni del email en cliente).
   - El mecanismo técnico concreto (tabla de asignación con exactamente un rol efectivo por cuenta, consultada con `SECURITY DEFINER`, funciones auxiliares en RLS o *custom claims* firmados en servidor, junto con la RPC/control backend para que solo un `superadmin` nombre o revoque a un `admin`) se definirá cuando se diseñen las migraciones correspondientes.
3. **Separación catálogo compartido vs. colecciones personales (y distinción pendiente):**
   - El catálogo compartido (álbumes, cromos y colecciones administradas por la plataforma) está separado de las colecciones personales de cada usuario.
   - Las modificaciones del catálogo nunca sobrescriben el estado personal de los cromos de cada usuario.
   - **Distinción pendiente sobre «colección»:** queda por concretar en producto la relación exacta entre las «colecciones administradas por la plataforma» (creadas/editadas/eliminadas por administradores y a las que los usuarios se unen) y el concepto de `albums` / colección personal del usuario. Se documenta la ambigüedad abierta en la sección 9 en lugar de inventar reglas o tablas.
4. **Consulta de faltas entre usuarios (intercambio sin mensajería):**
   - Un usuario normal puede consultar las faltas de otros usuarios en un mismo álbum únicamente cuando esos usuarios hayan permitido compartir esa información.
   - Esta capacidad da soporte al intercambio **sin mensajería, sin conversaciones privadas, sin chat y sin foro** en el alcance actual.
5. **Dependencias abiertas sobre el catálogo:**
   - **Lectura anónima vs. solo autenticada del catálogo publicado:** las políticas `SELECT` sobre álbumes `published` deberán especificar si aplican a `anon, authenticated` o solo a `authenticated`.
   - **Identidad de auditoría (`created_by`, `reviewed_by`, `published_by`):** cuando se cierre el esquema de cuentas/perfiles, estas columnas podrán enlazarse por clave foránea a la tabla de cuentas/perfiles aprobada.

---

## 8. Ejemplos de álbum sencillo, medio y complejo

### 8.1. Álbum sencillo (lista plana sin secciones ni páginas)

*Ejemplo: «Colección Clásica 50 cromos».*
- `albums`: 1 fila (`status = 'published'`).
- `album_nodes`: 50 filas con `parent_node_id = NULL`, `node_type = 'sticker'`, `sort_order = 1..50`.
- `stickers`: 50 filas con `visible_code = '1'..'50'`, `sticker_kind = 'standard'`, `rarity_id = NULL`.
- `album_sections`, `album_rarities`, `sticker_variants`, `album_pages`, `album_page_slots`: **0 filas**.

### 8.2. Álbum medio (secciones de un nivel y cromos especiales)

*Ejemplo: «Liga Nacional» con secciones por equipo y cromos especiales «Escudo».*
- `albums`: 1 fila.
- `album_rarities`: 2 filas opcionales (`Normal`, `Metalizado`).
- `album_nodes`:
  - 20 nodos `node_type = 'section'`, `parent_node_id = NULL`, `sort_order = 1..20`.
  - Por cada sección, 18 nodos `node_type = 'sticker'`, `parent_node_id = <id_seccion>`, `sort_order = 1..18`.
- `album_sections`: 20 filas.
- `stickers`: 360 filas; el primer cromo de cada sección tiene `sticker_kind = 'special'`, `rarity_id = <Metalizado>` y `visible_code = 'ESC-01'`.
- `sticker_variants`, `album_pages`, `album_page_slots`: **0 filas** si no se requiere layout físico ni variantes.

### 8.3. Álbum complejo (cromos en raíz + subsecciones + variantes + páginas físicas con huecos y composiciones)

*Ejemplo: «Edición Especial Multiverso».*
- `albums`: 1 fila.
- `album_nodes`:
  - `sort_order = 1`: nodo raíz `'sticker'` (`visible_code = '00'`, cromo promocional directo en raíz).
  - `sort_order = 2`: nodo raíz `'section'` («Capítulo 1»).
    - Hijo `sort_order = 1`: subsección `'section'` («Héroes»).
      - Hijos `sort_order = 1..10`: cromos `'sticker'`.
    - Hijo `sort_order = 2`: cromo directo dentro de «Capítulo 1» (`node_type = 'sticker'`).
- `sticker_variants`: el cromo `'00'` tiene 2 filas en `sticker_variants` («Edición Base» y «Holográfica Limitada»).
- `album_pages`:
  - Página 1 (`page_kind = 'cover'`).
  - Página 2 (`page_kind = 'double_spread'`, `page_label = '2-3'`).
- `album_page_slots` en Página 2:
  - `slot_order = 1`: `slot_kind = 'composite_piece'`, `sticker_id = <cromo_A>`, `composition_group = 'poster-central'`, `size_preset = 'wide'`.
  - `slot_order = 2`: `slot_kind = 'composite_piece'`, `sticker_id = <cromo_B>`, `composition_group = 'poster-central'`, `size_preset = 'wide'`.
  - `slot_order = 3`: `slot_kind = 'gap'`, `sticker_id = NULL` (hueco decorativo o reservado en la maquetación).

---

## 9. Decisiones pendientes y recomendaciones

Las siguientes cuestiones **no están aprobadas** y deben resolverse antes o durante la implementación de migraciones y formularios:

| Decisión pendiente | Estado | Recomendación técnica (propuesta no aprobada) |
|---|---|---|
| **Campos obligatorios definitivos** de álbum, sección y cromo | Abierta | Mantener obligatorios solo `title` en álbum/sección/cromo y `node_type`/`sort_order` en estructura; dejar `visible_code`, `publisher`, `release_year` y descripciones como opcionales inicialmente. |
| **Unicidad o duplicidad de `visible_code`** | Abierta | No imponer `UNIQUE (album_id, visible_code)` en SQL inicialmente; si se necesita control editorial, mostrar una advertencia en `catalog_proposals.validation_report` y decidir más adelante si se restringe por álbum o sección. |
| **Relación entre variantes y colecciones personales** | Abierta | Decidir antes de B-07 si una colección registra únicamente `sticker_id` o también `variant_id` opcional. El modelo actual ya dota de `id` estable a `sticker_variants` para soportar ambas opciones sin refactorizar el catálogo. |
| **Geometría y dimensiones de páginas y posiciones** | Abierta | Utilizar unidades normalizadas (p. ej. porcentaje `0..100` o cuadrícula lógica con `layout_width`/`layout_height`) en lugar de píxeles absolutos, facilitando el renderizado *responsive* móvil/escritorio. |
| **Tratamiento de huecos y páginas especiales** | Abierta | Confirmar si las páginas dobles (`double_spread`) se modelan como una única fila en `album_pages` con `page_label = '2-3'` (recomendado para composiciones cruzadas) o como dos páginas vinculadas. |
| **Formatos de importación y validaciones** | Abierta | Empezar con un formato tabular estricto (CSV/JSON con plantilla versionada) validado antes de persistir en borrador, registrando errores por fila en `validation_report`. |
| **Materiales que podrá aportar una propuesta asistida por IA** | Abierta | Almacenar los materiales originales en Storage bajo acceso restringido administrativo (`catalog_proposal_materials`) y exigir siempre paso por `draft` -> `in_review` antes de `published`. |
| **Política de conservación, archivo y eliminación de álbumes publicados** | Abierta | Evitar `DELETE` en cascada sobre álbumes publicados que ya tengan colecciones personales; usar `status = 'archived'` y `stickers.is_active = false` con `ON DELETE RESTRICT` desde las futuras tablas de colecciones. |
| **Prevención de ciclos profundos en `album_nodes`** | Técnica | Complementar el `CHECK (parent_node_id IS DISTINCT FROM id)` con un *trigger* `BEFORE INSERT OR UPDATE OF parent_node_id` que verifique ausencia de ciclos cuando se mueva una sección. |
| **Distinción entre colección administrada por la plataforma y colección personal** | Abierta | Aclarar en producto si una «colección administrada por la plataforma» (gestionada por administradores y a la que se unen los usuarios) es una agrupación superior a `albums` o coincide con el concepto de álbum publicado coleccionable, antes de diseñar tablas de colecciones personales. |
| **Esquema técnico de identidad, roles y nombramiento de administradores** | Abierta | Definir en una fase posterior (sin migraciones SQL todavía) la estructura de roles para soportar `superadmin` (alta exclusiva por script SQL), `admin` (nombrado/revocado solo por `superadmin`) y `user`, junto con políticas RLS que impidan auto-elevación de permisos. |
| **Modelo de permiso para consulta de faltas (intercambio sin mensajería)** | Abierta | Definir cómo otorga/revoca el usuario el permiso para compartir sus faltas en un mismo álbum y qué datos mínimos se exponen en lectura derivada RLS, manteniendo fuera de alcance foro, chat y mensajería privada. |

---

## 10. Orden propuesto para una futura implementación

Cuando se autorice pasar a implementación técnica (tras aprobar las decisiones pendientes mínimas y crear los entornos Supabase separados):

1. **Definición de identidad, roles y permisos:** acordar el mecanismo técnico de autenticación y roles en tres niveles (`superadmin` dado de alta solo vía scripts SQL, `admin` nombrado/revocado por `superadmin`, y `user`) junto con las funciones auxiliares para RLS.
2. **Migración 1 — Núcleo del catálogo y ciclo de vida:** tipos `ENUM`, `albums`, `catalog_assets` (metadatos) y políticas RLS iniciales (lectura de `published`, escritura solo admin/superadmin).
3. **Migración 2 — Estructura lógica:** `album_nodes`, `album_sections`, `album_rarities`, `stickers`, `sticker_variants`, *trigger* anti-ciclos en `album_nodes` y sus índices/RLS.
4. **Migración 3 — Disposición física opcional:** `album_pages` y `album_page_slots` con sus restricciones compuestas y RLS.
5. **Migración 4 — Propuestas y flujo de creación:** `catalog_proposals` y `catalog_proposal_materials` con RLS estrictamente administrativa.
6. **Diseño posterior de colecciones personales y consulta de faltas:** una vez resueltas las distinciones pendientes de producto, diseñar las migraciones SQL de identidad/roles, colecciones personales (protegiendo el estado personal frente a cambios del catálogo) y consulta de faltas compartidas sin mensajería.
7. **Pruebas de verificación en entorno aislado:** pruebas negativas de RLS (usuario anónimo y usuario normal intentando leer `draft`/`in_review`/`proposals`, mutar catálogo, elevar su rol o modificar permisos propios; administrador intentando nombrar/revocar administradores), pruebas de integridad compuesta entre álbumes distintos y pruebas de carga con álbum sencillo, medio y complejo sintéticos.
