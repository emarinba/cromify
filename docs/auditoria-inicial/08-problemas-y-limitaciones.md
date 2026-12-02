# 08 · Problemas, carencias y limitaciones detectadas

> **Leyenda:** **[COMPROBADO]** verificado leyendo el código (archivo:línea). **[INFERIDO]** deducido, no reproducido en navegador. **[NO VERIFICADO]** depende de configuración de Supabase o Vercel.
> **Severidad:** **Alta** = afecta a datos, seguridad o hace fallar una función principal. **Media** = degrada una función o es un riesgo condicionado. **Baja** = calidad, mantenimiento o cosmético.
> **Nota:** no se propone solución en este documento. Se describe el estado actual.

## A. Funcionales (lo que no hace lo que dice)

| ID | Sev. | Problema | Ubicación | Estado |
|---|---|---|---|---|
| F-01 | Alta | El dashboard de usuario muestra **0** en todas las estadísticas. `API.getUserStats()` devuelve un **array** de filas, pero `renderUserStats` lee propiedades de un **objeto** (`stats.total_collections`). | `js/user-ui.js:75`, `:100-117`; `js/api.js:1046-1061` | [COMPROBADO] |
| F-02 | Alta | Los gráficos del panel de analítica **nunca se dibujan**. Los ids que usa el JS (`chartUserGrowth`, `chartAlbums`, `chartProgressDistribution`, `recentActivityList`, `topCollectedCards`, `mostDuplicatedCards`, `btnRefreshAnalytics`) no existen en `index.html`. Las consultas se ejecutan igualmente. | `js/analytics-ui.js:141`, `:213`, `:296`, `:412`, `:473`, `:493`; `js/analytics-api.js:139-430`; `index.html:213-252` | [COMPROBADO] |
| F-03 | Alta | Al unirse a un álbum, si la base de datos devuelve colisión `23505`, el código reasigna una constante y lanza `TypeError`. | `js/api.js:782` (`const`) y `:803` (asignación) | [COMPROBADO] |
| F-04 | Alta | El flujo "¿Olvidaste tu contraseña?" no se puede completar: el enlace va a `/reset-password`, que no existe ni tiene manejador. **Confirmado en producción: 404.** | `js/profile-ui.js:518-530` | [COMPROBADO] |
| F-05 | Media | Los listeners del perfil se **acumulan** en cada apertura: solo el botón "volver" se clona. Guardar nombre o nickname, subir avatar y enviar el email de reset se ejecutan N veces por acción. | `js/profile-ui.js:228-290`; llamada desde `:20` y `js/ui.js:58` | [COMPROBADO] (lectura) |
| F-06 | Media | El listener de cambio de modo login/registro usa `arguments.callee` dentro de una función flecha. Tras cada cambio, el setup completo se vuelve a ejecutar y se añaden listeners duplicados a los formularios. Puede provocar **dobles envíos** de login. | `js/app.js:105-110` | [INFERIDO] |
| F-07 | Media | Las estadísticas de analítica de usuarios y álbumes muestran "undefined" o "NaN%" en algunos campos, porque la API devuelve nombres de campo distintos de los que lee la UI (`user_count` / `collection_count`, `album_name` / `name`, `card_number` / `number`, `user_name` / `user_label`, etc.). | `js/analytics-api.js:142-182`, `:231`, `:269-272`; `js/analytics-ui.js:121`, `:159`, `:308`, `:379-392`, `:432`, `:484-517` | [COMPROBADO] |
| F-08 | Media | La rama `user_registered` de la actividad reciente es inalcanzable (la API solo genera `joined`). | `js/analytics-ui.js:424-437`; `js/analytics-api.js:176-182` | [COMPROBADO] |
| F-09 | Media | El borrado de álbum muestra "eliminado completamente" aunque un lote haya fallado. Puede quedar un borrado parcial. | `js/api.js:101-231`; `js/admin-ui.js:260` | [COMPROBADO] |
| F-10 | Media | Guardar un álbum nuevo no es atómico: si falla la creación de la categoría "Básica", queda un álbum sin categorías y reintentar crea un duplicado. | `js/admin-ui.js:152-196` | [COMPROBADO] |
| F-11 | Media | La importación CSV separa por coma sin comillas: un nombre como "Smith, John" se parte en dos campos sin aviso. | `js/admin-ui.js:717` | [COMPROBADO] |
| F-12 | Media | El cambio masivo de categoría acepta cualquier texto: `"abc"` se convierte en `0`, y los sufijos se pierden ("10A" y "10B" se tratan igual). Un fallo parcial deja cambios a medias. | `js/bulk-actions.js:43-68`, `:103-108` | [COMPROBADO] |
| F-13 | Media | El modo compacto de repetidos pierde el contador "(×n)", y copiar en modo compacto produce el formato agrupado, porque no hay rama para ese modo. | `js/cards-lists.js:91-92`, `:330-373` | [COMPROBADO] |
| F-14 | Media | Los criterios de "repetido" no coinciden entre vistas: en la vista de colección no se exige `status === 'tengo'`; en los modales sí. | `js/user-ui.js:477`; `js/cards-lists.js:76-78` | [COMPROBADO] |
| F-15 | Media | La agrupación por "categoría básica" tiene dos criterios distintos: uno acepta nombre o `is_basic`, el otro solo `is_basic`. Vista y modales pueden mostrar grupos diferentes. | `js/card-groups.js:60-64`; `js/cards-lists.js:124` | [COMPROBADO] |
| F-16 | Media | El borrado de categoría no advierte de los cromos asociados. Con el esquema real, falla por FK y la UI muestra un error genérico. Ver F-30. | `js/admin-ui.js:563-575` | [COMPROBADO] |
| F-17 | Media | La recarga en tiempo real no tiene *debounce*: un import de N cromos genera N toasts y N recargas. | `js/realtime-sync.js:76-131` | [COMPROBADO] |
| F-18 | Baja | El toast reutiliza un temporizador compartido: un toast anterior puede ocultar el nuevo antes de tiempo. | `js/utils.js:26-52` | [COMPROBADO] |
| F-19 | Baja | El modo de agrupación de los modales se resetea a `grouped` en lógica, pero la clase `active` del botón no se actualiza al reabrir. | `js/cards-lists.js:15-36` | [COMPROBADO] |
| F-20 | Baja | La búsqueda no normaliza acentos: "jose" no encuentra "José". | `js/user-ui.js:41` | [INFERIDO] |
| F-21 | Baja | El cambio de contraseña **no** cambia la contraseña: solo envía email de restablecimiento. | `js/profile-ui.js:511-530` | [COMPROBADO] |
| F-22 | Baja | Los colores por defecto de categoría difieren entre archivos (`#ED8936`, `#6366F1`, `#718096`), y en `user-ui.js:375` no hay valor de respaldo. | `js/user-ui.js:362`, `:375`; `js/profile-ui.js:106` | [COMPROBADO] |
| F-23 | Baja | Cerrar modales depende de `e.target.getAttribute`: si se añade un icono dentro del botón de cierre, el cierre deja de funcionar. | `js/ui.js:83` | [COMPROBADO] |
| F-24 | Baja | Mensajes de error genéricos o en inglés en algunos puntos (`'Error getting albums'` en consola). | `js/api.js:31`, `:50`, varios | [COMPROBADO] |
| F-25 | Baja | Un cromo con `master_card` borrado o inexistente hace fallar la carga de la colección completa. `user_cards.master_card_id` es anulable en el esquema. | `js/api.js:969-973`; esquema `user_cards` | [COMPROBADO] |
| F-26 | — | **ANULADO.** El esquema completo tiene UNIQUE `(user_id, album_id)` en `user_collections` (consulta 6). Las colisiones producen 23505, que el código gestiona. Véase también F-33. | — |
| F-27 | — | **ANULADO.** El esquema completo tiene UNIQUE `(user_id, master_card_id)` en `user_cards` (consulta 6). El `upsert` sí tiene índice de conflicto. Véase también F-33. | — |
| F-28 | — | **ANULADO.** El esquema completo tiene UNIQUE `(album_id, number)` en `master_cards` (consulta 6). | — |
| F-29 | — | **ANULADO.** Existe índice único parcial `users_nickname_unique` (consulta 6). | — |
| F-30 | Media | Borrar una **categoría** con cromos falla por FK sin `ON DELETE`. Error genérico, sin aviso previo. (Borrar un cromo maestro con dueños sí funciona: un trigger `BEFORE DELETE` borra antes sus `user_cards`.) | `js/admin-ui.js:563-575`; esquema `master_cards.category_id` | [COMPROBADO] |
| F-31 | — | **ANULADO.** Existe el trigger `on_auth_user_created` → `handle_new_user()` (consulta 3). | — |
| F-32 | Baja | Columna `albums.cover_image` presente en el esquema y sin uso en el código. | esquema `albums`; grep sin resultados | [COMPROBADO] |
| F-33 | Alta | **Triggers duplicados en `user_collections`.** Tres triggers AFTER INSERT se disparan en el mismo `INSERT`. Uno inserta con `ON CONFLICT`, y los otros dos hacen `INSERT` simple de los mismos pares `(user_id, master_card_id)`. Eso debería producir 23505 y romper la sentencia. Si ocurre, unirse a un álbum con cromos falla. No se ha observado en uso, así que hay que confirmarlo en un entorno de desarrollo. | `consultas 3 y 6`; `js/api.js:791` | [DEDUCIDO] (prioritario de verificar) |
| F-34 | Alta | **Borrado de álbum con RLS.** Los `DELETE` de `user_cards` y `user_collections` sobre filas de **otros** usuarios no tienen política: RLS no devuelve error y no borra nada. El borrado de `master_cards` sí elimina los `user_cards` ajenos (trigger). El `DELETE` de `albums` falla por la FK de las colecciones de otros. Resultado probable: catálogo y progreso ajenos borrados, álbum conservado, error mostrado. | `js/api.js:101-231`; consultas 2 y 3 | [DEDUCIDO] (no probado) |

