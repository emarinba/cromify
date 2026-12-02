# 03 · Arquitectura, tecnologías y funcionamiento interno

> **Leyenda:** **[COMPROBADO]** leído en el código (archivo:línea). **[DEDUCIDO]** inferido de la estructura. **[NO VERIFICADO]** requiere datos externos.

## 1. Resumen

Cromify es una **aplicación web de página única (SPA) escrita en JavaScript vanilla**, sin framework, sin compilador, sin gestor de paquetes y sin enrutador. Todo el código se carga como **scripts clásicos** que comparten un espacio global. El backend es **Supabase** (PostgreSQL, Auth, Storage y Realtime), al que el navegador se conecta directamente mediante el SDK y configuración cliente. **[COMPROBADO]**

No hay servidor propio ni API propia en el repositorio. El sitio es estático. La auditoría de infraestructura documentó que `https://cromify.vercel.app` respondió desde Vercel el 2026-12-01; la configuración del proyecto, la integración con GitHub y los entornos de Vercel siguen sin acceso/verificación. Ver `07-infraestructura.md`. **[COMPROBADO en la verificación previa / NO VERIFICADO en la configuración del proveedor]**

## 2. Tecnologías

| Capa | Tecnología | Versión | Origen | Referencia |
|---|---|---|---|---|
| Lenguaje | JavaScript ES2017+ (async/await, clases no usadas, objetos literales) | — | Código propio | `js/*.js` |
| Marcado | HTML5 | — | `index.html` | `index.html:1` |
| Estilos | CSS3 con variables (`--*`), `@media` y `!important` | — | `styles.css` | `styles.css:11-95` |
| Backend como servicio | Supabase (Postgres, Auth, Storage, Realtime) | `supabase-js` v2 | CDN jsDelivr, **sin versión fija** | `index.html:9` |
| Iconos | Lucide | `latest` | CDN unpkg, **sin versión fija** | `index.html:12` |
| Gráficos | Chart.js | 4.4.0 | CDN jsDelivr, versión fija | `index.html:15` |
| Fuentes | Pila del sistema (`-apple-system`, Segoe UI, Inter, Roboto) | — | Sin carga de fuentes externas | `styles.css:63` |
| Gestión de paquetes | **Ninguna** (no hay `package.json`) | — | — | raíz |
| Compilación / bundling | **Ninguna** | — | — | — |
| Pruebas | **Ninguna** | — | — | — |
| Hosting | Vercel | Sitio estático; la auditoría previa comprobó una respuesta del dominio de producción | — | El panel, integración y entornos no se han inspeccionado; ver `07-infraestructura.md` |
| Configuración por entorno | No se leen variables de entorno | Configuración cliente en `supabase-client.js` | — | **[COMPROBADO en el código]**; no hay separación dev/producción documentada |

El propio código documenta la intención de no usar Node ni npm: `supabase-client.js:4` dice "JavaScript PURO - Sin Node.js, sin npm". **[COMPROBADO]**

La aplicación no lee variables de entorno: la configuración que consume `initSupabase()` está definida en el código cliente. Los valores concretos no se reproducen en esta auditoría; la clave cliente es visible para los navegadores y no debe confundirse con una clave privada. Ver `supabase-client.js:16-40` y `06-seguridad.md`. **[COMPROBADO]**

## 3. Estructura del repositorio

```
cromify/
├── index.html                 858 líneas. Toda la estructura de vistas y modales.
├── styles.css                 8.889 líneas. Hoja única de estilos.
├── supabase-client.js         699 líneas. Configuración, initSupabase y objeto SupabaseDB (modelo antiguo).
├── .DS_Store                  Archivo de macOS (sin ignorar).
├── .git/                      Historial (52 commits, 2026-01-04 a 2026-01-27).
└── js/
    ├── app.js                 Arranque y formularios de autenticación y admin.
    ├── utils.js               Utilidades, loader, toasts, modales, modo oscuro.
    ├── auth.js                Objeto Auth: sesión, login, registro, Google, rol.
    ├── api.js                 Objeto API: capa de datos del modelo actual.
    ├── analytics-api.js       Objeto AnalyticsAPI: consultas de estadísticas (admin).
    ├── realtime-sync.js       Objeto RealtimeSync: canales Postgres Changes.
    ├── ui.js                  Objeto UI: cabecera, menú, pantallas.
    ├── card-groups.js         Objeto CardGroups: agrupación y expansión de grupos.
    ├── bulk-actions.js        Objeto BulkActions: cambio masivo de categoría (admin).
    ├── cards-lists.js         Objeto CardsLists: modales de faltantes y repetidos.
    ├── profile-ui.js          Objeto ProfileUI: perfil de usuario.
    ├── admin-ui.js            Objeto AdminUI: panel de administración.
    ├── scroll-to-top.js       Objeto ScrollToTop: botón de volver arriba.
    ├── analytics-ui.js        Objeto AnalyticsUI: panel de analítica (admin).
    ├── user-ui.js             Objeto UserUI: dashboard y vista de colección.
    ├── api.js.backup          Copia antigua (no se carga).
    ├── api.js (2).backup      Copia antigua (no se carga).
    └── admin-ui.js.backup     Copia antigua (no se carga).
```

