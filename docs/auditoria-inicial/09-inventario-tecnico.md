# 09 · Inventario técnico

> Inventario a partir de `git ls-files` y de la lectura del código. Líneas contadas con `wc -l`; tamaños en bytes.

## 1. Archivos versionados

| Archivo | Líneas | Tamaño | Rol | Se carga en `index.html` |
|---|---:|---:|---|:---:|
| `index.html` | 858 | 41.428 B | Estructura de vistas, modales y carga de scripts | — |
| `styles.css` | 8.889 | 184.304 B | Estilos de toda la aplicación | Sí (`:18`) |
| `supabase-client.js` | 699 | 17.773 B | Configuración de Supabase, `initSupabase`, objeto `SupabaseDB` (legado) | Sí (`:840`) |
| `js/utils.js` | 323 | 7.432 B | Utilidades, loader, toast, modales, modo oscuro | Sí |
| `js/auth.js` | 351 | 9.812 B | Objeto `Auth` | Sí |
| `js/api.js` | 1.172 | 36.572 B | Objeto `API`: modelo actual de datos | Sí |
| `js/analytics-api.js` | 439 | 12.226 B | Objeto `AnalyticsAPI` | Sí |
| `js/realtime-sync.js` | 171 | 4.729 B | Objeto `RealtimeSync` | Sí |
| `js/ui.js` | 397 | 11.211 B | Objeto `UI` | Sí |
| `js/card-groups.js` | 243 | 7.631 B | Objeto `CardGroups` | Sí |
| `js/bulk-actions.js` | 127 | 3.727 B | Objeto `BulkActions` | Sí |
| `js/cards-lists.js` | 575 | 19.352 B | Objeto `CardsLists` | Sí |
| `js/profile-ui.js` | 541 | 16.547 B | Objeto `ProfileUI` | Sí |
| `js/admin-ui.js` | 747 | 23.434 B | Objeto `AdminUI` | Sí |
| `js/scroll-to-top.js` | 75 | 1.699 B | Objeto `ScrollToTop` | Sí |
| `js/analytics-ui.js` | 568 | 18.306 B | Objeto `AnalyticsUI` | Sí |
| `js/user-ui.js` | 1.027 | 35.077 B | Objeto `UserUI` | Sí |
| `js/app.js` | 319 | 10.333 B | Objeto `App` y arranque | Sí |
| `js/admin-ui.js.backup` | 679 | 21.074 B | Copia antigua de `admin-ui.js` | **No** |
| `js/api.js.backup` | 919 | 27.058 B | Copia antigua de `api.js` | **No** |
| `js/api.js (2).backup` | 1.054 | 31.919 B | Copia antigua de `api.js` | **No** |

**Totales (calculados con `wc`):**
- 21 archivos versionados: 1 HTML, 1 CSS, `supabase-client.js`, 15 JS cargados por `index.html` y 3 backups que no se cargan.
- Código de la aplicación sin backups (`index.html` + `styles.css` + `supabase-client.js` + JS cargado): **17.521 líneas**. **[COMPROBADO]**
- JavaScript cargado en el navegador: **7.075 líneas** en **15 archivos** de `js/`, más **699** de `supabase-client.js`. Tamaño total del JS cargado: **235.861 bytes (≈ 236 KB)**, sin minificar. **[COMPROBADO]**
- Backups: **2.652 líneas** que no se cargan. **[COMPROBADO]**
- Archivo no versionado: `.DS_Store` (8.196 B), presente en el directorio pero sin ignorar. **[COMPROBADO]**

## 2. Archivos ausentes que son habituales en un proyecto de este tipo