## B. Seguridad (resumen; detalle en `06-seguridad.md`)

| ID | Sev. | Problema | Estado |
|---|---|---|---|
| S-01 | Alta | Rol de administrador decidido en el cliente por email literal; el rol de la base de datos se ignora. | [COMPROBADO] |
| S-02 | Alta | La sesión restaurada desde `localStorage` no se valida contra Supabase. | [COMPROBADO] |
| S-03 | Alta | Toda la lógica de administración corre en el cliente; la protección real es RLS, **no visible**. | [COMPROBADO] + [NO VERIFICADO] |
| S-04 | Alta | Operaciones de borrado que afectan a datos de otros usuarios, desde el cliente. | [COMPROBADO] + [NO VERIFICADO] |
| S-05 | Alta | XSS potencial por `innerHTML` con datos sin escapar; el caso más serio afecta al panel de administración (`user_label`). | [COMPROBADO] (lectura) |
| S-06 | Media | Sin CSP, `X-Frame-Options`, `X-Content-Type-Options` ni `Referrer-Policy` en producción (HSTS sí). Scripts de CDN sin SRI y con versión flotante (`supabase-js@2`, `lucide@latest`). | [COMPROBADO] (en vivo y en código) |
| S-07 | Media | Email de administrador en el código fuente de un **repositorio público**. | [COMPROBADO] |
| S-08 | Media | Datos personales en la consola del navegador y en `localStorage`. | [COMPROBADO] |
| S-09 | Media | Avatares: SVG permitido, validación solo en cliente, avatares antiguos no se borran. | [COMPROBADO] + [NO VERIFICADO] |
| S-10 | Baja | Cierre de sesión solo local. | [COMPROBADO] |
| DB-01 | **Crítica** | `users` sin RLS con privilegios completos para `anon`: lectura de emails y nombres, y modificación de `role`, con la clave pública del repositorio. | [COMPROBADO] (catálogo); explotación [DEDUCIDO] |
| DB-02 | **Crítica** | Vistas `admin_*` y `user_collection_stats` legibles por `anon`, sin `security_invoker`. Exponen actividad por usuario. | [COMPROBADO] (grants); bypass de RLS [DEDUCIDO] |
| DB-03 | Alta | Política `Allow insert for triggers` en `user_cards`: cualquier autenticado puede insertar cromos de otro usuario. | [COMPROBADO] |
| DB-04 | Alta | Funciones DEFINER `join_collection_clean` y `clean_user_cards_for_album` sin comprobar `auth.uid()`. | [DEDUCIDO] (consulta 10 pendiente) |
| DB-05 | Media | Política de perfil sin `WITH CHECK`: con RLS activo, permitiría auto-asignarse `role = 'admin'`. | [COMPROBADO] |
| DB-06 | Media | Admin identificado por email también dentro de RLS. | [COMPROBADO] |
| DB-07 | Media | Bucket `user-avatars` público, sin límite de tamaño ni lista MIME. | [COMPROBADO] |
| DB-08 | Baja | TRUNCATE concedido a `anon` y `authenticated`. | [COMPROBADO] |

