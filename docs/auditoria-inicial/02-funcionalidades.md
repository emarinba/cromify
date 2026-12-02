# 02 · Inventario de funcionalidades

> **Leyenda de estado:** **Operativa** = el flujo está implementado y no se ha encontrado un fallo evidente en la lectura. **Parcial** = existe, pero con fallos o limitaciones documentados. **Rota** = el flujo falla o no produce el resultado previsto. **Sin uso / inacabada** = código presente que no se alcanza desde la interfaz.
> **Verificación:** todo el inventario se ha obtenido leyendo el código. **No se ha ejecutado la aplicación en un navegador**, así que los estados "Operativa" son provisionales hasta una prueba manual.

## 0. Roles y vistas

Solo existen **dos roles**, y el rol se decide por email (ver `06-seguridad.md`, A-01):

| Rol | Cómo se obtiene | Vista inicial |
|---|---|---|
| **Administrador** | Email igual a una constante en `js/auth.js:36`, `:205`, `:327` | Panel de administración (`viewAdminDashboard`). **[COMPROBADO]** (`js/ui.js:138-146`) |
| **Usuario** | Cualquier otro email autenticado | Dashboard de usuario (`viewUserDashboard`). **[COMPROBADO]** |

El rol no se gestiona en la aplicación: no hay pantalla para asignarlo ni para cambiarlo. La columna `users.role` existe en la base de datos según el código (`js/auth.js:64`), pero no se usa (ver `06-seguridad.md`).

**Vistas existentes** (secciones de `index.html`, mostradas con `Utils.showView`):

| Vista | Id | Rol | Propósito |
|---|---|---|---|
| Autenticación | `viewAuth` | Público | Login, registro, Google |
| Panel de administración | `viewAdminDashboard` | Admin | Lista de álbumes, crear álbum |
| Analítica | `viewAnalyticsDashboard` | Admin | Estadísticas y gráficos |
| Gestor de álbum | `viewAlbumManager` | Admin | Categorías y cromos maestros |
| Dashboard de usuario | `viewUserDashboard` | Usuario | Mis colecciones, álbumes disponibles |
| Colección | `viewCollection` | Usuario | Cromos de un álbum, con estados y filtros |
| Perfil | `viewProfile` | Todos | Datos personales, avatar, estadísticas |

Total: **7 vistas** (`index.html:174-380` y `:395-520`). Hay **7 modales** de formulario o listado más varios modales de edición de perfil (`index.html:524-827`).

---

## 1. Autenticación y sesión

| Funcionalidad | Estado | Detalle | Referencia |
|---|---|---|---|
| Login con email y contraseña | Operativa | Validación de formato de email en cliente. Mensajes de error traducidos por tipo. | `js/app.js:150-204`; `js/auth.js:170-219` |
| Registro con nombre, email y contraseña | Parcial | Mínimo 6 caracteres (solo cliente). Si se requiere confirmar el email, la UI muestra un aviso, pero `Auth.register()` ya guardó un usuario en `localStorage`; `Auth.init()` confía en ese valor sin validar la sesión, por lo que al recargar la app puede mostrar la vista privada sin una sesión Supabase activa. | `js/app.js:209-269`; `js/auth.js:13-23`, `:133-165` |
| Login con Google (OAuth) | Operativa (sin verificar) | Redirige a Google y vuelve a `window.location.origin`. Requiere configuración del proveedor en Supabase. **[NO VERIFICADO]** | `js/auth.js:224-243` |
| Cierre de sesión | Operativa | Limpia `localStorage` y cierra la sesión local de Supabase. No revoca otras sesiones. | `js/auth.js:248-279`; `js/ui.js:234` |
| Restauración de sesión al recargar | Parcial | Usa primero `localStorage` sin validar la sesión contra Supabase. | `js/auth.js:13-55` |
| Cambio entre login y registro | Parcial | Al cambiar la vista, el código recrea el `span` y registra `arguments.callee` desde una función flecha. Ese valor es `setupAuthForms`, no el manejador del toggle: el nuevo control no vuelve a alternar la vista y al pulsarlo reconfigura listeners de formularios. **[COMPROBADO por lectura; efecto exacto pendiente de navegador]** | `js/app.js:74-112` |
| Recuperación de contraseña | **Rota** | Envía el email, pero el enlace apunta a `/reset-password`, que no existe. | `js/profile-ui.js:518-530` |
| Cambio de contraseña | **Parcial / engañosa** | Su nombre sugiere cambio directo, pero solo envía el email de recuperación. | `js/profile-ui.js:511-530` |