Dos comentarios del código hacen referencia a archivos eliminados: `index.html:848` dice "card-grouping.js ELIMINADO". **[COMPROBADO]**

## 4. Orden de carga

Definido en `index.html`. Es **crítico**, porque cada script depende de globales definidos por los anteriores:

| # | Script | Líneas | Define (global) |
|---|---|---|---|
| 1 | `@supabase/supabase-js@2` (CDN) | `index.html:9` | `window.supabase` (SDK) |
| 2 | `lucide@latest` (CDN) | `index.html:12` | `lucide` |
| 3 | `chart.js@4.4.0` (CDN) | `index.html:15` | `Chart` |
| 4 | `supabase-client.js` | `index.html:840` | `supabaseClient` (let), `initSupabase`, `getSupabaseClient`, `SupabaseDB` |
| 5 | `js/utils.js` | `index.html:841` | `Utils` |
| 6 | `js/auth.js` | `index.html:842` | `Auth` |
| 7 | `js/api.js` | `index.html:843` | `API` |
| 8 | `js/analytics-api.js` | `index.html:844` | `AnalyticsAPI` |
| 9 | `js/realtime-sync.js` | `index.html:845` | `RealtimeSync` |
| 10 | `js/ui.js` | `index.html:846` | `UI` |
| 11 | `js/card-groups.js` | `index.html:847` | `CardGroups` |
| 12 | `js/bulk-actions.js` | `index.html:848` | `BulkActions` |
| 13 | `js/cards-lists.js` | `index.html:849` | `CardsLists` |
| 14 | `js/profile-ui.js` | `index.html:850` | `ProfileUI` |
| 15 | `js/admin-ui.js` | `index.html:852` | `AdminUI` |
| 16 | `js/scroll-to-top.js` | `index.html:853` | `ScrollToTop` |
| 17 | `js/analytics-ui.js` | `index.html:854` | `AnalyticsUI` |
| 18 | `js/user-ui.js` | `index.html:855` | `UserUI` |
| 19 | `js/app.js` | `index.html:856` | `App` (arranque en `DOMContentLoaded`, `js/app.js:317-319`) |

**Hallazgos sobre el orden:**
- Todos los scripts son **síncronos** y están al final del `<body>`. No hay `defer` ni `type="module"`. **[COMPROBADO]**
- `supabase-client.js` se carga **antes** que `auth.js` y `api.js`, que dependen de `supabaseClient`. **[COMPROBADO]**
- `supabase-client.js` crea el objeto `SupabaseDB` aunque no se usa en ninguna parte (ver `04-base-de-datos.md`, §3). **[COMPROBADO]**
- `js/app.js` es el último script. Su `DOMContentLoaded` inicializa todo. **[COMPROBADO]**
- Las dependencias entre módulos no están declaradas: un cambio de orden rompe la aplicación sin aviso. **[DEDUCIDO]**

## 5. Patrón de módulos

Cada archivo define **un objeto literal global** con métodos (estilo "namespace"). No se usan `import`/`export` ni clases.

```js
const API = { async getAlbums() {...}, ... };   // js/api.js:11
const Auth = { currentUser: null, async init() {...}, ... };   // js/auth.js:6
```

Hay una excepción: `supabase-client.js` expone sus funciones y objetos como propiedades de `window` (`window.initSupabase`, `window.SupabaseDB`, `window.supabase`), aunque las declaraciones son `let`/`const` de nivel superior. **[COMPROBADO]** (`supabase-client.js:684-686`)

Implicaciones:
- No hay encapsulación: cualquier script puede leer o modificar `Auth.currentUser`, `API._hasCollectionCache`, etc.
- No hay forma de probar un módulo aislado sin cargar todos los globales.
- `window.supabase = supabase` (`supabase-client.js:686`) es una asignación que se hace sobre el propio SDK. Compila, pero no tiene efecto útil. **[COMPROBADO]**

## 6. Capas y comunicación