## C. Arquitectura y código

| ID | Sev. | Problema | Ubicación | Estado |
|---|---|---|---|---|
| C-01 | Alta | **Dos modelos de datos en el mismo código.** `SupabaseDB` (tablas `cards` y `profiles`) no tiene consumidores. El modelo que usa la app es `API`. | `supabase-client.js:59-678` | [COMPROBADO] |
| C-02 | Alta | `SupabaseDB` no puede funcionar contra el esquema real: consulta las tablas `cards` y `profiles`, que no existen, y columnas de `albums` y `categories` (`order`, `total_cards`, etc.) que tampoco. Además, `getTeams` y `getAlbumStats` usan la variable `supabase` (el SDK), no `supabaseClient`. Se carga en todas las páginas sin usarse. | `supabase-client.js:59-678`, `:651`, `:669`, `:686`; esquema completo | [COMPROBADO] |
| C-03 | Media | `clearCollectionCache` está definido **dos veces**; la segunda sustituye a la primera. | `js/api.js:481`, `:536` | [COMPROBADO] |
| C-04 | Media | Patrón de **clonar elementos para eliminar listeners** (`replaceWith(cloneNode)`) usado en muchos sitios, en lugar de gestionar los listeners. Es frágil y costoso. | `js/user-ui.js:769-783`; `js/admin-ui.js:486-499`; `js/profile-ui.js:231` (y otros) | [COMPROBADO] |
| C-05 | Media | **Estado global mutable** repartido en objetos singleton (`Auth`, `UI`, `UserUI`, `AdminUI`, `CardGroups`, `API`) más variables en `window`, y el DOM como fuente de verdad en partes. | `js/*.js` | [COMPROBADO] |
| C-06 | Media | **Lógica de agrupación duplicada** en cuatro sitios (`CardGroups.group`, `renderGrouped`, `renderGroupedDuplicates`, `getTextToCopy*`). Y tres renderers de cromo distintos. | `js/card-groups.js:56-127`; `js/cards-lists.js` | [COMPROBADO] |
| C-07 | Media | Consultas duplicadas en analítica (`getAlbumsChart` repite `getAlbumsPopularity`; top cromos repetidos). Cada carga de dashboard descarga `user_cards` completa varias veces. | `js/analytics-api.js:124-152`, `:243-338`, `:407-438`; `:55`, `:203`, `:249`, `:299` | [COMPROBADO] |
| C-08 | Media | Consultas sin paginación ni límite. Con más de 1000 filas, PostgREST puede truncar los resultados sin aviso (si no se ha cambiado el límite del proyecto). | `js/analytics-api.js:27-56`, `:129`, `:198`, `:248`, `:298` | [INFERIDO] |
| C-09 | Media | Código muerto: funciones sin llamadas y ramas inalcanzables (ver §D). | Ver §D | [COMPROBADO] |
| C-10 | Media | Errores silenciados en analítica: devuelven ceros o `[]` sin avisar, a diferencia de otras funciones que sí relanzan. | `js/analytics-api.js:84-98`, `:150`, `:186`, `:236`, `:286`, `:336`, `:400`, `:436` | [COMPROBADO] |
| C-11 | Media | `joinCollection` tiene esperas fijas en el cliente (200 ms por lote y 1,5 s) y borra cromos del usuario antes de crear la colección ("limpieza agresiva"). | `js/api.js:722-768` | [COMPROBADO] |
| C-12 | Media | En `_createUserCardsManually` el conteo suma lotes aunque sus upserts hayan fallado. | `js/api.js:1147-1153` | [COMPROBADO] |
| C-13 | Media | Canales Realtime: el `callback` de `setTimeout` no se cancela al desuscribir; no hay manejo de `CHANNEL_ERROR` / `TIMED_OUT`; `isSubscribed` se marca como `true` sin esperar `SUBSCRIBED`. | `js/realtime-sync.js:38-64`, `:95`, `:125` | [COMPROBADO] |
| C-14 | Media | Código de depuración en producción: `console.log` con payloads completos y mensajes con `// DEBUG`. | `supabase-client.js:449`, `:472`; `js/realtime-sync.js:34`, `:54`, `:79`, `:109`; `js/api.js` (múltiples) | [COMPROBADO] |
| C-15 | Baja | Interpolación de valores en cadenas de filtro PostgREST (`.or(...)`). Riesgo bajo por ser UUID. | `js/api.js:1085` | [COMPROBADO] |
| C-16 | Baja | `_ensureNoOrphanedCards` se ejecuta en cada `joinCollection` con colección existente. | `js/api.js:685-688`, `:1068-1098` | [COMPROBADO] |
| C-17 | Baja | Archivos de respaldo (`*.backup`, uno con espacios en el nombre) versionados en el repositorio. No se cargan, pero ocupan y confunden. | `js/api.js.backup`, `js/api (2).backup`, `js/admin-ui.js.backup` | [COMPROBADO] |
| C-18 | Baja | `.DS_Store` sin ignorar y **sin `.gitignore`** en el repositorio. | raíz | [COMPROBADO] |
| C-19 | Baja | Comentarios desactualizados o contradictorios: "las vistas no existen" junto a consultas a vistas; "Ver card-grouping.js ELIMINADO". | `js/analytics-api.js:24` vs `:109`; `index.html:848` | [COMPROBADO] |
| C-20 | Baja | JSDoc duplicado; variables no usadas (`modal` en `admin-ui.js:117`, `:588`); `showLoader` recibe un argumento que ignora. | `js/admin-ui.js:192-197`, `:256` | [COMPROBADO] |
| C-21 | Baja | Sin ningún test automatizado, sin linter, sin formateador y sin CI en el repositorio. | raíz | [COMPROBADO] |
| C-22 | Baja | Mezcla de estilos: 7 atributos `style=` inline en `index.html` y enlaces de texto HTML fijo montados con `innerHTML` en `app.js` para cambiar el modo login/registro. | `index.html` (7 casos); `js/app.js:95`, `:101` | [COMPROBADO] |

