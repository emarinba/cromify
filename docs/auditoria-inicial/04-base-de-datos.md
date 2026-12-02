# 04 · Base de datos y Supabase

> **Leyenda:**
> - **[COMPROBADO EN FUENTE DISPONIBLE]**: visible en el código o en un artefacto con su contenido presente en el repositorio; indicar la fuente.
> - **[RESUMEN PREVIO]**: conclusión de resultados anteriores descrita en documentación, pero sin salida original disponible; no está revalidada.
> - **[DEDUCIDO]**: inferencia que debe contrastarse con el esquema o comportamiento real.
> - **[PENDIENTE / NO VERIFICADO]**: requiere una evidencia que aún no está disponible.
> - **[SIN ACCESO]**: no obtenible desde este entorno.

## 0. Fuentes y estado de las evidencias

- **Esquema de tablas:** se documentó a partir de un `CREATE TABLE` aportado anteriormente por el propietario; ese DDL no está guardado en el snapshot actual ni se ha contrastado con la instancia actual. **[RESUMEN PREVIO]**
- **Código:** disponible en el repositorio y comprobable estáticamente; solo confirma llamadas y supuestos del cliente, no la estructura o permisos activos de Supabase.
- **Archivo SQL:** `consultas-supabase-solo-lectura.sql` contiene las consultas 1–9 y el bloque 10–13, pero no incluye resultados.
- **Salidas de consulta:** no se localizaron las salidas originales de ninguna de las 13 consultas. Para 1–9 hay conclusiones resumidas en esta auditoría previa; para 10–13 no hay resultados ni conclusiones verificables. No se ejecutaron consultas ni se accedió a Supabase para este Issue.

La etiqueta **[RESUMEN PREVIO]** sustituye aquí a cualquier lectura de esas conclusiones como estado actual comprobado. No debe inferirse que la instancia actual coincide con ellas.

### 0.1 Matriz de evidencia por consulta

| Consulta | Qué consulta | Evidencia disponible en el repositorio | Qué falta para verificarla |
|---|---|---|---|
| 1 | RLS activado/forzado por tabla y vista. | Resumen previo en §2.1; no está la salida con filas. | Salida original, con esquema y objeto por fila. |
| 2 | Políticas RLS. | Resumen previo en §2.1 y §9; no están las definiciones originales. | Salida completa, conservando roles, comandos, `USING` y `WITH CHECK`; se pueden redactar identificadores sensibles sin alterar las condiciones. |
| 3 | Triggers. | Resumen previo en §4 y §6; no está la salida original. | Salida con tabla, evento, timing y función invocada. |
| 4 | Definiciones y propiedades de funciones de `public`. | Resumen previo en §4 y §9; no están las definiciones originales. | Salida de nombres, argumentos, retorno, `SECURITY DEFINER` y definición; revisar/redactar valores sensibles antes de compartir. |
| 5 | Definiciones de vistas. | Resumen previo en §2.1 y §9; no están las definiciones originales. | Salida de cada vista y su definición para confirmar qué tablas/datos expone. |
| 6 | Índices de `public` y `storage`. | Resumen previo en §2.2–§2.7 y §5; no está la salida original. | Salida completa de índices y definiciones, incluidas condiciones de índices parciales. |
| 7 | Configuración de buckets. | Resumen previo en §7; no está la salida original. | Salida de `public`, límite de tamaño y tipos MIME permitidos por bucket. |
| 8 | Permisos directos de `anon` y `authenticated` sobre tablas/vistas de `public`. | Resumen previo en §2.1 y §9; no está la salida original. | Salida completa por objeto, rol y privilegio. |
| 9 | Recuentos aproximados (`n_live_tup`). | Solo consta el resumen de que devolvió cero en todas las tablas (§10); no está la salida original. | Salida por tabla y fecha/contexto de la consulta. Aun con salida, es estadística aproximada, no prueba de tablas vacías. |
| 10 | Privilegios `EXECUTE` para `anon`, `authenticated` y `PUBLIC`. | No hay resultado ni conclusión verificable. | Salida completa de funciones, grantee y privilegio para evaluar invocabilidad. |
| 11 | Opciones `reloptions` de vistas (`security_invoker`). | No hay resultado ni conclusión verificable. | Salida por vista; no inferir el modo de ejecución a partir de los grants. |
| 12 | Tablas incluidas en publicaciones de Realtime. | No hay resultado ni conclusión verificable. | Salida de publicaciones/esquemas/tablas para contrastar con las suscripciones del cliente. |
| 13 | Recuentos exactos de seis tablas. | No hay resultado ni conclusión verificable. | Salida de tabla y recuento para `users`, `albums`, `categories`, `master_cards`, `user_collections` y `user_cards`. |