```
┌─────────────────────────────────────────────────────────────────┐
│ index.html  (vistas, modales, ids del DOM)                       │
└──────────────┬──────────────────────────────────────────────────┘
               │ eventos del DOM, innerHTML
┌──────────────▼──────────────────────────────────────────────────┐
│ Capa de presentación                                            │
│ UI · UserUI · AdminUI · ProfileUI · AnalyticsUI · CardGroups    │
│ CardsLists · BulkActions · ScrollToTop · Utils (toast/loader)   │
└──────┬───────────────────────┬──────────────────────┬───────────┘
       │                       │                      │
┌──────▼──────┐      ┌─────────▼────────┐   ┌─────────▼──────────┐
│ Auth        │      │ API              │   │ AnalyticsAPI       │
│ (sesión,    │      │ (modelo actual)  │   │ (consultas admin)  │
│  rol)       │      │ RealtimeSync     │   │                    │
└──────┬──────┘      └─────────┬────────┘   └─────────┬──────────┘
       │                       │                      │
       └───────────────┬───────┴──────────────────────┘
                       │  supabaseClient (global)
┌──────────────────────▼──────────────────────────────────────────┐
│ Supabase (HTTPS, PostgREST, Auth, Storage, Realtime WebSocket)   │
└─────────────────────────────────────────────────────────────────┘
```

**Puntos de verdad del estado:**
- `Auth.currentUser` (memoria) y `localStorage['cromify_user']` (persistido). Pueden divergir. **[COMPROBADO]** (`js/auth.js:8`, `:93`)
- `API._hasCollectionCache` (memoria, 1 s de validez). **[COMPROBADO]** (`js/api.js:496-524`)
- `UserUI` y `AdminUI` mantienen listas (`currentCards`, `currentAlbum`) y el propio DOM actúa como estado para los filtros y el modo de vista. **[COMPROBADO]**
- `CardGroups` guarda el modo de vista y los grupos expandidos. **[COMPROBADO]** (`js/card-groups.js`)
- `AnalyticsUI.charts` guarda instancias de Chart.js. **[COMPROBADO]** (`js/analytics-ui.js:7`)
- `localStorage['darkMode']` guarda el tema. **[COMPROBADO]** (`js/utils.js:284`)

## 7. Flujos principales

### 7.1 Arranque
1. `DOMContentLoaded` → `App.init()` (`js/app.js:317`).
2. `initSupabase()` crea el cliente (`supabase-client.js:28-45`).
3. `UI.init()` enlaza el menú y los modales (`js/ui.js:12-100`).
4. `Auth.onAuthStateChange(...)` se registra **antes** de restaurar la sesión (`js/app.js:23`).
5. `Auth.init()` lee `localStorage`; si no hay usuario, consulta `getSession()` (`js/auth.js:13-55`).
6. Si hay usuario, `UI.showApp()` decide la vista según `Auth.isAdmin()`: `AdminUI.showDashboard()` o `UserUI.showDashboard()` (`js/ui.js:121-146`). **[COMPROBADO]**
7. `setupAuthForms()` y `setupAdminForms()` enlazan los formularios (`js/app.js:64-67`).

**Nota:** el evento `SIGNED_IN` y `Auth.init()` pueden disparar `UI.showApp()` dos veces. El código lo intenta evitar con comprobaciones (`js/app.js:55`), pero no es determinista. **[DEDUCIDO]**

### 7.2 Login
1. El formulario llama a `App.handleLogin` (`js/app.js:150`).
2. `Auth.login` → `supabaseClient.auth.signInWithPassword` (`js/auth.js:170-219`).
3. Se guarda el usuario en `localStorage`. Se carga el perfil desde `users` (`js/auth.js:60-86`).
4. El evento `SIGNED_IN` dispara `UI.showApp()` (`js/app.js:26-31`).

### 7.3 Vista de colección
1. `UserUI.openCollection(collectionId)` (`js/user-ui.js:344`).
2. Lee la colección con `API.getCollection` y sus cromos con `API.getUserCards` (`js/api.js:902-979`).
3. Activa `RealtimeSync.subscribeToAlbum` (`js/user-ui.js:387`).
4. Cada cambio de estado llama a `API.updateUserCard` con actualización optimista (`js/user-ui.js:838-886`).

### 7.4 Tiempo real
- `RealtimeSync.subscribeToAlbum` abre canales `master_cards_<albumId>` y `categories_<albumId>` (`js/realtime-sync.js:14-60`).
- Cada evento espera 500 ms y dispara un callback que vuelve a cargar la colección (`js/realtime-sync.js:76-131`). **[COMPROBADO]**
- Solo se suscribe la vista de usuario. El administrador no recibe actualizaciones. **[COMPROBADO]**