## D. Código sin uso o inacabado

**Funciones sin llamadas** (verificado con búsqueda en el repositorio):
- `AnalyticsAPI.getUsersByDay` (`js/analytics-api.js:104`) y `AnalyticsAPI.getUserStats` (`:343`), que leen vistas no usadas.
- `RealtimeSync.getStatus` (`js/realtime-sync.js:164`).
- `Utils.formatDate` (`js/utils.js:87`), `hexToRgb` (`:109`), `calculateProgress` (`:201`), `parseCardNumbers` (`:235`), `copyToClipboard` (`:261`, duplicado en `js/cards-lists.js:284-325`).
- `UI.showError` (`js/ui.js:361`), `ScrollToTop.destroy` (`js/scroll-to-top.js:62`).
- `SupabaseDB` completo (`supabase-client.js:59-678`) salvo para fines de consulta.
- Funciones de `API` sin llamadas externas: `reloadUserCards` (`js/api.js:924`).

**Variables escritas y nunca leídas:** `UI.currentView` (`js/ui.js:7`, `:246`); `UserUI.currentAlbumId` (`js/user-ui.js:47`, `:350`).

**Ramas inalcanzables:** `loadTopCards` completo (`js/analytics-ui.js:465-529`) por ids inexistentes; `btnRefreshAnalytics` (`js/analytics-ui.js:543-549`); `btnToggleViewAdmin` (`js/admin-ui.js:446-455`), que no existe en `index.html`; rama `user_registered` (F-08).