## 2. Perfil de usuario

| Funcionalidad | Estado | Detalle | Referencia |
|---|---|---|---|
| Ver datos personales | Operativa | Nombre completo, apodo, email, avatar. | `js/profile-ui.js:33-82` |
| Editar nombre completo | Parcial | Guarda en `users.full_name`. Listeners acumulados (ver F-05). | `js/profile-ui.js:374-432` |
| Editar apodo (nickname) | Parcial | Reglas: minúsculas, a-z, 0-9 y guiones; comprueba unicidad antes de guardar. Listeners acumulados. | `js/profile-ui.js:434-510` |
| Subir avatar | Parcial | Límite de 2 MB; bucket `user-avatars`; URL pública. Acepta SVG. Listeners acumulados. No borra avatares anteriores. | `js/profile-ui.js:298-372` |
| Ver progreso por colección | Operativa | Lista de colecciones del usuario con su porcentaje. | `js/profile-ui.js:83-154` |
| Estadísticas globales del perfil | Parcial | Calcula colecciones, cromos poseídos y progreso descargando las filas de `user_cards`; si falla una consulta, registra el error y muestra ceros como si fueran resultados válidos. | `js/profile-ui.js:155-227` |
| Enviar email de restablecimiento | Rota (flujo incompleto) | Ver recuperación de contraseña. | `js/profile-ui.js:518-530` |

## 3. Dashboard de usuario

| Funcionalidad | Estado | Detalle | Referencia |
|---|---|---|---|
| Estadísticas generales (álbumes, cromos, progreso) | **Rota / no se renderiza** | El HTML ofrece `userGeneralStats`, pero `renderUserStats` busca `userStatsContainer` y retorna sin renderizar. Además, `API.getUserStats()` devuelve filas en un array mientras la UI espera un objeto con contadores. Por la primera discrepancia, el bloque queda vacío; no es correcto afirmar que la UI actual siempre muestra ceros. | `index.html:321`; `js/user-ui.js:57-83`, `:95-137`; `js/api.js:1046-1061` |
| Lista "Mis colecciones" | Operativa | Tarjetas con el progreso de cada colección. Al pulsar, abre la colección. | `js/user-ui.js:138-184` |
| Lista "Álbumes disponibles" | Operativa | Muestra los álbumes activos y marca los que ya están unidos. | `js/user-ui.js:185-221` |
| Unirse a un álbum | Parcial | Crea la colección y los cromos del usuario. Borra antes los cromos previos del álbum; espera fijas de hasta 1,5 s. Colisión `23505` produce error (F-03). | `js/user-ui.js:267-322`; `js/api.js:669-835` |
| Salir de una colección | Operativa | Confirmación previa. Borra cromos y colección del usuario para ese álbum. | `js/user-ui.js:323-343`; `js/api.js:841-897` |

## 4. Colección (vista de cromos del usuario)

