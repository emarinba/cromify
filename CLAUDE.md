# CLAUDE.md — Kromly

Guía para futuras sesiones. Describe lo que existe en el código; lo que aún **no** existe se marca como «Pendiente».

## 1. Identidad y producto

- **Kromly**: web para gestionar colecciones de cromos y trading cards. Cada cromo tiene un estado (**Lo tengo**, **Me falta**, **Repetidos** con cantidad, **Cambiado** = pendiente de recibir en un intercambio). Permite filtrar rápido, marcar en lote, cruzar listas y compartir un enlace público de solo lectura por álbum (`/c/:code`).
- **Idioma y tono**: español de España (es-ES). Interfaz clara, cercana y directa; sin textos genéricos ni artificiales. `<html lang="es">`.
- No mencionar en textos visibles redes sociales ni aplicaciones externas.

## 2. Producción, dominio y contacto (reglas estrictas)

- Producción: **`https://kromly.es`**, desplegada en Vercel desde la rama `main`.
- Correo oficial de contacto, soporte y textos legales: **`info@kromly.es`**.
- **Prohibido** introducir correos personales (`@gmail.com`) o subdominios de prueba (`.vercel.app`) en código, metadatos, favicons o textos legales. Usar `https://kromly.es` o `window.location.origin` (así lo hacen hoy el login con proveedor y los enlaces de compartir).
- El correo de contacto está repetido a mano en `features/legal/`  (aviso legal, privacidad, cookies, contacto) y en un mensaje de `core/auth/auth-session.service.ts`. Si cambia, buscarlo en todos.
- Deuda conocida: `js/auth.js` (versión histórica en la raíz) aún contiene un correo personal como criterio de rol admin. No es parte de la app Angular; no tocar sin decidirlo con el responsable.

## 3. Stack y comandos

- Angular **22.3.2** (`@angular/core|common|router|compiler|platform-browser`), CLI/build `22.3.0`, TypeScript **6.0.3**, RxJS 7.8.2, tslib 2.8.1.
- `@supabase/supabase-js` `^2.49.0`. Node `26.x` (campo `engines`).
- No hay librería de UI ni de iconos: componentes propios y SVG inline. Fuentes Poppins (títulos) e Inter (interfaz) con respaldo del sistema; **no** están alojadas en el proyecto (`src/assets/fonts` está vacío).
- Todo el código de la app vive en `frontend/` (el `index.html`, `js/`, `styles.css` y `supabase-client.js` de la raíz son la primera versión histórica).
- Scripts (`frontend/package.json`): solo `build` → `ng build` (configuración `production` por defecto; salida `dist/cromify-frontend`). **No hay scripts `start` ni `test`, ni tests en el repo** (Pendiente). Para desarrollo local: `ng serve` desde `frontend/`.
- CI (`.github/workflows/frontend-ci.yml`): en PR y push a `develop`/`main` con cambios en `frontend/**`, ejecuta `npm install` y `npm run build` con Node 26.
- Vercel (`frontend/vercel.json`): rewrite de todas las rutas **excepto `/api/*`** a `/index.html` (SPA). El directorio raíz del proyecto en Vercel es `frontend/`.
- **Endpoint `/api/contact`** (`frontend/api/contact.ts`, función serverless de Vercel con `nodemailer` + Gmail SMTP): solo `POST` JSON (`name`, `email`, `subject`, `message`, `botcheck`). Si `botcheck` viene marcado responde `200 {ok:true}` sin enviar; valida nombre, correo y mensaje; envía **a `process.env.GMAIL_USER`** (la propia cuenta Gmail de la app, no a `info@kromly.es`: `info@kromly.es` reenvía a esa cuenta vía ImprovMX y enviar a esa dirección crearía un bucle de reenvío) con `replyTo` = exactamente el correo que escribe el visitante, de modo que «Responder» en Gmail le escribe a él; `info@kromly.es` solo se muestra en la interfaz y los textos legales; responde `{ok:true}` o `500 {ok:false,error}`. Variables de entorno en Vercel (nunca en el repo): `GMAIL_USER` y `GMAIL_APP_PASSWORD` (contraseña de aplicación). Lo consume el formulario de `features/legal/contact.component.ts`. Con `ng serve` no existe (hace falta `vercel dev`).
- Entornos: `src/environments/environment.ts` y `environment.prod.ts` (sustituido en build de producción). La clave anónima de Supabase es pública; la seguridad la dan las políticas RLS. Nunca poner la `service_role` en el frontend.

## 4. Arquitectura (`frontend/src/app/`)