Para cerrar la verificación se necesitan las salidas originales de 1–9 y los resultados de 10–13, con fecha y confirmación de qué proyecto/entorno se consultó. No incluir claves, tokens, datos personales ni otros secretos. No volver a ejecutar consultas como parte de esta tarea.

**Correcciones de la auditoría previa.** La revisión previa indicó que el primer `CREATE TABLE` aportado no incluía las restricciones UNIQUE ni los triggers, y resumió catálogos que corregían esas conclusiones. Las siguientes son **conclusiones previas**, no verificadas contra la instancia actual porque faltan las salidas originales:
- "No hay UNIQUE en `user_collections`, `user_cards`, `master_cards` ni `users.nickname`": la auditoría previa lo corrigió; esas restricciones se registraron en §5. **[RESUMEN PREVIO]**
- "El `upsert` de `user_cards` no puede funcionar": la auditoría previa registró un índice compatible. **[RESUMEN PREVIO]**
- "Falta el trigger que crea el perfil": la auditoría previa registró `on_auth_user_created` → `handle_new_user()`. **[RESUMEN PREVIO]**
- "Borrar un cromo maestro con dueños falla por FK": la auditoría previa registró un trigger `BEFORE DELETE` que borra antes los `user_cards`; también registró una FK que impediría borrar categorías asociadas (§6). **[RESUMEN PREVIO]**

## 1. Proyecto Supabase

- `supabase-client.js` (líneas 12-19) contiene dos configuraciones: una comentada y otra activa, de proyectos distintos. El historial de git tiene **tres** proyectos distintos. **[COMPROBADO EN FUENTE DISPONIBLE: código e historial]**
- Las claves del código son *publishable*. No se reproducen aquí. **[COMPROBADO EN EL CÓDIGO]**

## 2. Tablas de `public`

La estructura de las tablas en §2.2–§2.7 transcribe el esquema aportado anteriormente y las restricciones resumidas de la consulta 6. No hay migraciones ni salidas originales de esquema/catálogos en el snapshot, por lo que estos detalles no confirman el estado actual de la base de datos. **[RESUMEN PREVIO]**

### 2.1 Estado de RLS y permisos (resumen)

| Tabla / vista | RLS | Políticas | Permisos para `anon` |
|---|---|---|---|
| `users` | **DESACTIVADO** | 4 (inertes mientras RLS esté desactivado) | **SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER** |
| `albums` | Activado | 7 | Todos |
| `categories` | Activado | 5 | Todos (sin `SELECT` efectivo, ver políticas) |
| `master_cards` | Activado | 5 | Todos |
| `user_collections` | Activado | 8 | Todos |
| `user_cards` | Activado | 9 | Todos |
| `user_collection_stats` (vista) | Sin RLS | — | **SELECT** y resto de privilegios |
| 8 vistas `admin_*` | Sin RLS | — | **SELECT** y resto de privilegios |

**[RESUMEN PREVIO]** (conclusiones atribuidas a consultas 1, 2 y 8; salidas no disponibles). Los privilegios `TRUNCATE`, `REFERENCES` y `TRIGGER` no los filtra RLS.