| Funcionalidad | Estado | Detalle | Referencia |
|---|---|---|---|
| Ver cromos de un álbum | Operativa | Vista en cuadrícula (álbum) y vista en lista. | `js/user-ui.js:344-404`, `:458-520` |
| Búsqueda por número o nombre | Operativa | Búsqueda parcial. No normaliza acentos. | `js/user-ui.js:22-56`, `:41` |
| Filtro por categoría | Operativa | Desplegable con las categorías del álbum. | `js/user-ui.js:405-457` |
| Filtro por estado | Operativa | Opciones: tengo, falta, cambiado, repetidos. "Repetidos" es un filtro derivado de `duplicates_count`. | `js/user-ui.js:405-457`, `:477` |
| Limpiar filtros | Operativa | | `js/user-ui.js:405-457` |
| Cambiar estado de un cromo | Operativa | Tres estados: **falta**, **tengo**, **cambiado**. Actualización optimista con rollback si falla. | `js/user-ui.js:838-886` |
| Contador de repetidos (+/−) | Operativa | En vista álbum: botones. En vista lista: campo numérico. Acepta valores negativos (ver `06-seguridad.md` §8). | `js/user-ui.js:1000-1026`; `js/card-groups.js:231-238` |
| Agrupación por equipo o categoría | Operativa | Expandir/colapsar cada grupo, expandir todos, colapsar todos. | `js/card-groups.js`; `js/user-ui.js:769-783` |
| Modal de cromos faltantes | Operativa | Tres vistas: agrupada, sin agrupar y compacta. Botón "copiar" al portapapeles. | `js/cards-lists.js:15-125`, `:284-305`, `:430-481`; `index.html:689-723` |
| Modal de cromos repetidos | Parcial | Igual que faltantes, pero el modo compacto pierde el contador "(×n)" y copiar en compacto produce el formato agrupado. | `js/cards-lists.js:28-40`, `:306-330`, `:482-534` |
| Tiempo real de catálogo | Parcial / no verificada en servicio | El cliente se suscribe a cambios de `master_cards` y `categories` del álbum y vuelve a cargar la vista. No se suscribe a `user_cards`, así que no sincroniza cambios de estado de otros usuarios. Que los eventos lleguen depende de la publicación y configuración de Realtime, no disponibles en este snapshot. No hay *debounce*. | `js/realtime-sync.js:14-67`, `:70-131`; `js/user-ui.js:387-389`, `:684-716` |
| Recargar datos manualmente | Operativa | Botón de recarga. | `js/user-ui.js:716-737` |
| Volver al dashboard | Operativa | | `index.html:344` |

## 5. Panel de administración

| Funcionalidad | Estado | Detalle | Referencia |
|---|---|---|---|
| Listar álbumes | Parcial | El panel usa `API.getAlbums()`, que filtra `is_active = true`; los álbumes inactivos no aparecen en el panel ni en el listado de disponibles. No hay control para activar/desactivar un álbum, por lo que un álbum desactivado no se puede volver a activar desde la UI actual. | `js/admin-ui.js:15-22`; `js/api.js:20-34`; `js/user-ui.js:75-77`, `:185-221` |
| Crear álbum | Operativa | Crea el álbum y la categoría "Básica" por defecto. No atómico (F-10). | `js/admin-ui.js:116-196` |
| Editar álbum | Operativa | Nombre, temporada, competición y color. | `js/admin-ui.js:116-196`; `js/api.js:80-95` |
| Eliminar álbum | Parcial | Confirmación en tres pasos (solo UX). Borrado en cascada desde cliente, no atómico, afecta a datos de otros usuarios (S-04, F-09). | `js/admin-ui.js:198-260`; `js/api.js:101-231` |
| Activar / desactivar álbum (`is_active`) | **Sin uso / inacabada** | El filtro de lectura existe (`is_active = true`), pero **no hay interfaz para cambiar el valor**. **[COMPROBADO]** | `js/api.js:20-34` |
| Gestionar categorías | Parcial | La UI permite crear y eliminar categorías; no presenta control de edición, aunque existe `API.updateCategory()` sin consumidor. La categoría básica no muestra botón de borrado. Borrar una categoría con cromos puede fallar por la relación de datos; la comprobación depende del esquema externo. | `index.html:277`, `:558-582`; `js/admin-ui.js:406-464`, `:533-586`; `js/api.js:240-314` |
| Gestionar cromos maestros | Operativa | Crear, editar, eliminar. | `js/admin-ui.js:587-685`; `js/api.js:323-397` |
| Importar cromos (CSV / texto) | Parcial | Separa por coma sin comillas (F-11). Sin validar `category_id` (ver `06-seguridad.md` §8). Un solo `insert` sin trocear. | `js/admin-ui.js:686-748`; `index.html:620-652`; `js/api.js:402-420` |
| Cambio masivo de categoría por rango | Parcial | Acepta cualquier texto como número (F-12). Llamadas en paralelo sin límite. | `js/bulk-actions.js:13-127`; `index.html:654-688` |
| Conteo de colecciones antes de borrar un álbum | Parcial | Consulta de conteo directa a Supabase desde la UI, sin pasar por la API. Si falla, muestra "0 colecciones". | `js/admin-ui.js:207` |
| Acceso a analítica | Operativa (la lógica) | Botón en el panel. | `js/admin-ui.js:35-46` |