Todo es **standalone** (sin `NgModule`). Plantillas y estilos van en línea dentro del `.ts` del componente. Estado con **Signals** (`signal`, `computed`, `effect`, `input`, `output`); no se usa `BehaviorSubject`.

```
app.component.ts · app.config.ts (provideRouter + ApplicationErrorHandler) · app.routes.ts
core/
  auth/        auth-session.service (sesión, login, registro, Google, eliminar cuenta, rol), auth.guards,
               user-profile.service (perfil, avatar, nick), return-url
  supabase/    supabase.client (null si faltan credenciales → modo local), fetch-all (paginación)
  data-access/ data-result · errors/ application-error-handler
  shells/      app-shell + app-nav (dock inferior móvil / barra superior), administration-shell, zone-placeholder
features/
  landing/ auth/ collections/ favorites/ profile/ legal/ shared-collection/ collection-requests/ admin/
  catalog/     catalog-store, collection-store (estado y escritura de la colección), favorites-store,
               collection / matches / missing / catalog / trades components, sticker-face
shared/ui/     album-card, avatar (+ presets), brand-logo, cover, empty-state, progress, skeleton,
               state-message, app-footer, scroll-to-top
```

**Rutas** (`app.routes.ts`):
- Públicas: `/` (landing, solo visitantes), `/entrar` (solo visitantes), `/aviso-legal`, `/privacidad`, `/cookies`, `/contacto`, `/c/:code` (colección compartida, sin guard ni barra privada), `/catalogo`, `/albums/:albumId/{collection|matches|missing}` (con `albumDataReadyGuard`).
- Con sesión (`requireAuthGuard`, dentro de `AppShellComponent`): `/colecciones`, `/favoritos`, `/perfil` (pestañas «Mi perfil» e «Intercambios»). `/mi-espacio`, `/mi-espacio/perfil`, `/private*` redirigen a `/perfil`.
- Admin (`adminGuard`, lazy `features/admin/admin.routes`): `/admin`, `/admin/albums[/new|/:albumId]`, `/admin/requests`, `/admin/users` (solo `superAdminGuard`).
- `**` redirige a `/`.

**Convenciones**: archivos en kebab-case con sufijo de rol (`*.component.ts`, `*.service.ts`, `*-store.ts`, `*.guards.ts`); clases en PascalCase; señales y métodos en camelCase; selectores `app-*`. Los títulos de página se declaran con `title:` en cada ruta (`… · Kromly`).

## 5. Backend y datos (Supabase)

Migraciones SQL en `supabase/migrations/` (001–009 numeradas, más cuatro con marca de tiempo del esquema nuevo del catálogo; el proyecto en uso sigue las numeradas). Guía en `docs/supabase-setup.md`.