### 2.2 `users` (perfil)
| Columna | Tipo | Restricciones |
|---|---|---|
| `id` | uuid | PK; FK → `auth.users(id)` |
| `email` | text | NOT NULL, UNIQUE |
| `name` | text | NOT NULL |
| `role` | text | DEFAULT `'user'`; CHECK `('admin','user')` |
| `avatar_url`, `full_name`, `nickname` | text | — |
| `created_at`, `updated_at` | timestamptz | DEFAULT `now()` |

Índice parcial **UNIQUE sobre `nickname` WHERE nickname IS NOT NULL** (`users_nickname_unique`). **[RESUMEN PREVIO]** (consulta 6)

### 2.3 `albums`
`id` (PK), `name` NOT NULL, `season`, `competition`, `color` (DEFAULT `'#10B981'`), `cover_image` (**sin uso en el código**), `created_by` (FK → `users`), `is_active` (DEFAULT `true`), `created_at`, `updated_at`. **[RESUMEN PREVIO]**

### 2.4 `categories`
`id` (PK), `album_id` (FK → `albums`, **anulable**), `name` NOT NULL, `color`, `is_basic`, `created_at`, `updated_at`. **No tiene `order`.** UNIQUE `(album_id, name)`. **[RESUMEN PREVIO]**

### 2.5 `master_cards` (catálogo)
`id` (PK), `album_id` (FK, anulable), `number` NOT NULL, `player_name` NOT NULL, `team`, `category_id` (FK → `categories`, anulable), `created_at`, `updated_at`. UNIQUE `(album_id, number)`. **[RESUMEN PREVIO]**

### 2.6 `user_collections` (usuario ↔ álbum)
`id` (PK), `user_id` (FK, anulable), `album_id` (FK, anulable), `joined_at`, `last_updated`. UNIQUE `(user_id, album_id)`. **[RESUMEN PREVIO]**

### 2.7 `user_cards` (estado de cada cromo por usuario)
`id` (PK), `user_id` (FK, anulable), `collection_id` (FK → `user_collections`, anulable), `master_card_id` (FK → `master_cards`, anulable, **sin `ON DELETE`**), `status` (DEFAULT `'falta'`; CHECK `falta|tengo|cambiado`), `duplicates_count` (DEFAULT 0; CHECK ≥ 0), `notes`, `created_at`, `updated_at`. UNIQUE `(user_id, master_card_id)`. **[RESUMEN PREVIO]**

### 2.8 Lo que el código usa y no existe
- `SupabaseDB` referencia las tablas `cards` y `profiles`, pero no tiene consumidores en el código. **[COMPROBADO EN EL CÓDIGO]**
- La auditoría previa indicó que las tablas `cards` y `profiles` no existen y que no existen las columnas antiguas de `albums` (`user_id`, `total_cards`, `cards_owned`…) ni `categories.order`. Sin resultados de catálogo actuales, esas ausencias quedan como **[RESUMEN PREVIO]**.

## 3. Relaciones

El diagrama se deriva del esquema aportado previamente, no de migraciones ni de una introspección reproducible disponible en este snapshot. **[RESUMEN PREVIO]**

```
auth.users ──1:1── users                        (trigger on_auth_user_created → handle_new_user)
users ──< albums (created_by)
users ──< user_collections (user_id)            ─┐
albums ──< user_collections (album_id)          ─┤ UNIQUE(user_id, album_id)
albums ──< categories (album_id)                  UNIQUE(album_id, name)
albums ──< master_cards (album_id)              ─┐ UNIQUE(album_id, number)
categories ──< master_cards (category_id)        │ (sin ON DELETE)
user_collections ──< user_cards (collection_id)  │
master_cards ──< user_cards (master_card_id)    ─┘ UNIQUE(user_id, master_card_id)
users ──< user_cards (user_id)
```