### 7.5 Modelo de unirse a un álbum (la operación más compleja)
`API.joinCollection` (`js/api.js:669-835`) realiza, en secuencia:
1. Busca si ya existe la colección. Si existe, la devuelve (y corrige cromos huérfanos).
2. Diagnóstico con consultas de solo lectura (logs).
3. **Borra** colecciones y cromos del usuario para ese álbum.
4. Espera 1,5 s.
5. Crea la colección.
6. Crea los cromos del usuario en lotes de 100, con *fallback* a `upsert` uno a uno.

Ver `04-base-de-datos.md` §6 y `08-problemas-y-limitaciones.md` (C-11, C-12, F-03).

### 7.6 Integraciones externas y configuración
- **Supabase:** `index.html` carga `@supabase/supabase-js@2` desde jsDelivr; `initSupabase()` en `supabase-client.js` crea el cliente usando la configuración del archivo. `Auth` usa Supabase Auth para sesión, email/contraseña y OAuth; `API` y `AnalyticsAPI` hacen consultas de navegador a PostgREST; `ProfileUI` usa Storage para avatares; `RealtimeSync` abre canales WebSocket. No hay servidor intermedio en este repositorio. **[COMPROBADO]**
- **Google OAuth:** la redirección se construye con `window.location.origin` (`js/auth.js:224-243`). El proveedor y los dominios permitidos dependen de la configuración externa de Supabase y no se verificaron en este Issue. **[CÓDIGO COMPROBADO / CONFIGURACIÓN NO VERIFICADA]**
- **Otros CDN:** Lucide se carga como `latest` desde unpkg; Chart.js `4.4.0` y Supabase SDK `@2` se cargan desde jsDelivr. No hay dependencias instaladas ni fijadas mediante un manifiesto o lockfile. **[COMPROBADO]**
- **Vercel:** el repositorio contiene archivos estáticos y no incluye configuración, funciones serverless, reglas de rewrite ni pipeline de build. La auditoría previa encontró el sitio público en Vercel y `/reset-password` con respuesta 404; no se inspeccionó el panel ni se verificaron dominios, variables, reglas de caché o despliegues actuales. Ver `07-infraestructura.md`. **[REPOSITORIO COMPROBADO / PROVEEDOR PARCIALMENTE NO VERIFICADO]**

## 8. Gestión de datos y normalización

- **Dos capas de datos coexisten.** `SupabaseDB` (modelo antiguo) normaliza `snake_case → camelCase`. `API` (modelo actual) **no** normaliza: devuelve filas en `snake_case` (`duplicates_count`, `collection_id`) y mezcla `playerName` (camelCase) con `master_card.player_name` (snake_case). **[COMPROBADO]** (`js/api.js:960-974`)
- La UI convive con ambas convenciones de nombres. Esto es una fuente de errores (ver F-07 en `08-problemas-y-limitaciones.md`).
- Las llamadas a Supabase no tienen capa de reintentos ni caché persistente. **[COMPROBADO]**

## 9. Renderizado

- **Plantillas de cadena con `innerHTML`.** Se construyen grandes trozos de HTML con template literals y se insertan en el DOM. **[COMPROBADO]** (43 usos de `innerHTML` en los archivos de la aplicación). **[COMPROBADO]**
- **Escapado manual.** `Utils.escapeHtml` aparece en 41 referencias (incluida su definición), pero no cubre todas las plantillas (ver `06-seguridad.md` §5). **[COMPROBADO]**
- **Re-renderizado completo.** Muchas acciones reconstruyen la lista entera en lugar de actualizar el nodo afectado. **[COMPROBADO]** (`js/user-ui.js:769-783`, `js/admin-ui.js:486-499`)
- **Limpieza de listeners por clonado.** Se usa `replaceWith(cloneNode(true))` para evitar listeners duplicados en lugar de gestionarlos. **[COMPROBADO]** (`js/profile-ui.js:231`, `js/user-ui.js:769-783`, `js/admin-ui.js:486-499`). Y en algunos casos no se aplica (`js/profile-ui.js:245-290`, ver F-05 en `08-problemas-y-limitaciones.md`).
- **Sin componentes ni sistema de plantillas.** No hay separación entre datos, plantilla y lógica.

## 10. Enrutado y navegación

