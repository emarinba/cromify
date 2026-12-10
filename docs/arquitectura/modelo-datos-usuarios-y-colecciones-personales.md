# Kromly · Diseño del modelo de datos de usuarios, roles y colecciones personales

## 0. Objetivo, alcance y leyenda

Este documento define el **modelo lógico-relacional** de cuentas, perfiles, roles, colecciones personales, estado personal de los cromos y consulta voluntaria de faltantes, como continuación del [modelo de datos del catálogo](modelo-datos-catalogo.md) y del [modelo conceptual](../definicion-producto/05-arquitectura-y-modelo-conceptual.md).

Es un documento de diseño. **No contiene migraciones SQL, políticas RLS ejecutables ni conexión con Supabase.** Las sentencias SQL que aparecen son ilustrativas y sirven para fijar la intención, no para copiarlas.

Cada afirmación se marca con una de estas etiquetas:

- **[Aprobado]**: decisión de producto ya registrada en el modelo conceptual.
- **[Propuesta]**: recomendación técnica. No está aprobada.
- **[Pendiente]**: decisión que necesita aprobación antes de implementar.

---

## 1. Entidades y responsabilidad

| Entidad | Tipo | Responsabilidad |
|---|---|---|
| `auth_users` | Externa (Supabase Auth, esquema `auth`) | Identidad de la cuenta: credenciales, email y sesión. El modelo no la modifica. |
| `profiles` | Nueva | Datos personales mínimos de la cuenta. Relación 1:1 con `auth_users`. No guarda roles ni permisos. |
| `user_roles` | Nueva | Rol efectivo de cada cuenta (`user`, `admin`, `superadmin`). Una fila por cuenta. |
| `personal_collections` | Nueva | Colección personal de un usuario vinculada a un álbum publicado. Guarda la configuración de privacidad. |
| `personal_sticker_records` | Nueva | Estado personal de un cromo dentro de una colección: cuántos ejemplares posee. |
| `albums` | Catálogo (existente) | Álbum publicado al que se vincula una colección. No se modifica. |
| `stickers` | Catálogo (existente) | Identidad estable del cromo a la que apunta el registro personal. No se modifica. |

Las dos últimas filas son del catálogo y solo se referencian; el resto de tablas pertenece a este modelo.

---

## 2. Atributos y tipos de datos propuestos

### 2.1. Tipos enumerados

| Tipo | Valores | Estado |
|---|---|---|
| `user_role` | `'user'`, `'admin'`, `'superadmin'` | [Aprobado] (valores). [Propuesta] (tipo ENUM). |
| `collection_visibility` | `'private'`, `'public'` | [Propuesta]. El significado exacto de «pública» está pendiente (sección 11). |

### 2.2. `profiles`

| Columna | Tipo | Nulabilidad | Default | Descripción |
|---|---|---|---|---|
| `user_id` | `uuid` | `NOT NULL` | — | PK y FK a `auth_users(id)` con `ON DELETE CASCADE`. |
| `display_name` | `text` | `NULL` | `NULL` | Nombre visible opcional. No es necesario para compartir faltas [Aprobado, según el modelo conceptual]. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de alta del perfil. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de última modificación. |

Restricciones: `CHECK (display_name IS NULL OR char_length(trim(display_name)) > 0)`.

**No contiene `role`.** Un rol guardado en el perfil obligaría a proteger una columna dentro de una tabla que el propio usuario actualiza. Ver secciones 9.3 y 11.3.

### 2.3. `user_roles`