## 6. Analítica (solo administrador)

| Funcionalidad | Estado | Detalle | Referencia |
|---|---|---|---|
| Tarjetas de resumen | Parcial | Muestra "undefined faltan" porque `total_cards_missing` no lo devuelve la API. Porcentaje con NaN si no hay usuarios. | `js/analytics-ui.js:46-136`; `js/analytics-api.js:20-103` |
| Gráfico de crecimiento de usuarios | **Rota** | El HTML define `userGrowthChart`, pero la UI busca `chartUserGrowth`; la consulta puede ejecutarse, pero el elemento del gráfico no se encuentra. | `index.html:215`; `js/analytics-ui.js:137-208` |
| Gráfico de álbumes | **Rota** | El HTML define `albumsChart`, pero la UI busca `chartAlbums`. | `index.html:221`; `js/analytics-ui.js:209-291` |
| Distribución de progreso | **Rota** | El HTML define `progressDistributionChart`, pero la UI busca `chartProgressDistribution`; además los campos devueltos y los esperados no coinciden (F-07). | `index.html:227`; `js/analytics-ui.js:292-350` |
| Tabla de álbumes | **Rota** | El HTML define `albumsTableContainer`, pero la UI busca `albumsTable`; los campos también difieren. | `index.html:234`; `js/analytics-ui.js:351-407` |
| Actividad reciente | **Rota** | El HTML define `recentActivityContainer`, pero la UI busca `recentActivityList`; el renderizador también lee `activity.user_label`, mientras la API devuelve `user_name`. | `index.html:240`; `js/analytics-api.js:157-182`; `js/analytics-ui.js:408-464` |
| Top cromos coleccionados | **Rota** | El HTML define `topCollectedContainer`, pero la UI busca `topCollectedCards`; también hay discrepancia entre `card_number`/`card_player` y los campos que renderiza. | `index.html:247`; `js/analytics-api.js:243-290`; `js/analytics-ui.js:465-529` |
| Top cromos repetidos | **Rota** | El HTML define `topDuplicatedContainer`, pero la UI busca `mostDuplicatedCards`; también difieren los nombres de campos consumidos. | `index.html:252`; `js/analytics-api.js:292-339`; `js/analytics-ui.js:465-529` |
| Botón de refresco | **Sin uso** | Listeners nunca enlazados. | `js/analytics-ui.js:534-554` |

**Resumen de analítica:** el panel está prácticamente sin funcionar en su parte visual, aunque las consultas sí se ejecutan. Es la sección de mayor deuda.

## 7. Transversales

| Funcionalidad | Estado | Detalle | Referencia |
|---|---|---|---|
| Modo oscuro | Operativa | Clase `dark-mode` en `body`. Preferencia en `localStorage` (`darkMode`). | `js/utils.js:283-305`; `index.html:54` |
| Menú de usuario (avatar, perfil, cerrar sesión) | Operativa | Dropdown con overlay. | `index.html:58-62`, `:378-390`; `js/ui.js:22-100` |
| Notificaciones (toast) | Parcial | Temporizador compartido (F-18). | `js/utils.js:26-52` |
| Indicador de carga (loader) | Operativa | Pantalla de carga global. | `js/utils.js:10-25`; `index.html:22` |
| Botón "volver arriba" | Operativa | Aparece tras 300 px de scroll. | `js/scroll-to-top.js` |
| Modales de confirmación | Operativa | Confirmación genérica mediante `Utils.confirm`. | `js/utils.js:276-282` |
| Copiar al portapapeles | Operativa | Listas de faltantes y repetidos. Usa solo `navigator.clipboard`, sin método alternativo si falla. | `js/cards-lists.js:284-330`; `js/utils.js:261-275` |
| Cierre de modales (botón ×, clic fuera) | Operativa | Frágil (F-23). | `js/ui.js:83-100` |