| Archivo | Presente | Efecto |
|---|:---:|---|
| `package.json` | No | Sin dependencias declaradas ni scripts. |
| Lockfile | No | Sin versiones fijas de dependencias. |
| `vercel.json` | No | Sin configuración de despliegue, reescrituras ni cabeceras. |
| `README.md` | No | Sin documentación de instalación ni de uso. |
| `.gitignore` | No | `.DS_Store` sin ignorar. |
| `.env.example` | No | No se usan variables de entorno. |
| `LICENSE` | No | Sin licencia de uso. |
| Tests | No | Sin pruebas automatizadas. |
| CI (`.github/workflows`) | No | Sin integración continua. |
| Migraciones SQL / `schema.sql` | No | El esquema de la base de datos no está versionado. |
| Favicon | No | Sin icono de pestaña. |
| `manifest.webmanifest` | No | No es instalable como PWA. |

## 3. Dependencias externas (CDN)

| Biblioteca | Versión | Origen | Línea | Integridad (SRI) | Carga |
|---|---|---|---|:---:|---|
| `@supabase/supabase-js` | `2` (flotante) | `cdn.jsdelivr.net/npm/@supabase/supabase-js@2` | `index.html:9` | No | Síncrona, en `<head>` |
| `lucide` | `latest` (flotante) | `unpkg.com/lucide@latest` | `index.html:12` | No | Síncrona, en `<head>` |
| `chart.js` | `4.4.0` | `cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js` | `index.html:15` | No | Síncrona, en `<head>` |

**Fuentes externas:** ninguna. **[COMPROBADO]**

**Dependencias de desarrollo:** ninguna declarada. **[COMPROBADO]**

**Dependencias implícitas:** el navegador debe soportar `async/await`, `fetch`, `Promise.all`, `Set`, `Object.entries`, `navigator.clipboard`, `localStorage`, WebSockets y `Array.prototype.flat` (si se usa en algún lado; no verificado).

## 4. Versiones de la plataforma

| Elemento | Versión | Fuente |
|---|---|---|
| Versión de Supabase JS | `2.x` (la que resuelva jsDelivr) | `index.html:9` **[COMPROBADO]** |
| Versión de Chart.js | `4.4.0` | `index.html:15` **[COMPROBADO]** |
| Versión de Lucide | La más reciente en el momento de la carga | `index.html:12` **[COMPROBADO]** |
| Versión del esquema de base de datos | Desconocida | **[SIN ACCESO]** |
| Versión de PostgreSQL de Supabase | Desconocida | **[SIN ACCESO]** |
| Versión de Node en Vercel | No aplica | — |

## 5. Funciones y objetos globales (mapa de API interna)

**Objetos globales de la aplicación** (cada uno en su archivo):

| Objeto | Archivo | Métodos públicos (aprox.) | Responsabilidad |
|---|---|---:|---|
| `Auth` | `js/auth.js` | 12 | Sesión, login, registro, Google, rol |
| `API` | `js/api.js` | 30 | Datos del modelo actual |
| `SupabaseDB` | `supabase-client.js` | 23 | Datos del modelo antiguo (sin uso) |
| `AnalyticsAPI` | `js/analytics-api.js` | 11 | Consultas de analítica |
| `RealtimeSync` | `js/realtime-sync.js` | 6 | Canales en tiempo real |
| `UI` | `js/ui.js` | 14 | Cabecera, menú, pantallas |
| `UserUI` | `js/user-ui.js` | 19 | Dashboard y colección del usuario |
| `AdminUI` | `js/admin-ui.js` | 20 | Panel de administración |
| `AnalyticsUI` | `js/analytics-ui.js` | 10 | Panel de analítica |
| `ProfileUI` | `js/profile-ui.js` | 12 | Perfil |
| `CardGroups` | `js/card-groups.js` | 10 | Agrupación de cromos |
| `CardsLists` | `js/cards-lists.js` | 15 | Modales de faltantes y repetidos |
| `BulkActions` | `js/bulk-actions.js` | 4 | Cambio masivo de categoría |
| `ScrollToTop` | `js/scroll-to-top.js` | 3 | Botón de volver arriba |
| `Utils` | `js/utils.js` | 24 | Utilidades transversales |
| `App` | `js/app.js` | 6 | Arranque y formularios |