| Columna | Tipo | Nulabilidad | Default | Descripción |
|---|---|---|---|---|
| `user_id` | `uuid` | `NOT NULL` | — | PK y FK a `auth_users(id)` con `ON DELETE CASCADE`. Garantiza un único rol por cuenta. |
| `role` | `user_role` | `NOT NULL` | `'user'` | Rol efectivo de la cuenta. |
| `granted_by` | `uuid` | `NULL` | `NULL` | Cuenta que concedió el rol. `NULL` para altas por script o por el alta inicial. |
| `granted_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de concesión del rol actual. |

Restricciones:

- `PRIMARY KEY (user_id)`: exactamente un rol por cuenta. Cumple «exactamente un único rol efectivo».
- `granted_by` es FK a `auth_users(id)` con `ON DELETE SET NULL`.

### 2.4. `personal_collections`

| Columna | Tipo | Nulabilidad | Default | Descripción |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | Identificador estable de la colección. |
| `owner_id` | `uuid` | `NOT NULL` | — | Cuenta propietaria. FK a `auth_users(id)`, `ON DELETE CASCADE`. Inmutable tras la creación. |
| `album_id` | `uuid` | `NOT NULL` | — | Álbum publicado al que se vincula. FK a `albums(id)`, `ON DELETE RESTRICT`. Inmutable tras la creación. |
| `visibility` | `collection_visibility` | `NOT NULL` | `'private'` | Visibilidad de la colección [Propuesta: valor por defecto privado]. |
| `share_missing` | `boolean` | `NOT NULL` | `false` | Si el titular permite que otros usuarios del mismo álbum consulten sus faltantes [Propuesta: valor por defecto `false`]. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de creación. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de última modificación. |

Restricciones auxiliares (para FKs compuestas, igual que en el catálogo):

- `UNIQUE (id, owner_id)`
- `UNIQUE (id, album_id)`

**No se impone `UNIQUE (owner_id, album_id)`.** Si una cuenta puede tener una sola colección por álbum, esa restricción se añade cuando se apruebe (sección 11, pendiente 2).

### 2.5. `personal_sticker_records`

| Columna | Tipo | Nulabilidad | Default | Descripción |
|---|---|---|---|---|
| `id` | `uuid` | `NOT NULL` | `gen_random_uuid()` | Identificador interno del registro. |
| `collection_id` | `uuid` | `NOT NULL` | — | Colección a la que pertenece. |
| `owner_id` | `uuid` | `NOT NULL` | — | Propietario, copiado de la colección para RLS y consultas directas. Siempre coincide con el de la colección (FK compuesta). |
| `album_id` | `uuid` | `NOT NULL` | — | Álbum, copiado de la colección. Garantiza que el cromo pertenece al álbum de la colección (FK compuesta). |
| `sticker_id` | `uuid` | `NOT NULL` | — | Identidad estable del cromo en el catálogo. **Nunca** se usa `visible_code` ni la numeración. |
| `quantity` | `integer` | `NOT NULL` | `1` | Número de ejemplares que posee. Ver sección 6. |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de creación del registro. |
| `updated_at` | `timestamptz` | `NOT NULL` | `now()` | Fecha de última modificación. |

Restricciones:

- `CHECK (quantity >= 1)`: un registro existe solo si el usuario posee al menos un ejemplar (sección 6).
- `UNIQUE (collection_id, sticker_id)`: un único registro por cromo y colección. Las repeticiones se expresan con `quantity`, no con filas adicionales.
- `FOREIGN KEY (collection_id, owner_id) REFERENCES personal_collections(id, owner_id) ON DELETE CASCADE`.
- `FOREIGN KEY (collection_id, album_id) REFERENCES personal_collections(id, album_id) ON DELETE CASCADE`.
- `FOREIGN KEY (sticker_id, album_id) REFERENCES stickers(id, album_id) ON DELETE RESTRICT`.

Con estas tres FKs, un registro no puede apuntar a un cromo de otro álbum ni tener un propietario distinto al de su colección.

---

## 3. Relaciones y cardinalidades

| Relación | Cardinalidad | Comportamiento al borrar |
|---|---|---|
| `auth_users` → `profiles` | 1 : 1 | Cascada desde la cuenta. |
| `auth_users` → `user_roles` | 1 : 1 (exactamente un rol) | Cascada desde la cuenta. |
| `auth_users` → `personal_collections` | 1 : N | Cascada: al borrar la cuenta se borran sus colecciones. Ver pendiente 9. |
| `albums` → `personal_collections` | 1 : N | `RESTRICT`: no se puede borrar un álbum con colecciones. |
| `personal_collections` → `personal_sticker_records` | 1 : N | Cascada: al borrar la colección se borran sus registros. |
| `stickers` → `personal_sticker_records` | 1 : N | `RESTRICT`: no se puede borrar un cromo que tenga registros personales. |

Un cromo puede aparecer en muchas colecciones (una por usuario que lo posee o lo busca), y un álbum en muchas colecciones. Cada par (colección, cromo) aparece como máximo una vez.

---

## 4. Claves, unicidad e integridad

| Tabla | Clave primaria | Unicidad adicional | Reglas de integridad |
|---|---|---|---|
| `profiles` | `(user_id)` | — | `display_name` no vacío si existe. Sin columna de rol. |
| `user_roles` | `(user_id)` | — | `role` obligatorio. Solo cambian mediante funciones controladas (sección 9.6). |
| `personal_collections` | `(id)` | `UNIQUE (id, owner_id)`, `UNIQUE (id, album_id)` | `owner_id` y `album_id` inmutables. Requiere álbum en estado `published` al crearse (ver sección 5). |
| `personal_sticker_records` | `(id)` | `UNIQUE (collection_id, sticker_id)` | `quantity >= 1`. FKs compuestas que fuerzan propietario y álbum coherentes. |

### 4.1. Reglas adicionales

- **Inmutabilidad de propietario y álbum.** Un trigger `BEFORE UPDATE` rechaza cambios en `owner_id` y `album_id`. [Propuesta] Como alternativa más ligera, puede bastar con no conceder privilegio `UPDATE` sobre esas columnas al rol `authenticated`.
- **Coherencia de `updated_at`.** Mismo patrón que en el catálogo.
- **Protección de superadministradores.** Debe existir siempre al menos un `superadmin`. [Propuesta] Se comprueba en un trigger sobre `user_roles` en `UPDATE` y `DELETE`. Depende de la decisión de la pendiente 8.

---

## 5. Ciclo de vida de una colección personal

```
                 crear (álbum published)
  (no existe) ─────────────────────────────► Privada (sin registros)
                                                  │  ▲
                              añadir cromo       │  │  quitar último ejemplar
                                                  ▼  │
                                           Activa (con registros)
                                                  │
                            ┌─────────────────────┴──────────────────────┐
                            ▼                                            ▼
              Compartida: visibility = public            Faltas compartidas: share_missing = true
              y/o share_missing = true                   (se puede combinar con la anterior)
                            │                                            │
                            └──────────── revocar: volver a private/false ┘
                                                  │
                                                  ▼
                                   Eliminada por el titular
                       (cascada: se borran todos sus registros personales)