## 8. Funcionalidades que existen en el código pero no en la interfaz

| Elemento | Dónde | Situación |
|---|---|---|
| `AnalyticsAPI.getUsersByDay` y `AnalyticsAPI.getUserStats` | `js/analytics-api.js:104`, `:343` | Métodos de consulta sin llamadas desde la UI. |
| `RealtimeSync.getStatus` | `js/realtime-sync.js:164` | Sin llamadas. |
| `SupabaseDB` completo | `supabase-client.js:59-678` | Módulo sin consumidores (modelo antiguo). |
| `API.updateCategory` | `js/api.js:281` | Implementada en la capa de datos, pero no existe flujo de edición en la UI. |
| Activación/desactivación de álbumes | `js/api.js:20-34` | Sin interfaz ni operación de escritura disponible en el flujo actual; la lectura filtra por `is_active`. |
| Botón `btnToggleViewAdmin` | `js/admin-ui.js:446-455` | El código busca el id, pero no existe en `index.html`; el cambio de vista del administrador no se ofrece. |

## 9. Funcionalidades que no existen

- Gestión de usuarios por el administrador (listar, cambiar rol, desactivar).
- Flujo de intercambio entre usuarios (proponer, aceptar, rechazar). Existe el estado `cambiado`, pero nada más. **[COMPROBADO]** (búsqueda en el código)
- Recuperación de contraseña funcional (ver §1).
- Enrutado por URL: no hay rutas ni enlaces directos a vistas.
- Búsqueda global entre álbumes.
- Exportación de la colección del usuario.
- Notificaciones fuera de la aplicación (email, push).
- Idioma distinto del español.

## 10. Comportamiento por tipo de dispositivo

No se ha podido probar en un navegador. Lo que se puede afirmar por el código:
- Existen reglas `@media` para 480, 640, 768, 968, 1024, 1200 y 1400 px (ver `05-diseno-y-ux.md`).
- El menú de usuario, las tablas de cromos y los modales tienen reglas específicas para móvil.
- Los botones que solo tienen icono usan `title` (no visible en táctil).
- **[SIN ACCESO]** La comprobación visual en ordenador, tablet y móvil requiere abrir la aplicación en un navegador real.

## 11. Flujos trazados desde la interfaz hasta los datos

Estos recorridos describen el encadenamiento que muestra el código. No prueban que las llamadas remotas tengan éxito ni que el despliegue actual tenga la misma configuración.

### 11.1 Arranque, acceso y salida

1. `index.html` presenta `loginForm` y `registerForm`; ambos botones de Google llaman al mismo manejador. `App.init()` inicializa Supabase y la UI, registra el listener de Auth y luego llama a `Auth.init()`. (`index.html:97-151`; `js/app.js:8-68`, `:74-147`)
2. `Auth.init()` confía primero en `localStorage['cromify_user']`; solo si no existe consulta `auth.getSession()`. Al entrar por email, `Auth.login()` llama a `auth.signInWithPassword()` y carga el perfil desde `users`; Google usa `auth.signInWithOAuth()`. (`js/auth.js:13-86`, `:170-243`)
3. El registro usa `auth.signUp()` con el nombre en metadata. Aunque la UI avisa si no hay sesión inmediata, `Auth.register()` guarda igualmente el usuario en `localStorage`; como `Auth.init()` prioriza ese dato sin validarlo en Supabase, tras recargar puede presentar la vista privada sin una sesión activa. Las operaciones de datos aún dependen de la autorización remota. (`js/app.js:209-269`; `js/auth.js:13-23`, `:133-165`)
4. `UI.showApp()` selecciona el panel según `Auth.isAdmin()`. La condición de administrador se calcula en el cliente; el perfil de BD leído por `loadUserProfile()` no sustituye esa decisión. (`js/ui.js:121-146`; `js/auth.js:60-86`, `:284-286`)
5. El menú global abre Perfil o llama a `Auth.logout()`; la sesión se cierra con alcance local y se limpia el usuario almacenado localmente. (`index.html:58-62`, `:378-390`; `js/ui.js:22-100`, `:234-258`; `js/auth.js:248-279`)