Tablas que usa el código: `profiles` (rol, nick, nombre, ciudad, avatar, bio), `albums`, `album_sections`, `stickers`, `user_albums` (álbumes incorporados + `share_code` del enlace público), `user_stickers`, `user_favorites`, `user_trades`, `collection_requests` (sugerencias).
- Estado de cada cromo en `user_stickers(user_id, album_id, sticker_id, owned, extras, swapped, trade_id)`: `owned` = Lo tengo; `extras` = repetidos (≥ 0); `swapped` = Cambiado, y `trade_id` apunta a `user_trades` (nombre y color del intercambio). No hay columnas `status`/`quantity`.
- RPC usadas: `check_username_available`, `get_shared_collection`, `set_collection_sharing`, `delete_own_account` (borra la cuenta y datos por cascada), `admin_album_deletion_impact`.
- **RLS obligatoria**: toda tabla nueva lleva RLS y toda consulta debe funcionar con ella activa (el usuario solo ve y escribe lo suyo). El rol no es editable por el usuario.
- Sin credenciales, la app funciona en **modo local** (sesión simulada y datos en `localStorage`).
- **Auth**: email + contraseña (mínimo 8 caracteres), Google (`redirectTo: window.location.origin + '/colecciones'`). En Supabase → Authentication → URL Configuration deben figurar `https://kromly.es` y `http://localhost:4200`. **Recuperación de contraseña: Pendiente** (no hay flujo en la app).
- **Reordenación por arrastrar y soltar** (editor de álbumes → pestaña «Secciones y cromos», `admin-album-structure.component.ts`): usa `@angular/cdk/drag-drop` (`@angular/cdk` fijado a la misma versión que Angular). Secciones y cromos (dentro de su sección) se arrastran **solo desde el tirador `⋮⋮`** (`cdkDragHandle`, `touch-action: none`) para no arrastrar sin querer al hacer scroll en móvil; hay placeholder y vista previa propios y se respeta `prefers-reduced-motion`. El arrastre se desactiva con búsqueda o filtros activos. Atajos para listas largas: cada sección tiene campo de posición numérica y botones «al principio»/«al final» (además de subir/bajar). Persistencia en tiempo real: se renumera 1..n y solo se escriben los `sort_order` que cambian (`setSectionOrders`/`setStickerOrders` en `admin-data.service.ts`, `album_sections.sort_order` y `stickers.sort_order`); si falla, se recarga el estado real. Los cromos usan un orden global: reordenar una sección rellena sus huecos sin mover los de otras. **Mover cromos entre secciones** (incluido desde/hacia «Sin sección»): se arrastra un cromo a la posición exacta de otra sección abierta (las listas se conectan con `cdkDropListConnectedTo`, no con `cdkDropListGroup`, para no mezclar con la lista que reordena secciones) o se suelta sobre la **cabecera** de cualquier sección (también plegada o vacía; se añade al final); además cada fila tiene un selector «Mover a otra sección…». `relocate()` es optimista y llama a `moveStickerToSection` (actualiza `section_id` y renumera el `sort_order` de los cromos afectados); si falla, restaura la vista y recarga. Con búsqueda o filtros activos el arrastre sigue desactivado (el selector de fila sigue operativo, porque no depende del orden visible).
- **Importador de texto pegado** (`/admin/albums/new` → «Importar desde texto pegado»; `features/admin/admin-album-create-text.component.ts` + `text-checklist-parser.ts`): **agnóstico a la temática** (fútbol, Pokémon, series, películas, anime…). Principio: *la sección la manda el texto, nunca la IA*. (1) `parseChecklistText` segmenta en el navegador por los encabezados reales (`Nombre 0/21`, `Nombre (21 cartas)` o título sin contador seguido de cromos), ignora índices/menús con contadores sin cromos debajo y limpia ruido (`Falta`, `Tengo`, `Repe`, `Owned`, `Missing`, `★`, `nº`, `#`) conservando el código (`1`, `25BIS`, `001/165`, `TG01`, `LE1`, `P1`). (2) Solo las líneas no interpretables se envían, **bloque a bloque con su encabezado como contexto**, a la acción `extract_block` de la Edge Function: devuelve únicamente código y nombre (se descartan códigos que no estén literalmente en el texto) y está prohibido que reagrupe, renombre o cree secciones por conocimiento externo. (3) Vista previa por secciones con contador exacto (`Comunes (65)`), varias pegadas acumulables, y edición previa (renombrar, fusionar, mover y quitar cromos) antes de crear el borrador. **Desde URLs**: el campo opcional de URLs (una o varias, máx. 5, una por línea) del Asistente IA de `/admin/albums/new` ya no usa el flujo antiguo de investigación: llama a la acción `fetch_pages` de la Edge Function, que descarga cada página con cabeceras de navegador y la convierte en texto estructurado (`htmlToChecklistText`: celdas de una fila en la misma línea, h1-h4/caption en líneas propias, sin script/style/nav/header/footer ni cabeceras de columna ni textos de seguimiento) y lo entrega al importador de texto (`seedText`), que aplica `parseChecklistText` y `extract_block` solo para líneas dudosas, **sin `classify_sections`**, y muestra la vista previa editable. Si una web bloquea bots (HTTP 401/403/429/503) o devuelve contenido vacío, se avisa y se sugiere copiar y pegar el texto. Sin URLs, el asistente sigue usando la investigación en la web.
La acción `classify_sections` (editor de estructura) es otra cosa: clasifica cromos que solo tienen número y nombre, y sí usa conocimiento de la colección.
- **Imágenes**: portadas y fotos de cromos son URLs (`cover_url`, `photoUrl`). Los administradores suben archivos al bucket de Storage `album-assets` (URL pública); la función Edge `supabase/functions/generate-album-ai` (asistente de alta de álbumes, solo admin) también descarga imágenes allí.

## 6. Diseño, UI/UX y accesibilidad