```

| Transición | Quién | Condición | Efecto |
|---|---|---|---|
| Crear | Usuario autenticado | El álbum existe y está `published`. [Propuesta] Se verifica en la política `INSERT` o en una RPC. | Colección `private`, `share_missing = false`, sin registros. |
| Añadir / cambiar / quitar cromo | Titular | El cromo pertenece al álbum de la colección. | Inserta, actualiza o borra un registro. Ver sección 6. |
| Cambiar visibilidad | Titular | — | Actualiza `visibility`. Efecto inmediato sobre las nuevas lecturas; no retira lo ya visto (mismo límite que en la sección 7.4). |
| Permitir / revocar faltas | Titular | — | Actualiza `share_missing`. Impide nuevas consultas autorizadas desde ese momento; no retira lo que otros usuarios ya hayan recibido (sección 7.4). |
| Eliminar | Titular | — | Borra la colección y, en cascada, sus registros. |
| Eliminar cuenta | Sistema, por petición del titular | — | Cascada desde `auth_users`. Pendiente 9 (retención y requisitos legales). |

**Pendiente 10:** qué ocurre si el álbum pasa a `archived` mientras existe una colección. [Propuesta] La colección sigue existiendo y el titular puede consultarla y editarla, pero no se pueden crear nuevas colecciones sobre un álbum archivado. El catálogo impide borrar el álbum por `RESTRICT`. Tampoco está decidido si la consulta de faltantes (sección 7.2) sigue disponible para colecciones de un álbum `archived`.

---

## 6. Modelo de estados y cantidades de cromos

### 6.1. Estado derivado

El estado de un cromo para el usuario **no se almacena**. Se deriva de la existencia del registro y de `quantity`:

| Estado | Condición | Valor de `quantity` | Ejemplares repetidos |
|---|---|---|---|
| **No tiene (falta)** | No existe registro para el par (colección, cromo) | — | 0 |
| **Tiene** | Existe registro | `1` | 0 |
| **Repetido** | Existe registro | `≥ 2` | `quantity − 1` |

Un cromo con `stickers.is_active = false` conserva su registro personal, pero no se cuenta como falta en la consulta de faltantes (sección 7.2).

**Recomendación [Propuesta]:** almacenar solo `quantity` y derivar el estado. Una columna `status` añadiría una fuente de verdad redundante que puede contradecir a `quantity`.

Alternativas consideradas:

| Alternativa | Ventajas | Inconvenientes | Valoración |
|---|---|---|---|
| **A. Solo `quantity`; sin fila cuando es 0 (recomendada)** | Sin redundancia. Una colección vacía ocupa cero filas. Las faltas se obtienen por ausencia de fila. | La ausencia significa «falta», no «no registrado». Hay que documentarlo. | Recomendada. |
| B. Fila explícita con `quantity = 0` | Distingue «no tiene» de «no se ha tratado». | Hay que crear hasta cientos de filas por colección. Más almacenamiento y más complejidad en consultas. | Solo si se necesita distinguir «no tratado» de «falta». |
| C. Columna de estado (`missing`, `owned`, `duplicate`) además de `quantity` | Consultas simples por estado. | Redundancia: dos valores que deben coincidir siempre. | No recomendada. |
| D. Una fila por ejemplar físico | Máximo detalle. | Escala mal, complica el cruce de repetidos y no aporta nada al producto actual. | Descartada. |

### 6.2. Cantidad

- `quantity` es un entero `≥ 1`. Las operaciones de incremento y decremento deben ser atómicas.
- [Propuesta] Para cambiar cantidades se usa una función RPC `set_sticker_quantity(collection_id, sticker_id, quantity)`. Si `quantity = 0`, borra el registro. Así se garantiza el invariante `quantity ≥ 1` sin depender de la lógica de Angular.
- Sin RPC, la alternativa es permitir `INSERT`/`UPDATE`/`DELETE` directos con RLS (sección 8). Es viable, pero el borrado al llegar a 0 queda en manos del cliente.

### 6.3. Marcar cromos como cambiados o intercambiados

La necesidad existe, pero el producto aún no define su forma. Opciones:

| Opción | Ventajas | Inconvenientes | Valoración |
|---|---|---|---|
| **A. No añadir nada en V1** | Modelo mínimo. Respeta «no imponer atributos innecesarios». | No hay trazabilidad de lo cambiado. | **Recomendada hasta que se apruebe la necesidad.** |
| B. Contador `traded_quantity integer NOT NULL DEFAULT 0 CHECK (traded_quantity >= 0)` | Registra cuántos ejemplares se han cambiado. Se combina con `quantity`. | Requiere reglas: `traded_quantity ≤ quantity` o historial aparte. | Opción preferente si se aprueba. |
| C. Booleano `traded` | Simple. | No registra cuántos. Un cromo repetido varias veces no se puede describir. | Descartada. |

Si se elige B, `traded_quantity` pasa a ser un atributo personal más y no altera el estado derivado de la sección 6.1.

### 6.4. Variantes del catálogo

Las variantes (`sticker_variants`) no tienen decisión tomada. El catálogo ya dota a `sticker_variants` de `id` estable, por lo que el modelo puede admitirlas:

- **Opción 1 (recomendada para V1, pendiente de aprobación):** registrar solo a nivel de `sticker_id`. Simple, y coherente con que la variante todavía no se sabe si es coleccionable independiente.
- **Opción 2:** añadir `variant_id uuid NULL` con FK compuesta `(variant_id, sticker_id) → sticker_variants(id, sticker_id)`. Habría que sustituir `UNIQUE (collection_id, sticker_id)` por una unicidad sobre `(collection_id, sticker_id, COALESCE(variant_id, '00000000-0000-0000-0000-000000000000'))` o por un índice único parcial.

Cambiar de la opción 1 a la 2 no obliga a reconstruir las tablas existentes, pero sí a revisar la restricción de unicidad.

---

## 7. Privacidad y consulta de faltantes

### 7.1. Dos interruptores distintos

| Campo | Qué controla | Qué no controla |
|---|---|---|
| `visibility` | Si otros usuarios pueden ver ciertos datos de la colección y cuáles (significado funcional pendiente, sección 7.6). | No concede acceso a las faltas por sí solo, ni lectura directa de las tablas personales. |
| `share_missing` | Si otros usuarios del mismo álbum pueden consultar las faltas de la colección. | No concede acceso a repetidos, cantidades ni a otras colecciones. |

Así se cumple el requisito del modelo conceptual: el permiso de faltas es individual, revocable y no concede acceso a las demás colecciones del usuario.

### 7.2. Cómo se consultan las faltas

La consulta **no se implementa con una tabla ni con una copia**. Es una lectura derivada, expuesta mediante una función RPC de solo lectura:

- **Nombre ilustrativo:** `missing_stickers_for_album(p_album_id uuid)`.
- **Tipo:** `SECURITY DEFINER`, `STABLE`, con `search_path` vacío y `EXECUTE` revocado a `PUBLIC` y `anon`, concedido solo a `authenticated`.
- **Lógica:**
  1. Comprobar que el llamador está autenticado.
  2. Seleccionar las colecciones del álbum con `share_missing = true` y `owner_id ≠ auth.uid()`.
  3. Para cada una, calcular los cromos del álbum que **no** tienen registro en esa colección, **excluyendo los cromos con `is_active = false`**.
  4. Devolver filas con una referencia opaca de participante y el `sticker_id` faltante.
- **Lo que no devuelve:** `owner_id`, email, `display_name`, cantidades ni datos de otras colecciones del titular.
- **Cromos inactivos:** un cromo retirado del catálogo (`stickers.is_active = false`) no aparece como falta. El filtro se aplica solo a la consulta: no borra ni altera ningún registro personal, que se conserva como histórico (el `RESTRICT` ya impide borrar el cromo). Si el cromo se reactiva, vuelve a contar como falta cuando corresponda.
- **Álbumes archivados:** si la consulta sigue disponible para un álbum `archived` queda pendiente (pendiente 10).

**Pendiente 4 (nivel de detalle):** si se muestra solo la lista de faltas o también el cruce con los repetidos del llamador. El cruce requiere leer `quantity` de los repetidos del llamador, que es sus propios datos, así que es técnicamente sencillo, pero sí cambia lo que el titular de la colección expone. Requiere decisión de producto.

### 7.3. Referencia opaca del participante

[Propuesta] La función devuelve `participant_ref`, un identificador derivado de `collection_id` y de un secreto del servidor (por ejemplo, un HMAC). Ventajas: no revela la identidad de la cuenta ni la colección como clave reutilizable. Inconvenientes: el identificador cambia si se rota el secreto.

Alternativa más simple: devolver `collection_id`. Es un identificador interno que, aunque no identifica a la persona, permite correlacionar resultados entre llamadas y entre funciones. Valoración: desaconsejada, porque contradice el criterio de no exponer identificadores internos innecesarios. Solo se consideraría con una justificación explícita, dentro del pendiente 5.

**Pendiente 5:** cómo se identifica a un participante en la lista (anónimo, con nombre visible o con identificador de sesión).

### 7.4. Revocación y no persistencia

- Al poner `share_missing = false`, las **nuevas** consultas autorizadas dejan de devolver los datos de esa colección. El servidor no mantiene caché ni copia que limpiar.
- **Alcance real de la revocación:** impide accesos futuros, pero **no puede retirar información que otro usuario ya haya recibido o guardado** (una lista mostrada en pantalla, una captura, una copia local o cualquier dato almacenado por su cliente). Ninguna medida del servidor lo evita.
- [Propuesta] La interfaz debería comunicar este límite al titular cuando permite compartir faltas, para que el consentimiento sea informado. El texto concreto es una decisión de producto.
- Al eliminar la colección o la cuenta, desaparecen también de las nuevas consultas, con el mismo límite.
- La consulta no persiste resultados en el servidor, en línea con el principio «no persistir» del conceptual.

### 7.5. Control de abuso

[Propuesta] Limitar la frecuencia de llamadas a la RPC por usuario y paginar los resultados. Sin esto, un usuario puede recorrer todas las faltas de un álbum con llamadas repetidas. El mecanismo concreto (límites de Supabase, contador propio o cabecera de la aplicación) queda por definir.

### 7.6. Lectura por otros usuarios de colecciones «públicas»

El significado funcional exacto de «pública» **sigue pendiente** (pendiente 3). Esta sección fija solo requisitos de seguridad que valen para cualquier significado que se apruebe.

- **Sin lectura directa.** Otros usuarios no reciben `SELECT` sobre `personal_collections` ni sobre `personal_sticker_records`, ni siquiera con `visibility = 'public'`. Una política de lectura directa expone todas las columnas (incluido `owner_id`) y, además, cualquier columna añadida en el futuro quedaría visible por defecto.
- **Campos explícitamente permitidos.** [Propuesta] La lectura ajena se hace por una RPC o una vista con lista cerrada de columnas. Añadir un campo exige una decisión expresa.
- **Campos que no se exponen:** `owner_id`, email, identificadores internos de cuenta, y los identificadores internos de colección o de registro que no sean imprescindibles. El `display_name` solo se expondría si se aprueba (pendiente 5). En su lugar, una referencia opaca como la de la sección 7.3.
- **Filtros obligatorios en el cuerpo:** `visibility = 'public'`, `owner_id ≠ auth.uid()` y álbum visible según las reglas del catálogo.
- **Qué datos entran en la lista cerrada** (por ejemplo, solo el álbum o también datos derivados de los registros) es parte del pendiente 3 y no se decide aquí.

| Opción | Ventajas | Inconvenientes | Valoración |
|---|---|---|---|
| **A. RPC `SECURITY DEFINER` con columnas fijas** | Control total de campos, filtros y paginación en un solo lugar. Cumple los requisitos de la sección 9.8. | Hay que mantener la función y sus pruebas. | **Recomendada.** |
| B. Vista con lista explícita de columnas | Declarativa y fácil de revisar. | Para que muestre filas ajenas debe ejecutarse con los privilegios de su propietario y por tanto saltarse RLS. Si se ejecuta con los del llamador, RLS oculta las filas ajenas y no sirve. Exige cuidado con propietario y permisos. | Posible, con los mismos requisitos que la RPC. |
| C. Política `SELECT` directa sobre la tabla | Simple. | Expone todas las columnas y las futuras. | Descartada. |

---

## 8. Matriz de permisos por rol

Leyenda: **L** = lectura, **E** = escritura (insertar, actualizar o borrar), **—** = sin acceso, **RPC** = solo mediante la función indicada.

### 8.1. Por tabla y actor

| Recurso | Anónimo | Usuario (propietario) | Usuario (otro) | Administrador | Superadministrador |
|---|---|---|---|---|---|
| Catálogo publicado (`albums` y tablas hijas) | Pendiente 11 | L | L | L + E | L + E |
| Catálogo en borrador o en revisión | — | — | — | L + E | L + E |
| `profiles` | — | L + E (solo `display_name`) | — | — | — |
| `user_roles` | — | L (solo su propia fila) | — | — | — |
| Asignación de roles | — | RPC: no | RPC: no | RPC: no | RPC: conceder/revocar `admin` |
| `personal_collections` | — | L + E | Sin lectura directa. Solo vista o RPC con campos permitidos, si se aprueba (pendiente 3, sección 7.6) | Propias: pendiente 6. Ajenas: — | Propias: pendiente 6. Ajenas: — |
| `personal_sticker_records` | — | L + E | — (solo vía RPC de faltas) | Propios: pendiente 6. Ajenos: — | Propios: pendiente 6. Ajenos: — |
| `missing_stickers_for_album` | — | — | RPC: solo si el titular tiene `share_missing = true` | Pendiente 6 | Pendiente 6 |

### 8.2. Reglas transversales

- Ningún usuario modifica su propia fila en `user_roles` ni su propio rol.
- Ningún usuario escribe sobre colecciones o registros de otra cuenta.
- **Administrar el catálogo y usar funcionalidades personales son capacidades distintas.** Los permisos de `admin` y `superadmin` sobre el catálogo y los roles no implican acceso a colecciones personales, ni propias ni ajenas. Cada cuenta sigue teniendo un único rol efectivo; no se acumulan roles.
- **Datos personales ajenos.** [Propuesta] Ningún rol, incluido `superadmin`, lee ni escribe colecciones o registros de otra cuenta. Esto entra en tensión con la frase «tiene todos los permisos» del conceptual y debe aprobarse (pendiente 6).
- **Uso de las funcionalidades personales por `admin` y `superadmin`** (tener colecciones propias, consultar faltantes): **sigue pendiente** (pendiente 6). La matriz lo indica como «Propias: pendiente 6» y no lo da por permitido ni por denegado.
- Un `admin` no concede ni revoca roles, ni siquiera el suyo.

---

## 9. Requisitos de seguridad y diseño conceptual de RLS

Esta sección define requisitos. **No es una implementación.**

### 9.1. Principios

1. **Denegar por defecto.** RLS activado en todas las tablas expuestas. Sin política, no hay acceso.
2. **La seguridad real está en la base de datos.** Angular oculta opciones, pero no protege nada. Cada requisito de esta sección debe cumplirse aunque el cliente envíe la petición directamente a la API de Supabase.
3. **Separación de esquemas.** [Propuesta] Las funciones auxiliares de RLS viven en un esquema no expuesto en la API (por ejemplo, `private`), para que no sean invocables como RPC públicas.
4. **Funciones `SECURITY DEFINER` con requisitos estrictos.** `search_path` vacío, nombres calificados, propietario con privilegios mínimos y `EXECUTE` concedido solo a quien lo necesita. Detalle en la sección 9.8.
5. **Sin ciclos de dependencia.** Ver sección 9.4.

### 9.2. Funciones auxiliares [Propuesta]

| Función | Devuelve | Uso |
|---|---|---|
| `private.current_user_role()` | `user_role` | Lee `user_roles` para `auth.uid()`. Devuelve `NULL` para anónimos. |
| `private.is_admin()` | `boolean` | `true` si el rol es `admin` o `superadmin`. |
| `private.is_superadmin()` | `boolean` | `true` si el rol es `superadmin`. |

Son `STABLE`, `SECURITY DEFINER` y leen `user_roles` sin volver a evaluar sus políticas, a propósito. Por eso `user_roles` puede tener una política muy simple sin recursión. Cómo lo hacen sin recurrir a un propietario con `BYPASSRLS` se concreta en la sección 9.8.

Las políticas RLS invocan estas funciones con los privilegios del llamador, así que el rol `authenticated` necesita permiso de uso sobre el esquema `private` y `EXECUTE` sobre cada función auxiliar, aunque el esquema no esté expuesto en la API. Esto no las convierte en RPC públicas.

### 9.3. Requisitos por tabla

**`profiles`**
- `SELECT`: el propio usuario.
- `UPDATE`: el propio usuario, y solo sobre `display_name` (privilegio de columna).
- `INSERT`: solo mediante el trigger de alta de la cuenta (sección 9.5). Ningún cliente inserta perfiles.
- `DELETE`: por cascada desde la cuenta.

**`user_roles`**
- `SELECT`: `user_id = auth.uid()`.
- `INSERT`, `UPDATE`, `DELETE`: **ninguna política y ningún privilegio concedido a `authenticated` ni a `anon`.** Solo se escribe mediante la función de asignación (sección 9.6) o scripts SQL.
- Sin privilegios de columna que permitan modificar `role` desde el cliente.

**`personal_collections`**
- `SELECT`: solo `owner_id = auth.uid()`. Ninguna política concede `SELECT` directo a otros usuarios, aunque `visibility` sea `public`. La lectura ajena, si se aprueba, pasa por la RPC o vista de campos permitidos de la sección 7.6 (pendiente 3).
- `INSERT`: `owner_id = auth.uid()` y álbum publicado.
- `UPDATE`: `owner_id = auth.uid()` en `USING` y `WITH CHECK`. El privilegio de columna para `authenticated` se limita a `visibility` y `share_missing`. `updated_at` no es escribible por el cliente: lo asigna un trigger `BEFORE UPDATE` del servidor, igual que en el catálogo (sección 4.1). Así `updated_at` refleja siempre la última modificación real y no puede falsearse desde la API.
- `DELETE`: `owner_id = auth.uid()`.

**`personal_sticker_records`**
- `SELECT`, `INSERT`, `UPDATE`, `DELETE`: `owner_id = auth.uid()` en `USING` y `WITH CHECK`.
- No hay acceso de lectura para otros usuarios. La lectura de faltas se hace por la RPC, no por esta tabla.

**Políticas de las tablas personales y rol.** Estas políticas se basan en la propiedad (`owner_id = auth.uid()`), no en el rol. Así, la autorización sobre el catálogo y sobre los roles no se mezcla con el acceso a datos personales. Si el pendiente 6 decide que `admin` o `superadmin` no pueden usar funcionalidades personales, esa restricción se añadiría como condición explícita por rol; no se da por supuesta. En ningún caso la capacidad administrativa concede lectura o escritura sobre datos personales de otras cuentas.

**Catálogo (`albums`, `album_nodes`, `album_sections`, `album_rarities`, `stickers`, `sticker_variants`, `album_pages`, `album_page_slots`, `catalog_assets`)**
- `SELECT`: `status = 'published'` para cualquier usuario autenticado, o `private.is_admin()`. En tablas hijas, mediante la comprobación del álbum padre que ya describe el [modelo del catálogo](modelo-datos-catalogo.md).
- `INSERT`, `UPDATE`, `DELETE`: solo `private.is_admin()`.

**`catalog_proposals` y `catalog_proposal_materials`**
- Sin acceso para usuarios normales. Solo `private.is_admin()`.

**Función de faltas `missing_stickers_for_album`**
- No es una política. Es una función con `EXECUTE` concedido solo a `authenticated`. La autorización está en el propio cuerpo: filtra por `share_missing = true`, `owner_id ≠ auth.uid()` y excluye cromos con `is_active = false`.

### 9.4. Evitar dependencias circulares

El grafo de dependencias debe ser acíclico:

```
auth.users  →  user_roles  →  (funciones private.*)  →  políticas de catálogo
auth.users  →  profiles
albums, stickers  →  personal_collections, personal_sticker_records
```

Reglas para mantenerlo:

- Las políticas de `user_roles` no llaman a ninguna función que lea otras tablas con RLS.
- Las funciones auxiliares leen `user_roles` como `SECURITY DEFINER`, así que su lectura no vuelve a evaluar las políticas de `user_roles`.
- Ninguna tabla del catálogo referencia tablas personales. La dependencia va en un solo sentido (sección 12).
- Ninguna política de tablas personales consulta el catálogo más allá de la comprobación `status = 'published'` al crear una colección.

### 9.5. Alta de cuentas

- Un trigger `AFTER INSERT ON auth.users`, con `SECURITY DEFINER`, crea `profiles` y `user_roles` con `role = 'user'`.
- El rol no se puede elegir en el alta: el trigger lo fija.
- [Propuesta] Si el trigger falla, el alta de la cuenta debe fallar también. No debe quedar una cuenta sin rol.

### 9.6. Asignación de roles

**Concesión de `admin`** (`grant_admin(target_user_id uuid)`), `SECURITY DEFINER`:

1. El llamador debe ser `superadmin`.
2. `target_user_id ≠ auth.uid()`. Nadie se concede roles a sí mismo.
3. El destino debe tener rol `user`. No se puede elevar a `superadmin` por esta vía, y no se puede «conceder» `admin` a quien ya es admin o superadmin.
4. Se actualiza `user_roles` con `role = 'admin'`, `granted_by = auth.uid()` y `granted_at = now()`.

**Revocación de `admin`** (`revoke_admin(target_user_id uuid)`), `SECURITY DEFINER`:

1. El llamador debe ser `superadmin`.
2. `target_user_id ≠ auth.uid()`.
3. El destino debe tener rol `admin`. La revocación de un `superadmin` no pasa por esta función.
4. Se actualiza a `role = 'user'`.

**Superadministradores**: alta solo mediante script SQL ejecutado por quien administra la base de datos, fuera de la aplicación. No hay función ni política que lo permita desde el cliente. La forma de versionar esos scripts queda pendiente (pendiente 8).

### 9.7. Escaladas que deben quedar cubiertas por pruebas negativas

- Un usuario normal intenta `UPDATE` sobre `user_roles`, o llama a `grant_admin` o `revoke_admin`.
- Un `admin` intenta conceder o revocar roles.
- Un usuario intenta cambiar `owner_id` o `album_id` de una colección ajena o propia.
- Un usuario intenta crear un registro en una colección ajena.
- Un usuario intenta crear un registro con un `sticker_id` de otro álbum.
- Un usuario intenta leer `personal_sticker_records` de otro usuario directamente, sin pasar por la RPC.
- Un usuario consulta faltas de una colección con `share_missing = false`, o tras la revocación.
- Un usuario normal intenta escribir en el catálogo o leer un álbum en borrador.
- Un anónimo intenta leer colecciones o llamar a la RPC de faltas.
- Un usuario actualiza `profiles` para cambiar algo distinto de `display_name`.
- La consulta de faltantes no devuelve cromos con `is_active = false` y no modifica ningún registro personal.
- Un anónimo o un usuario sin permiso invoca una función `SECURITY DEFINER` directamente (por ejemplo, por herencia de `EXECUTE` de `PUBLIC`).
- Un usuario con rol `admin` o `superadmin` intenta leer colecciones o registros de otra cuenta.

### 9.8. Requisitos de las funciones `SECURITY DEFINER` [Propuesta]

Aplican a toda función que se ejecuta con los privilegios de su propietario: las funciones auxiliares de roles (9.2), `grant_admin`, `revoke_admin`, `missing_stickers_for_album`, la RPC o vista de la sección 7.6, `set_sticker_quantity` si se define así, y los triggers de alta de cuenta. Son requisitos de diseño, no SQL.

**Propietario**

1. Cada función pertenece a un rol propietario dedicado, sin capacidad de inicio de sesión y con los privilegios mínimos sobre las tablas y columnas que necesita (por ejemplo, `SELECT` sobre lo que lee y `UPDATE` solo sobre las columnas que cambia).
2. El propietario **no debe ser superusuario ni tener `BYPASSRLS`**. Solo se admite una excepción justificada y documentada por función. Antes de decidir hay que comprobar en el entorno de Supabase qué atributos tiene el rol propietario por defecto.
3. Cómo lee el propietario las tablas protegidas sin `BYPASSRLS` (privilegio mínimo con una política específica para ese rol, o titularidad de la tabla sin forzar RLS) es una decisión técnica **pendiente** que debe validarse en un entorno aislado.

**Permiso de ejecución**

4. `EXECUTE` se revoca a `PUBLIC` al crear cada función, porque PostgreSQL lo concede a `PUBLIC` por defecto. También se revoca de forma explícita a `anon` y `authenticated`.
5. Después se concede `EXECUTE` únicamente a los roles que lo necesitan. Los privilegios por defecto del esquema deben impedir que las funciones nuevas hereden `EXECUTE` para `PUBLIC`.
6. Las funciones de trigger (alta de cuenta, `updated_at`, inmutabilidad) no tienen `EXECUTE` concedido a ningún rol de la API.

| Función | `anon` | `authenticated` | Autorización dentro del cuerpo |
|---|---|---|---|
| Auxiliares `private.*` | Solo si una política para `anon` las necesita (pendiente 11) | Sí, por evaluación de RLS | Solo leen el rol de `auth.uid()`. |
| `grant_admin`, `revoke_admin` | No | Sí | Exige `superadmin`, destino distinto del llamador y rol de destino válido (9.6). |
| `missing_stickers_for_album` | No | Sí | Filtra por `share_missing`, `owner_id ≠ auth.uid()` y `is_active`. |
| RPC o vista de la sección 7.6 (si se aprueba) | No, salvo que el pendiente 3 lo apruebe | Sí | Filtra por `visibility = 'public'` y `owner_id ≠ auth.uid()`; columnas fijas. |
| `set_sticker_quantity` | No | Sí | Comprueba que la colección es del llamador. |
| Triggers | No | No | — |

**Cuerpo de la función**

7. `search_path` fijo y vacío, con todos los objetos calificados con su esquema.
8. La identidad del llamador sale siempre de `auth.uid()`, nunca de un parámetro. Si `auth.uid()` es `NULL`, la función falla de forma explícita.
9. La autorización se comprueba dentro del cuerpo, no se delega en que el cliente haya ocultado la opción.
10. Se validan los parámetros: nulos, existencia, y pertenencia al álbum o a la colección que corresponda.
11. Sin SQL dinámico con valores del usuario. Si es imprescindible, con identificadores y literales correctamente escapados.
12. Devuelven solo las columnas necesarias. Fallan cerrado y sus errores no revelan si existe un usuario, un rol o una colección ajena.

**Asignación de roles** (`grant_admin`, `revoke_admin`)

13. Son la única vía de escritura sobre `user_roles` aparte de los scripts SQL del administrador de la base de datos. El propietario tiene `UPDATE` solo sobre las columnas que cambian (`role`, `granted_by`, `granted_at`).
14. Bloquean la fila del destino durante la operación para evitar condiciones de carrera, por ejemplo al comprobar el invariante de superadministradores (sección 4.1).
15. Ningún rol de la API puede modificar `user_roles` por otra vía.

**Consulta de faltantes** (`missing_stickers_for_album`)

16. Es el único camino de lectura de datos de otros usuarios sobre faltas. Es de solo lectura (`STABLE`) y el propietario solo necesita `SELECT` sobre las tablas que consulta, nunca escritura sobre datos personales.
17. Aplica los filtros de la sección 7.2 y los controles de abuso de la sección 7.5 (paginación y límites).

**Revisión**

18. Cada función se documenta con su propietario, sus `EXECUTE`, las tablas y columnas que toca y sus pruebas negativas de la sección 9.7, antes de aprobarla.

---

## 10. Diagrama entidad-relación

```mermaid
erDiagram
    auth_users ||--|| profiles : "tiene perfil"
    auth_users ||--|| user_roles : "tiene exactamente un rol"
    auth_users ||--o{ personal_collections : "posee"
    albums ||--o{ personal_collections : "se vincula a (RESTRICT)"
    albums ||--o{ stickers : "contiene (catálogo)"
    personal_collections ||--o{ personal_sticker_records : "contiene (CASCADE)"
    stickers ||--o{ personal_sticker_records : "identidad referenciada (RESTRICT)"

    profiles {
        uuid user_id PK
        text display_name
    }
    user_roles {
        uuid user_id PK
        user_role role
    }
    personal_collections {
        uuid id PK
        uuid owner_id FK
        uuid album_id FK
        collection_visibility visibility
        boolean share_missing
    }
    personal_sticker_records {
        uuid id PK
        uuid collection_id FK
        uuid owner_id FK
        uuid album_id FK
        uuid sticker_id FK
        integer quantity
    }
```

---

## 11. Decisiones tomadas, propuestas y pendientes

### 11.1. Decisiones aprobadas

Tomadas en el [modelo conceptual](../definicion-producto/05-arquitectura-y-modelo-conceptual.md) y recogidas aquí sin cambios:

- Tres roles mutuamente excluyentes, con exactamente un rol efectivo por cuenta.
- Un `superadmin` nombra y revoca administradores. Los `superadmin` se dan de alta solo por script SQL. Puede haber varios.
- Un `admin` gestiona álbumes, cromos y colecciones administradas por la plataforma, sin poder nombrar ni revocar administradores.
- Ningún usuario puede asignarse permisos ni elevar su rol.
- Los usuarios normales no crean, editan ni administran los álbumes ni los cromos del catálogo.
- Las colecciones personales se vinculan a un álbum publicado y están separadas del catálogo.
- Las modificaciones del catálogo no sobrescriben el estado personal de los cromos.
- La consulta de faltas es voluntaria, revocable, se limita a un mismo álbum y no incluye mensajería, chat, conversaciones privadas ni foro.
- La seguridad real se impone en Supabase mediante RLS y controles de backend, no en Angular.

### 11.2. Propuestas técnicas recomendadas (no aprobadas)

| Propuesta | Alternativa considerada | Por qué se recomienda |
|---|---|---|
| Rol en tabla `user_roles` con PK por cuenta, leída con funciones `SECURITY DEFINER` | Ver tabla 11.3 | Un único origen de verdad, cambios inmediatos y auditable. |
| `profiles` sin rol | Columna `role` en `profiles` | Evita proteger una columna dentro de una tabla que el usuario modifica. |
| Almacenar solo `quantity`, sin fila cuando es 0 | Fila con `quantity = 0`, columna de estado | Sin redundancia; las faltas son la ausencia de fila. |
| Cambio de cantidades mediante RPC atómica | Escritura directa con RLS | Garantiza `quantity ≥ 1` y el borrado al llegar a 0. |
| FKs compuestas con `owner_id` y `album_id` copiados | Solo `collection_id` | Impiden registros con propietario o álbum incoherentes, sin depender de la aplicación. |
| Faltas como lectura derivada mediante RPC | Tabla de permisos entre usuarios o vista pública | No persiste datos ni copia información en el servidor. La revocación impide nuevas consultas de inmediato, aunque no retira lo ya recibido (sección 7.4). |
| `visibility` y `share_missing` como campos separados | Un único campo de nivel de acceso | Permiten exponer la colección sin exponer faltas, y al revés. |
| Lectura ajena de colecciones públicas solo por RPC o vista con columnas permitidas | Política `SELECT` directa sobre las tablas personales | Evita exponer `owner_id` y columnas futuras por defecto (sección 7.6). |
| Funciones `SECURITY DEFINER` con propietario de privilegios mínimos y `EXECUTE` explícito | Propietario por defecto y `EXECUTE` heredado de `PUBLIC` | Reduce el daño si una función tiene un fallo (sección 9.8). |
| Funciones auxiliares en esquema no expuesto | Funciones en `public` | Evita que se llamen como RPC públicas. |
| Restricción `RESTRICT` desde álbumes y cromos hacia colecciones | `CASCADE` | Evita borrar datos personales por accidente al tocar el catálogo. Coincide con la nota del modelo del catálogo. |

### 11.3. Asignación de roles: alternativas

| Opción | Ventajas | Inconvenientes | Valoración |
|---|---|---|---|
| **A. Tabla `user_roles` + funciones `SECURITY DEFINER` (recomendada)** | Una fuente de verdad. Cambios inmediatos. Auditable con `granted_by`. Sin dependencia del ciclo de vida de los tokens. | Una consulta extra por evaluación de RLS. Se mitiga con funciones `STABLE` y el patrón de subconsulta en la política. | **Recomendada.** |
| B. *Custom access token hook* que añade el rol al JWT | No hace falta consultar la base de datos para cada petición. | El cambio no surte efecto hasta que el token se renueva. Requiere que la tabla siga siendo la fuente de verdad. Los claims son legibles en el cliente. | Útil como ayuda de interfaz, nunca como autoridad. |
| C. `app_metadata` de Supabase Auth | Integrado con Auth. | Solo se modifica con clave de servicio o API de administración. Mezcla la identidad con la autorización. | No recomendada como almacén principal. |
| D. Columna `role` en `profiles` | Simple. | El usuario actualiza `profiles`; obliga a restricciones de columna muy finas y es fácil equivocarse. | Descartada. |

### 11.4. Decisiones pendientes

Cada una necesita aprobación de producto antes de implementar las tablas o políticas afectadas.

| # | Pendiente | Impacto | Opciones |
|---|---|---|---|
| 1 | **Relación entre «colección administrada por la plataforma» y colección personal.** Sigue abierto en el modelo conceptual. | Define si las colecciones personales cuelgan de un álbum o de una agrupación superior. | Por determinar. Sin decisión no se crea ninguna tabla de pertenencia a colecciones de plataforma. |
| 2 | **Cardinalidad de colecciones por usuario y álbum.** El conceptual lo deja como hipótesis V1 (una por álbum). | Añadir o no `UNIQUE (owner_id, album_id)`. | Una por álbum (restricción) o varias (sin restricción y con etiqueta opcional). |
| 3 | **Significado funcional de `visibility = 'public'`.** ¿Quién puede verla (solo autenticados o también anónimos) y qué se ve (registros completos, un resumen u otro dato)? | Campos de la RPC o vista de la sección 7.6. No cambia que no haya lectura directa de las tablas. | Sin decisión. Solo autenticados o también anónimos; lista de campos permitidos por definir. |
| 4 | **Nivel de detalle de la consulta de faltas.** Solo lista de faltas, o cruce con los repetidos del llamador. | Contenido que devuelve la RPC. | Solo faltas (más privada) o cruce (más útil para intercambio). |
| 5 | **Identificación de participantes en la consulta.** Nombre visible, identificador opaco o identificador de colección. | Privacidad de la lista de participantes y forma de `participant_ref`. | Ver sección 7.3. |
| 6 | **Uso de funcionalidades personales por `admin` y `superadmin`, y acceso a datos personales ajenos.** Son dos cuestiones. (a) ¿Pueden tener colecciones propias y consultar faltantes? (b) ¿Pueden leer colecciones de otras cuentas? El conceptual dice que el `superadmin` tiene «todos los permisos». | (a) Políticas de tablas personales y de la RPC de faltas. (b) Acceso a datos personales. Mantienen un único rol efectivo por cuenta. | (a) Sin decisión. (b) Propuesta: ningún acceso a datos personales ajenos, ni siquiera `superadmin`; la alternativa es acceso explícito y auditado, que habría que aprobar. |
| 7 | **Requisito de tener colección propia para consultar faltas.** | ¿Hace falta tener colección en el álbum para ver las faltas de otros? | Sí (reciprocidad) o no (más simple). |
| 8 | **Superadministradores y su mantenimiento.** ¿Un superadmin puede revocar a otro? ¿Dónde se versionan los scripts de alta? ¿Cuántos superadmins mínimos? | Triggers de invariante y procedimiento operativo. | Revocación solo por script, o mediante función con reglas. |
| 9 | **Borrado de cuenta.** ¿Se borran las colecciones en cascada o se conservan por algún plazo? | Cascada desde `auth_users` y obligaciones de retención. | Cascada inmediata (propuesta) o período de gracia. Requiere revisión legal. |
| 10 | **Álbum archivado y colecciones existentes.** | Comportamiento de las colecciones de un álbum `archived` y si la consulta de faltantes sigue disponible para ellas. | Ver secciones 5 y 7.2. |
| 11 | **Acceso anónimo al catálogo publicado.** Ya pendiente en el catálogo; afecta a la matriz de la sección 8. | Políticas `SELECT` para `anon`. | Solo `authenticated` o también `anon`. |
| 12 | **Marcado de cromos cambiados o intercambiados.** | Atributos adicionales de `personal_sticker_records`. | Ver sección 6.3. |
| 13 | **Variantes en el registro personal.** | Unicidad y FKs de `personal_sticker_records`. | Ver sección 6.4. |
| 14 | **Limitación de frecuencia de la consulta de faltas.** | Abuso y enumeración. | Ver sección 7.5. |

---

## 12. Relación con las once tablas del catálogo

El [modelo de datos del catálogo](modelo-datos-catalogo.md) define once tablas: `albums`, `catalog_assets`, `album_nodes`, `album_sections`, `album_rarities`, `stickers`, `sticker_variants`, `album_pages`, `album_page_slots`, `catalog_proposals` y `catalog_proposal_materials`.

Este modelo se integra así:

| Aspecto | Relación |
|---|---|
| **Tablas del catálogo modificadas** | Ninguna. Este modelo no altera ninguna de las once tablas. |
| **Tablas del catálogo referenciadas** | `albums(id)` desde `personal_collections`, y `stickers(id, album_id)` desde `personal_sticker_records`. |
| **Dirección de dependencia** | Una sola: las tablas personales dependen del catálogo. Ninguna tabla del catálogo referencia tablas personales. |
| **Identidad de cromo** | El registro personal guarda `stickers.id`, nunca `visible_code`. Cambiar un código o un título en el catálogo no afecta al estado personal. |
| **Borrado** | Un cromo o un álbum con registros personales no se puede borrar (`RESTRICT`). El catálogo debe usar `stickers.is_active = false` o `albums.status = 'archived'` para retirar contenido, como ya describe el modelo del catálogo. |
| **Enlace con `album_nodes` y `album_pages`** | Ninguno directo. La estructura y la disposición física no afectan al estado personal. |
| **RLS del catálogo** | Las políticas del catálogo usan la función `private.is_admin()` de este modelo. Así se comparte un único origen de roles. |
| **Notas del modelo del catálogo** | La sección 5 del catálogo prevé `ON DELETE RESTRICT` desde colecciones y registros. Este documento lo confirma. |
| **Pendientes del catálogo que afectan aquí** | Variantes (catálogo pendiente en sección 9, fila 3), acceso anónimo (sección 7.3, punto 5 del catálogo) y relación con colecciones de plataforma. |

### 12.1. Qué debe cambiar después

Cuando se aprueben los pendientes, el modelo del catálogo debe actualizarse en un documento aparte para reflejar: la existencia de `user_roles` y de las funciones auxiliares, y la decisión sobre el acceso anónimo. Este documento no modifica el del catálogo.

---

## 13. Orden propuesto de implementación

Sin ejecutar nada todavía:

1. Aprobar los pendientes 2, 3, 6 y 8, que bloquean la identidad y la visibilidad.
2. Migración de identidad: `profiles`, `user_roles`, el tipo `user_role`, el trigger de alta y las funciones auxiliares, con sus pruebas negativas.
3. Migración de colecciones personales: `personal_collections`, `collection_visibility` y sus políticas.
4. Migración de registros personales: `personal_sticker_records`, sus FKs compuestas y la RPC `set_sticker_quantity`.
5. RPC `missing_stickers_for_album`, después de aprobar los pendientes 4, 5 y 7.
6. Pruebas negativas de RLS en un entorno aislado, siguiendo la sección 9.7.