### 11.2 Usuario: dashboard, álbum, colección y estados

1. `UserUI.showDashboard()` solicita estadísticas, colecciones y álbumes en paralelo. Las colecciones se leen de `user_collections` y sus `user_cards`; los álbumes se leen mediante `API.getAlbums()`, que filtra los activos. Las estadísticas no aparecen por el desacuerdo entre el id del contenedor HTML y el que busca el renderizador, además del desacuerdo entre array y objeto descrito en §3. (`js/user-ui.js:57-84`, `:95-137`; `js/api.js:20-34`, `:429-468`, `:1046-1061`; `index.html:321`)
2. “Mis colecciones” abre una colección o solicita desunirse. La salida requiere confirmación, borra cromos del usuario relacionados con el álbum y después elimina su fila de colección; las operaciones remotas y la política que las permite no se han probado en este Issue. (`js/user-ui.js:222-343`; `js/api.js:841-899`)
3. “Unirse” llama a `API.joinCollection()`: consulta la colección, intenta limpiar registros previos, crea `user_collections`, consulta `master_cards` y crea `user_cards` manualmente en lotes. La ruta de colisión `23505` reasigna una variable declarada como constante y puede fallar con `TypeError`; las esperas y limpiezas son parte del comportamiento del código, no una confirmación de éxito en Supabase. (`js/user-ui.js:267-321`; `js/api.js:669-839`, `:1102-1170`)
4. Abrir una colección obtiene `user_collections`/álbum, `user_cards` con relaciones a `master_cards` y categorías, categorías y estadísticas desde `user_collection_stats`. La vista filtra en memoria, agrupa la categoría básica por equipo y permite las vistas cuadrícula/lista. (`js/user-ui.js:344-404`, `:405-520`; `js/api.js:902-980`; `js/card-groups.js:48-243`)
5. Los estados de interfaz son `falta`, `tengo` y `cambiado`; “repetidos” es el campo numérico `duplicates_count`, no un cuarto estado ni un intercambio entre usuarios. Al pasar a un estado distinto de `tengo`, la UI pone los repetidos a cero; las actualizaciones son optimistas, llaman a `API.updateUserCard()` y revierten en caso de error. (`js/user-ui.js:838-886`, `:1000-1026`; `js/card-groups.js:176-240`; `js/api.js:984-1004`)
6. Las listas de faltantes/repetidos filtran los datos locales, muestran modos agrupado, sin agrupar y compacto y copian mediante `navigator.clipboard`. El modo compacto de repetidos omite el contador en pantalla y la copia compacta cae en el formato agrupado. (`index.html:690-750`; `js/cards-lists.js:15-125`, `:284-330`, `:430-575`)
7. El refresco manual vuelve a cargar cromos, categorías y estadísticas. Realtime intenta refrescar al cambiar catálogo/categorías, no cambios de `user_cards`; además, la entrega de eventos requiere configuración externa. (`js/user-ui.js:716-737`; `js/realtime-sync.js:14-131`)

### 11.3 Perfil