## 4. Triggers y funciones (`public`)

La lista siguiente transcribe resultados resumidos anteriormente de las consultas 3–4. Sus salidas y definiciones originales no están disponibles para volver a comprobarlas. **[RESUMEN PREVIO]**

| Tabla | Trigger | Momento | Función | Efecto |
|---|---|---|---|---|
| `auth.users` | `on_auth_user_created` | AFTER INSERT | `handle_new_user()` (SECURITY DEFINER) | Crea o actualiza `users` con rol `'user'`. |
| `master_cards` | `trigger_create_user_cards_for_new_master` | AFTER INSERT | `create_user_cards_for_new_master()` (DEFINER) | Crea `user_cards` de ese cromo para todas las colecciones del álbum. |
| `master_cards` | `trigger_delete_user_cards_for_master` | BEFORE DELETE | `delete_user_cards_for_master()` (DEFINER) | Borra todos los `user_cards` de ese cromo. |
| `master_cards` | `trigger_sync_master_card_updates` | AFTER UPDATE | `sync_master_card_updates()` | No hace nada (solo `RETURN NEW`). |
| `user_collections` | `after_user_collection_insert` | AFTER INSERT | `create_user_cards_from_master()` (**no** DEFINER) | `INSERT … ON CONFLICT (user_id, master_card_id) DO UPDATE`. |
| `user_collections` | `trigger_create_user_cards` | AFTER INSERT | `create_user_collection_cards()` (DEFINER) | `INSERT` simple de los cromos. |
| `user_collections` | `trigger_create_user_cards_for_collection` | AFTER INSERT | `create_user_cards_for_collection()` (DEFINER) | `INSERT` simple de los cromos. |
| `albums`, `master_cards`, `user_cards`, `user_collections`, `users` | `update_*_updated_at` | BEFORE UPDATE | `update_updated_at_column()` | Pone `updated_at = now()`. |

**Hallazgo de triggers (DEDUCIDO a partir de resúmenes previos; prioritario de verificar).** Si la lista de tres triggers de `user_collections` es actual, todos se dispararían en el mismo `INSERT`. PostgreSQL los ejecutaría en orden alfabético. El primero (`after_user_collection_insert`) insertaría los cromos con `ON CONFLICT`; los dos siguientes harían `INSERT` simple de los mismos pares `(user_id, master_card_id)`. Ese `INSERT` podría violar la UNIQUE y provocar un error 23505 en toda la sentencia. El código de `joinCollection` tiene una rama para ese error (`js/api.js:791`). Ni la lista actual de triggers ni el comportamiento de la operación están verificados en este Issue. Si se requiere confirmar el comportamiento, debe probarse en desarrollo, no en producción.

**Funciones SECURITY DEFINER sin comprobar al usuario:** el resumen previo de la consulta 4 indicaba que `clean_user_cards_for_album(p_user_id, p_album_id)` y `join_collection_clean(p_user_id, p_album_id)` reciben el usuario como parámetro y no comparan con `auth.uid()`. Sus definiciones actuales no están disponibles y la consulta 10 —permisos `EXECUTE`— carece de resultados. No se puede concluir que un rol pueda invocarlas. **[RESUMEN PREVIO / PERMISOS PENDIENTES]**

**Funciones de administración:** el resumen previo de la consulta 4 atribuía `SECURITY DEFINER` y ausencia de comprobación de rol a `admin_get_albums_chart()` y `admin_get_user_growth_chart(days)`. No se dispone de las definiciones originales; quién puede invocarlas depende además de privilegios `EXECUTE` aún no obtenidos. **[RESUMEN PREVIO / PERMISOS PENDIENTES]**

El resumen previo de la consulta 4 describía `is_admin()` como `SECURITY DEFINER` y con consulta a `users.role`; la definición actual y si es la única función de rol no se han vuelto a verificar. **[RESUMEN PREVIO]**

## 5. Índices y restricciones