> Recuentos de métodos obtenidos con una búsqueda de definiciones de método a dos espacios de indentación. Son orientativos (±1 en algunos casos por métodos de una sola línea).

**Funciones globales sueltas:** `initSupabase`, `getSupabaseClient` (`supabase-client.js`). **[COMPROBADO]**

**Variables globales de estado:** `supabaseClient` (`let`), `Auth.currentUser`, `API._hasCollectionCache`, `UI.currentView`, `UserUI.currentAlbumId`, `AnalyticsUI.charts`. **[COMPROBADO]**

**Objetos que se usan entre sí:** `UserUI → API, Auth, CardGroups, RealtimeSync, Utils, CardsLists`; `AdminUI → API, Auth, Utils, BulkActions`; `App → Auth, UI, AdminUI, Utils`. **[COMPROBADO]**

## 6. Llamadas a la base de datos (inventario)

**Tablas y vistas** (con número de llamadas `from()` en los archivos de la aplicación):

| Nombre | Tipo | Llamadas | Módulos |
|---|---|---:|---|
| `albums` | Tabla | 9 | `API` (6), `AnalyticsAPI` (3) |
| `categories` | Tabla | 5 | `API` |
| `master_cards` | Tabla | 13 | `API` (12), `AnalyticsAPI` (1). `BulkActions` y `AdminUI` lo usan a través de `API`. |
| `user_collections` | Tabla | 15 | `API` (10), `AnalyticsAPI` (3), `AdminUI` (1), `ProfileUI` (1) |
| `user_cards` | Tabla | 18 | `API` (14), `AnalyticsAPI` (3), `ProfileUI` (1) |
| `user_collection_stats` | Vista o tabla **[NO VERIFICADO]** | 2 | `API` |
| `users` | Tabla | 7 | `ProfileUI` (4), `Auth` (1), `AnalyticsAPI` (2) |
| `admin_user_stats` | Vista o tabla **[NO VERIFICADO]** | 1 | `AnalyticsAPI` |
| `admin_users_by_day` | Vista o tabla **[NO VERIFICADO]** | 1 | `AnalyticsAPI` |

Las cifras son `from()` por archivo, excluyendo `supabase-client.js` (modelo antiguo) y los backups.

**RPC:** `admin_get_user_growth_chart`, `admin_get_albums_chart`. **[COMPROBADO]**

**Storage:** bucket `user-avatars`. **[COMPROBADO]** (`js/profile-ui.js:322`)

**Canales Realtime:** `master_cards_<albumId>`, `categories_<albumId>`. **[COMPROBADO]**

**Operaciones de Auth:** `getSession`, `getUser`, `onAuthStateChange`, `resetPasswordForEmail`, `signInWithOAuth`, `signInWithPassword`, `signOut`, `signUp`. **[COMPROBADO]**

## 7. Activos estáticos

| Tipo | Cantidad | Observación |
|---|---:|---|
| Imágenes en el repositorio | 0 | Los iconos son Lucide (fuente/SVG por CDN) y emojis. |
| Fuentes | 0 | Se usa la pila del sistema. |
| Hojas de estilo | 1 | `styles.css` |
| Scripts propios | 16 cargados: 15 en `js/` más `supabase-client.js` | Ver `03-arquitectura.md` §4. |

## 8. Archivos relevantes para la siguiente fase

Si se decide reescribir, estos son los archivos con más lógica de negocio que habrá que estudiar de nuevo:
1. `js/api.js`: operaciones de colección, unión, salida y borrado de álbum.
2. `js/auth.js`: sesión, rol y perfil.
3. `js/user-ui.js`: vista de colección, estados y repetidos.
4. `js/admin-ui.js`: gestión de álbumes, categorías, cromos e importación.
5. `js/analytics-api.js`: consultas de administración y su dependencia de vistas no versionadas.
6. `styles.css`: 8.889 líneas con solapamientos y `!important`.

Y los que se pueden descartar tras confirmar que no hay consumidores: `supabase-client.js` (sección `SupabaseDB`), `js/*.backup`.