Desde el menú global se cargan datos del usuario, colecciones y estadísticas. Nombre y apodo se actualizan en `users`; el apodo se valida en cliente y se comprueba por consulta antes del `UPDATE`. El avatar se carga al bucket `user-avatars`, se obtiene su URL pública y se guarda en `users.avatar_url`. El botón de contraseña solo solicita un email con redirección a `/reset-password`, ruta que no está implementada en la aplicación. Estos recorridos están en `js/profile-ui.js:9-227`, `:228-372`, `:374-541`; sus permisos y límites dependen de Supabase. Los listeners, salvo el de volver, se añaden cada vez que se abre la vista.

### 11.4 Administración: contenido del álbum

1. `AdminUI.showDashboard()` consulta `API.getAlbums()` y por tanto solo muestra álbumes activos. Desde las tarjetas se accede a gestionar, editar o eliminar; la UI no tiene administración de usuarios ni control de activación. (`js/admin-ui.js:15-115`; `js/api.js:20-34`)
2. Crear un álbum llama a `API.createAlbum()` y luego a `API.createCategory()` para crear “Básica” en una segunda operación. Editar un álbum actualiza nombre, temporada, competición y color. El borrado exige confirmación, una segunda confirmación y escribir una palabra; `API.deleteAlbum()` hace varias operaciones separadas y continúa pese a ciertos errores, por lo que el mensaje final no garantiza una cascada completa. (`index.html:524-556`; `js/admin-ui.js:116-260`; `js/api.js:58-231`)
3. El gestor consulta álbum, cromos maestros y categorías. Puede crear/eliminar categorías y crear/editar/eliminar cromos maestros. No hay interfaz de edición de categoría aunque exista el método de datos. El borrado de categorías básicas está oculto. (`index.html:261-309`, `:558-618`; `js/admin-ui.js:277-464`, `:533-685`; `js/api.js:240-397`)
4. La importación acepta CSV o texto/archivo, separa líneas por coma y mapea sus partes a número, jugador, equipo y categoría. `API.importMasterCards()` inserta el conjunto de una vez; no hay parser CSV con comillas ni validación previa completa. La acción masiva consulta los cromos maestros, normaliza el rango extrayendo los dígitos iniciales y actualiza cada cromo en paralelo. (`index.html:620-688`; `js/admin-ui.js:686-747`; `js/bulk-actions.js:13-127`; `js/api.js:402-420`)

### 11.5 Analítica y elementos transversales

El panel de analítica llama a `AnalyticsAPI` para resumen, gráficos, tabla, actividad y tops; varios métodos leen directamente tablas, vistas o RPC de Supabase y algunos devuelven datos vacíos/ceros al fallar. Los contenedores de gráficos/tablas de `index.html` no coinciden con los ids buscados por `AnalyticsUI`, por lo que la presencia de datos no hace que esas secciones se rendericen correctamente. (`index.html:197-252`; `js/analytics-ui.js:12-554`; `js/analytics-api.js:20-439`)

La aplicación también implementa modo claro/oscuro con preferencia en `localStorage`, toast, loader, menús y modales, y botón de volver arriba. El CSS contiene estilos para estados de cromo y varias resoluciones, pero los estilos no prueban que el diseño sea usable o responsive en dispositivos reales. (`js/utils.js:10-52`, `:276-309`; `js/ui.js:12-100`; `js/scroll-to-top.js`; `styles.css:96` y reglas `@media`)

## 12. Límites de verificación de este inventario

- “Operativa” significa que el recorrido y su manejo de respuesta/error aparecen implementados en el código; **no** significa que haya pasado una prueba de navegador o que el backend permita la operación.
- Los tres estados de cromos y el campo de repetidos se comprueban en la UI y las llamadas. Las restricciones actuales de la base de datos no están versionadas en el repositorio, así que los valores permitidos allí no se verifican en este Issue.
- La configuración efectiva de Auth, RLS/grants, triggers, funciones, vistas, Storage y Realtime no se puede deducir únicamente de los handlers del cliente.
- No se probaron registro/login, OAuth, cargas de archivos, escrituras, salidas ni borrados contra usuarios o datos reales.
- Los flujos responsive, accesibilidad con teclado/lector de pantalla, portapapeles y efectos visuales requieren pruebas manuales en navegador y dispositivos.