- **Mobile-first**: se marca y se intercambia desde el móvil. Objetivos táctiles ≥ 2,75 rem; dock inferior en móvil, barra superior en escritorio.
- Tokens en `src/styles.css` (`--kr-*`): azules `--kr-blue-*`, naranja `--kr-orange-*`, marca `--brand-primary #1e3a8a`, `--brand-accent #f97316`, `--brand-success #10b981`, `--kr-ink`, `--kr-muted`, `--kr-line`, `--kr-surface`, `--kr-bg`, espacios `--kr-space-*`, radios `--kr-radius-*`, fuentes `--kr-font-display|ui`. Reutilizar tokens y las clases `.kr-btn`, `.kr-btn--primary|secondary`, `.kr-link`, `.kr-visually-hidden`.
- **Modo claro y oscuro (requisito)**: hoy el proyecto solo implementa modo claro (`color-scheme: light`, sin `prefers-color-scheme`) y varios componentes usan colores fijos (la landing y las páginas legales). Al tocar UI, usar tokens en vez de colores fijos y no empeorar el contraste; implementar el modo oscuro es **Pendiente**.
- Accesibilidad: `aria-*` y roles correctos, foco visible, `aria-live` en estados dinámicos, respetar `prefers-reduced-motion`, textos reactivos sin saltos de layout (alturas reservadas, `tabular-nums`).
- **Compartir enlace** (`features/shared-collection/share-link-modal.component.ts`): con `navigator.share` disponible (móvil) el botón principal es **«Compartir enlace»** (menú nativo del sistema); si no, se ofrecen **Compartir por WhatsApp** (`https://wa.me/?text=…`) y **Enviar por correo** (`mailto:?subject=…&body=…`). «Copiar enlace» está siempre, con confirmación visual.
- **Botones de cabecera en móvil**: «Crear cuenta» nunca se parte (`white-space: nowrap; flex-shrink: 0`, alineado a la derecha) en la landing, la barra pública (`app-shell`) y la vista compartida; por debajo de 380 px se reducen padding y cuerpo.
- **Apoyo (Ko-fi)**: la URL `https://ko-fi.com/kromly` vive solo en `core/config/external-links.ts` (`KOFI_URL`). La muestra `shared/ui/support-link.component.ts` (`app-support-link`: icono SVG de taza, enlace con `target="_blank" rel="noopener noreferrer"`, sin scripts ni widgets flotantes) y se usa en el footer global, en la página de contacto y al final de la pestaña «Mi perfil» de `/perfil`. Si se añade en otro sitio, reutilizar el componente. Sus colores son fijos (modo oscuro pendiente, como el resto).
- Marca: monograma y logotipo en `public/` (`favicon.svg`, `icon-kromly.svg`, `logo-kromly-full.svg`), componentes `brand-logo` y `kromly-mark`. Paleta: azul marino, naranja y verde esmeralda.

## 7. SEO y compartición

Existente: `<title>` y `<meta name="description">` genéricos y `theme-color` en `src/index.html`; títulos por ruta; `manifest.webmanifest` (PWA básica, icono SVG); `favicon.svg` y `apple-touch-icon`.
Open Graph: `src/index.html` lleva las etiquetas OG/Twitter genéricas (imagen `public/og-image.png`, 1200×630, con la identidad de Kromly). **Vista previa de `/c/:code`**: `frontend/vercel.json` reescribe `/c/:code` a la función `frontend/api/og.ts` solo para los rastreadores (WhatsApp, Facebook/Messenger, Twitter/X, Telegram, Slack, LinkedIn, Discord, etc., por `user-agent`); la función consulta la RPC pública `get_shared_collection` y devuelve HTML con `og:title|description|image|url` y `twitter:card=summary_large_image` usando **solo el título del álbum** (nunca datos del propietario). Las personas reciben la SPA. Requiere en Vercel las variables `SUPABASE_URL` y `SUPABASE_ANON_KEY` (públicas); sin ellas o con código inválido sale la vista previa genérica. Tras cambiar la imagen o los textos, los rastreadores pueden tardar en refrescar su caché.
**Pendiente**: `robots.txt`, `sitemap.xml` y meta dinámicos por ruta para el resto de páginas. Al implementarlos: URLs absolutas con `https://kromly.es`, imagen OG en `public/`, y `/c/:code` solo con datos públicos del álbum (nunca del propietario).

## 8. Git y calidad

- Trabajar siempre en **`develop`**; fusionar a `main` solo con la funcionalidad probada y `ng build` sin errores. `main` despliega producción.
- Commits en estilo convencional (`feat(scope): …`, `fix(scope): …`, `ui(scope): …`).
- Sin dependencias innecesarias ni servicios de pago: mantener todo ligero para el plan gratuito de Vercel + Supabase.
- Antes de dar una tarea por terminada: build correcto, consola sin errores, y comprobar móvil y escritorio. Si el entorno no permite compilar, decirlo explícitamente en vez de afirmar que funciona.
- Documentación del producto y decisiones en `docs/` (auditoría inicial, definición de producto, diseño, plan de construcción). `.github/copilot-instructions.md` recoge el proceso de trabajo con Issues, Milestones y PRs.
- No modificar el tag histórico del código antiguo.