**Vistas y RPC no presentes en el repositorio:** `admin_users_by_day`, `admin_user_stats`, `admin_get_user_growth_chart`, `admin_get_albums_chart`, `user_collection_stats`. Si no existen en la base de datos, las llamadas caen siempre al *fallback* o fallan. [NO VERIFICADO]

## E. Carencias funcionales (lo que no existe)

- **Gestión de usuarios** por el administrador: no hay pantalla para listar usuarios, cambiar roles ni desactivar cuentas. El panel de analítica muestra solo agregados.
- **Gestión de roles** y de permisos más allá del administrador único.
- **Recuperación de contraseña** completa (ver F-04).
- **Enrutado por URL:** no hay rutas. Refrescar la página o compartir un enlace no lleva a una vista concreta.
- **Accesibilidad:** sin atributos ARIA en el HTML, sin texto alternativo en imágenes, sin ninguna regla `:focus-visible` en el CSS (solo 13 reglas genéricas `:focus`), y botones solo con icono.
- **Internacionalización:** textos en castellano fijos en el código. No hay sistema de traducción.
- **Pruebas automatizadas, CI y monitorización de errores.**
- **Documentación del proyecto:** no hay README, ni guía de instalación, ni descripción del modelo de datos en el repositorio.
- **Migraciones de base de datos versionadas:** no existen en el repositorio.
- **Exportación o importación de la colección del usuario** (solo se puede importar cromos maestros por parte del administrador).
- **Flujo de intercambio entre usuarios:** existe el estado `cambiado`, pero no se encontró ningún flujo para proponer o aceptar intercambios entre usuarios. [COMPROBADO] (búsqueda en el código)
- **Búsqueda global** entre álbumes o entre usuarios.