Las restricciones e índices UNIQUE siguientes se reportaron a partir del resumen de la consulta 6; no se dispone de su salida original para confirmar que sigan presentes. **[RESUMEN PREVIO]**

| Tabla | Índice UNIQUE |
|---|---|
| `users` | `users_email_key`; `users_nickname_unique` (parcial, nickname no nulo) |
| `albums` | PK |
| `categories` | `(album_id, name)` |
| `master_cards` | `(album_id, number)` |
| `user_collections` | `(user_id, album_id)` |
| `user_cards` | `(user_id, master_card_id)` |

El resumen previo también identificó como redundantes: `idx_master_cards_album`, `idx_users_email`, `idx_users_id`, `idx_user_collections_user`, `idx_user_cards_user` e `idx_master_cards_number`. La redundancia no está revalidada sin la salida original. **[RESUMEN PREVIO]**

## 6. Hallazgos de integridad

1. **Triggers duplicados en `user_collections`** (ver §4). El análisis depende de la lista previa de triggers y restricciones, que falta revalidar. Alta si se confirma. **[DEDUCIDO / RESUMEN PREVIO]**
2. **Borrado de álbum (desde el cliente) con RLS.** El flujo de borrado sí aparece en el código (`js/api.js:101-231`), pero las políticas y triggers en que se basa el análisis son solo resúmenes previos. El resultado propuesto —posible borrado de progreso/catálogo y fallo al borrar el álbum— es una hipótesis; no se ha probado ni debe tratarse como comportamiento actual confirmado. Alta si se confirma. **[DEDUCIDO / VERIFICACIÓN PENDIENTE]**
3. **Categorías con cromos.** El esquema previamente aportado indicaba una FK sin `ON DELETE`; si sigue siendo así, borrar una categoría asociada puede fallar. No se verificó contra la instancia actual. **[RESUMEN PREVIO; comportamiento inferido]**
4. **Claves foráneas anulables.** El esquema previo describía `user_collections.user_id`, `user_cards.user_id`, `master_cards.album_id` y otros FK como anulables. Hace falta confirmar el DDL actual. **[RESUMEN PREVIO]**
5. **Apodo único.** El resumen de la consulta 6 reportó un índice UNIQUE parcial; la regla de base de datos actual no está comprobada. **[RESUMEN PREVIO]**
6. **`getUserCards` y relaciones nulas.** El código accede a `uc.master_card.number` (`js/api.js:969-973`). Que `master_card_id` permita NULL se reportó en el esquema previo; el riesgo de fallo es condicional a que la relación esté ausente y no se verificó en Supabase. **[CÓDIGO COMPROBADO / ESQUEMA PREVIO]**

## 7. Storage

- El resumen previo de la consulta 7 describe el bucket `user-avatars` como **público**, sin límite de tamaño ni lista MIME. Según ese resumen, el límite de 2 MB estaría solo en el cliente. No se dispone de la salida original para confirmar la configuración actual. **[RESUMEN PREVIO]**
- El mismo resumen describe políticas de lectura pública y de escritura restringida a una ruta cuyo UUID coincide con `auth.uid()`. Las políticas actuales no están verificadas. **[RESUMEN PREVIO]**
- Si el bucket sigue siendo público, sus objetos públicos se leen sin autorización por RLS; la configuración vigente sigue pendiente. **[DEDUCIDO CONDICIONALMENTE]**

## 8. Realtime

- La publicación `supabase_realtime` y sus tablas no se pueden confirmar: la consulta 12 no tiene resultado. Que el cliente se suscriba a `master_cards` y `categories` (`js/realtime-sync.js`) no demuestra que esas tablas estén publicadas. **[PENDIENTE / NO VERIFICADO]**

## 9. Seguridad de la base de datos

Este apartado es el más urgente. Resumen; detalle en `06-seguridad.md`.