- **No hay enrutador.** La navegación es "mostrar una `section` y ocultar las demás" con `Utils.showView` (`js/utils.js:73`). **[COMPROBADO]**
- **No hay URL por vista.** No se usan `location.hash`, `location.search`, ni `history.pushState`. Refrescar la página devuelve al usuario a la vista inicial de su rol. **[COMPROBADO]** (búsqueda sin coincidencias)
- **El enlace de recuperación de contraseña** apunta a `/reset-password`, que no existe en el código (ver `06-seguridad.md` A-04).

## 11. Estilos

- **Un único archivo**, `styles.css`, de 8.889 líneas. **[COMPROBADO]**
- **Variables CSS** en `:root` (54 variables entre las líneas 11 y 95; 79 declaraciones en total): paleta, sombras y espaciados (`styles.css:11-95`). Modo oscuro con la clase `body.dark-mode` (`styles.css:96`) y sobreescrituras por componente.
- **104 bloques `@media`** con puntos de corte repetidos (480, 640, 768, 1024, 1200, 1400 px y otros). Muchos bloques se solapan y se repiten reglas del mismo selector. **[COMPROBADO]**
- **499 usos de `!important`.** Indica guerra de especificidad. **[COMPROBADO]**
- Sin preprocesador (Sass, PostCSS) ni metodología (BEM, etc.) documentada. **[COMPROBADO]**

## 12. Errores y registro

- Se usa `console.log` / `console.error` / `console.warn` para casi todo (unas 246 llamadas en los archivos de la aplicación). **[COMPROBADO]**
- No hay captura global de errores (`window.onerror`, `unhandledrejection`). **[COMPROBADO]** (búsqueda sin coincidencias)
- No hay servicio de monitorización externo. **[COMPROBADO]**
- Los errores de red se muestran con toasts genéricos; no hay reintentos. **[COMPROBADO]**

## 13. Valoración de mantenibilidad (descriptiva)

| Aspecto | Situación actual |
|---|---|
| Separación de responsabilidades | Parcial. Cada archivo mezcla datos, lógica y renderizado. |
| Acoplamiento | Alto. Los módulos dependen de globales y del orden de carga. |
| Duplicación | Alta: agrupación, renderers de cromo, copia de cromos, consultas de analítica. |
| Código muerto | Significativo: `SupabaseDB`, `*.backup`, funciones sin llamadas (ver `09-inventario-tecnico.md`). |
| Tipado | Ninguno. |
| Pruebas | Ninguna. |
| Documentación | Comentarios en los archivos, no hay README ni documentación de arquitectura. |
| Escalabilidad técnica | Limitada: sin build, sin módulos, sin rutas, sin capa de estado. |
| Escalabilidad de datos | Consultas sin paginar y descargas de tablas completas en la analítica (ver `08-problemas-y-limitaciones.md`, C-07 y C-08). |

Esta valoración es descriptiva. No se proponen cambios en esta fase.

## 14. Dependencias, límites y verificaciones externas

### Comprobado en el snapshot

- La ejecución depende del orden de scripts clásicos en `index.html`, de globales compartidos y de que los CDN respondan. Supabase SDK y Lucide usan versiones flotantes; las etiquetas no fijan SRI. No hay `package.json`, lockfile, herramientas de build, módulos, suite de pruebas ni pipeline de GitHub Actions en el árbol revisado.
- La configuración de Supabase está embebida en el código cliente y el navegador accede directamente al servicio. No se detectaron lecturas de variables de entorno en el código. Los permisos efectivos no se deducen de este diseño cliente; consultar `06-seguridad.md` y `04-base-de-datos.md`.
- El despliegue desde el repositorio es estático: no hay backend propio ni endpoints serverless. No hay reglas de enrutamiento en el repositorio para rutas de aplicación.
- El acoplamiento a globales, el tamaño y solapamiento de `styles.css`, la mezcla de convenciones de nombres y el código antiguo/no cargado están descritos en las secciones anteriores y en `09-inventario-tecnico.md`.

### No verificado desde el repositorio

- Configuración actual del proyecto Vercel, conexión a GitHub, rama de producción, dominios, entornos, reglas de build/rewrite/caché, variables definidas en el panel y estado de despliegues.
- Proyecto Supabase efectivamente conectado en producción, configuración del proveedor Google, URL permitidas de Auth, RLS/grants, límites del plan y disponibilidad/configuración de Storage y Realtime.
- Separación operativa entre desarrollo, pruebas y producción. No se documentan aquí configuraciones o credenciales de esos entornos.

La existencia de una integración o de una URL en el código no demuestra que el proveedor externo esté correctamente configurado o que las llamadas vayan a funcionar. Esta sección describe el sistema observado y no selecciona arquitectura para la reconstrucción.