## F. Limitaciones de infraestructura

- **Sin proceso de compilación** ni empaquetado: todo el JavaScript se sirve sin minificar, y no hay tree-shaking.
- **Sin gestor de dependencias** (no hay `package.json`). Las librerías vienen de CDN.
- **Sin configuración de Vercel** (no hay `vercel.json`): sin cabeceras, sin reescrituras y sin control de caché en el repositorio. [COMPROBADO]
- **Carga de scripts síncrona:** 3 scripts de CDN en el `<head>` y 16 scripts locales al final del `<body>`, todos sin `defer` ni `type="module"`. Ver orden en `03-arquitectura.md`.
- **Sin estrategia de caché** del lado del cliente más allá de `localStorage` para el usuario.

## G. Limitaciones de la auditoría

Lo que no se ha podido comprobar de forma reproducible en esta verificación:
- La documentación previa resume resultados de catálogo para las consultas Supabase 1–9, pero sus salidas originales no están en el snapshot actual. No se han vuelto a consultar. Las conclusiones de RLS, triggers, funciones, vistas, índices y grants deben tratarse como antecedentes documentados, no como una comprobación actual. [NO VERIFICADO en este snapshot] (ver `04-base-de-datos.md` y `11-verificacion-fase-0.md`)
- Faltan las salidas de las consultas 10–13: permisos EXECUTE, opciones de vistas, tablas publicadas en Realtime y recuentos exactos. [SIN ACCESO]
- Contenido real de las tablas y cantidad exacta de datos. El resumen previo de `n_live_tup = 0` es aproximado y no demuestra que estén vacías. [SIN ACCESO]
- Configuración de Auth en Supabase. [SIN ACCESO]
- Despliegue en Vercel: solo se han visto cabeceras y respuestas públicas de `cromify.vercel.app`. Dominios, variables de entorno (solo nombres) e historial de despliegues [SIN ACCESO].
- Comportamiento en navegadores reales, en móvil y en pantallas de distintos tamaños. No se ha abierto la aplicación en un navegador. [SIN ACCESO] — ver `05-diseno-y-ux.md`.
- Tiempos de carga reales y métricas de Core Web Vitals. [SIN ACCESO]