- **`users`:** el resumen de las consultas 1 y 8 indicó RLS desactivado y grants amplios a `anon`. Si el resumen representa el estado actual, supondría riesgo de lectura/modificación de perfiles; la salida original y una verificación de acceso no están disponibles. No se intentó acceder a datos. **[RESUMEN PREVIO / IMPACTO DEDUCIDO]**
- **Políticas de `users`:** el resumen de la consulta 2 indicó que la política "Users can update own profile" carecía de un `WITH CHECK` restrictivo. El efecto de permitir cambios de `role` depende de que RLS y esa política estén activos/configurados como se resumió; la definición actual no está disponible. **[RESUMEN PREVIO / RIESGO CONDICIONAL]**
- **Vistas:** los resúmenes de consultas 5 y 8 registraron grants `SELECT` para `anon` en vistas. La consulta 11, que permitiría comprobar `security_invoker`, no tiene resultado. No se puede afirmar que las vistas actuales omitan esa opción, que salten RLS ni que expongan datos; esos impactos quedan como preguntas pendientes. **[RESUMEN PREVIO / IMPACTO NO VERIFICADO]**
- **Política `Allow insert for triggers`** en `user_cards`: el resumen de consulta 2 la describió para `authenticated` con `WITH CHECK (true)`. Si sigue presente, permitiría inserciones con cualquier `user_id`; la política y el acceso efectivo no se verificaron de nuevo. **[RESUMEN PREVIO / RIESGO CONDICIONAL]**
- **Admin identificado también por email en RLS:** el resumen de consulta 2 describió políticas que usan `auth.email()` y otras que usan rol. Las definiciones actuales no están disponibles. **[RESUMEN PREVIO]**
- **Privilegio `TRUNCATE`:** el resumen de consulta 8 lo reportó para `anon` y `authenticated`; no se dispone de la salida ni se verificó su vigencia. RLS no filtra `TRUNCATE`. **[RESUMEN PREVIO]**
- **Funciones DEFINER:** los resúmenes de consulta 4 indicaron funciones sin comprobación de usuario (§4); la consulta 10, necesaria para saber quién puede ejecutarlas, carece de resultados.

## 10. Recuentos

El único dato registrado es un resumen previo según el cual `n_live_tup` de la consulta 9 fue **0** para todas las tablas. No se conserva la salida original. Es un estimado que puede estar desactualizado y **no demuestra que las tablas estén vacías**. La consulta 13, sin resultado, es la que proporcionaría recuentos exactos de las seis tablas. **[RESUMEN PREVIO / ACTUALIDAD NO VERIFICADA]**

## 11. Lo que aún falta

1. **Salidas originales de 1–9:** los resúmenes previos no bastan para cotejar cada fila ni saber si describen la instancia actual. Ver matriz §0.1.
2. **Consultas 10–13:** conseguir las salidas íntegras de permisos `EXECUTE`, opciones de vistas, tablas publicadas en Realtime y recuentos exactos; sin ellas no se puede cerrar esas comprobaciones.
3. **Esquema vigente:** obtener el DDL/migraciones o una introspección actual de tablas, claves foráneas, nulabilidad, restricciones, índices, vistas, triggers y funciones. El esquema aportado previamente no es un snapshot actual.
4. **Riesgos condicionados:** contrastar políticas/grants y definiciones actuales antes de concluir sobre exposición, ejecución de funciones SECURITY DEFINER o cascadas de borrado. No realizar pruebas destructivas ni pruebas contra producción.
5. **Configuración de Auth:** confirmación de email, proveedores y URL permitidas de redirección requieren acceso de solo lectura al panel. **[SIN ACCESO]**

No ejecutar consultas ni acceder a Supabase desde este Issue. Para completar la auditoría, el propietario debe facilitar salidas de solo lectura identificadas por número, fecha y entorno/proyecto, revisadas para excluir secretos y datos personales. Los resultados faltantes no se sustituyen por inferencias.
