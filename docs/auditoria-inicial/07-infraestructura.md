# 07 · Infraestructura, despliegue y servicios externos

> **Leyenda:** **[COMPROBADO EN REPOSITORIO]** visible en el snapshot. **[COMPROBACIÓN PREVIA]** observación externa fechada que no se repitió en esta revisión. **[DEDUCIDO]** inferido. **[SIN ACCESO / NO VERIFICADO]** requiere información actual del panel de Vercel, Supabase u otro servicio.
>
> **Nota de método:** en esta revisión no se accedió a Vercel ni a Supabase ni se hicieron peticiones de red. §10 conserva únicamente las comprobaciones GET/HEAD anteriores del 2026-12-01; no deben interpretarse como estado actual. La arquitectura y responsabilidades de módulos se describen en `03-arquitectura.md`.

## 1. Resumen

- La aplicación del snapshot es un **sitio estático** (HTML, CSS y JavaScript) sin proceso de compilación. **[COMPROBADO EN REPOSITORIO]**
- En los archivos inspeccionados no hay configuración versionada de despliegue: `vercel.json`, `netlify.toml`, `.vercelignore`, `package.json`, lockfiles, `.github/workflows` ni `Dockerfile`. **[COMPROBADO EN REPOSITORIO]**
- Una comprobación previa documentó una respuesta de `https://cromify.vercel.app` servida por Vercel el 2026-12-01 (§10). Esto es evidencia histórica de ese endpoint, no confirmación del despliegue o dominio actual. La configuración, el historial de despliegues y los dominios actuales siguen **[SIN ACCESO / NO VERIFICADOS]**.
- El código contiene configuración cliente de Supabase en `supabase-client.js`; no se comprobó conexión ni estado del servicio. **[COMPROBADO EN REPOSITORIO / SERVICIO NO VERIFICADO]**
- No hay servidor propio, funciones serverless ni rutas de API en el repositorio. **[COMPROBADO EN REPOSITORIO]**

## 2. Repositorio y control de versiones

Los valores de historial siguientes se recogieron en la auditoría del snapshot fijado; describen ese corte y no permiten inferir el estado de Vercel o la rama desplegada en la actualidad.

| Elemento | Valor | Fuente |
|---|---|---|
| Remoto `origin` | `github.com/emarinba/cromify` (HTTPS) | `git remote -v` **[COMPROBADO]** |
| Rama principal | `main` | estado de git **[COMPROBADO]** |
| Commits | 52 | `git rev-list --all --count` **[COMPROBADO]** |
| Primer commit | 2026-01-04 | **[COMPROBADO]** |
| Último commit | 2026-01-27 (`6081ab4`, "Add files via upload") | **[COMPROBADO]** |
| Visibilidad del repositorio | **Pública** (dato del propietario) | **[COMPROBADO]** (propietario) |
| Protección de rama `main` | Desconocida | **[SIN ACCESO]** |
| Integración Vercel ↔ GitHub | No aparece en el repositorio; no se ha confirmado si existe ni qué rama despliega | **[SIN ACCESO / NO VERIFICADO]** |

**Observaciones del historial [COMPROBADO]:**
- La mayoría de los commits son "Add files via upload" o "Delete …", lo que indica que el código se ha subido **desde la interfaz web de GitHub**, no desde un flujo de desarrollo con `git` local. **[DEDUCIDO]**
- Hay commits que borran directorios completos (`Delete js directory`, `Delete css directory`) y luego se restauran archivos sueltos. Esto explica la presencia de copias `.backup`. **[DEDUCIDO]**
- No hay ramas adicionales visibles en el repositorio local. Las ramas remotas no se han consultado.
- **No hay `.gitignore`.** El archivo `.DS_Store` del equipo de desarrollo está sin ignorar (aparece como no rastreado). **[COMPROBADO]**
- En el historial aparecen **tres referencias distintas a proyectos Supabase** (ver `04-base-de-datos.md` §1 y `06-seguridad.md` D-01). **[COMPROBADO]**

## 3. Despliegue

| Aspecto | Situación | Estado |
|---|---|---|
| Tipo de despliegue que permite el repositorio | Archivos estáticos; no hay build | **[COMPROBADO EN REPOSITORIO]** |
| Directorio de salida | Raíz del repositorio sería suficiente para servir los archivos actuales | **[DEDUCIDO; ajuste del proveedor no verificado]** |
| Comando de compilación / versión de Node | No definidos en el snapshot | **[COMPROBADO EN REPOSITORIO]** |
| Configuración de Vercel en el repositorio | No encontrada | **[COMPROBADO EN REPOSITORIO]** |
| Reescrituras, cabeceras y redirecciones | No definidas en el repositorio | **[COMPROBADO EN REPOSITORIO; comportamiento del proveedor no verificado]** |
| Regiones y entornos preview/production | Desconocidos | **[SIN ACCESO / NO VERIFICADO]** |

### 3.1 Consecuencias del diseño estático

- **Ruta de recuperación de contraseña.** El email apunta a `/reset-password`. El repositorio no contiene manejador ni regla de rewrite. La auditoría anterior registró que `https://cromify.vercel.app/reset-password` devolvió **404** el 2026-12-01 en una petición GET. **[COMPROBACIÓN PREVIA; no repetida ni confirmación del estado actual]**
- **Caché de activos.** Los `<script>` y el `<link>` a `styles.css` no tienen parámetro de versión (`?v=`) ni *hash* en el nombre. Si Vercel sirve con caché, los usuarios pueden recibir **JavaScript antiguo** tras un despliegue. **[COMPROBADO]** (`index.html:18`, `:840-856`). El efecto real depende de las cabeceras de caché de Vercel. **[SIN ACCESO]**
- **Sin compresión propia.** El CSS (184 KB) y el JS cargado (≈236 KB) se sirven tal cual, sin minificar; la compresión la aplicaría Vercel si está activa. **[DEDUCIDO]**

## 4. Dominios

- **Dominio de producción actual:** no se define en el repositorio. La comprobación previa utilizó `cromify.vercel.app` el 2026-12-01; el dominio configurado actualmente requiere acceso a Vercel. **[COMPROBACIÓN PREVIA / ESTADO ACTUAL NO VERIFICADO]**
- **Dominios de previsualización de Vercel:** desconocidos. **[SIN ACCESO]**
- **Dominio para el redireccionamiento de Google OAuth:** la aplicación usa `window.location.origin` (`js/auth.js:231`). Cada dominio que use la aplicación debe estar en la lista de URL permitidas de Supabase Auth. **[COMPROBADO]** La lista real **[SIN ACCESO]**.
- **Certificado SSL:** gestionado por Vercel. **[DEDUCIDO]**

## 5. Variables de entorno

- **En el código:** no se lee ninguna variable de entorno. No hay `process.env`, `import.meta.env` ni equivalentes. **[COMPROBADO]** (búsqueda sin coincidencias).
- **Configuración cliente de Supabase:** está escrita en `supabase-client.js` (`SUPABASE_CONFIG`, líneas 16-19); el código no consume variables de entorno para ello. **[COMPROBADO EN REPOSITORIO]**
- **En Vercel:** se desconoce si hay variables definidas. **[SIN ACCESO]**. Puesto que el código del snapshot no las lee, no se puede atribuirles efecto sobre esta versión. **[DEDUCIDO]**

**Nombres de variables de entorno definidas en el código:** ninguno.

**Secretos:** una búsqueda estática previa no encontró claves privadas ni `service_role` en el snapshot/historial revisado; la clave cliente identificada es publicable (ver `06-seguridad.md` D-01). Esto no informa de variables guardadas en los paneles. **[COMPROBACIÓN ESTÁTICA PREVIA / PANEL NO VERIFICADO]**

## 6. Servicios externos

| Servicio | Uso | Cómo se carga | Versión | Estado |
|---|---|---|---|---|
| **Supabase** (PostgreSQL, Auth, Storage, Realtime, PostgREST) | El cliente está preparado para estas APIs | SDK `@supabase/supabase-js@2` desde jsDelivr (`index.html:9`) y conexión directa desde el navegador | `@2` (flotante) | Configuración cliente visible; proyecto conectado y servicio activo **no verificados** |
| **jsDelivr** (CDN) | Servir el SDK de Supabase y Chart.js | `cdn.jsdelivr.net` | Mixta | Dependencia crítica |
| **unpkg** (CDN) | Servir Lucide | `unpkg.com/lucide@latest` (`index.html:12`) | `latest` (flotante) | Dependencia crítica para iconos |
| **Chart.js** | Gráficos de analítica | `chart.umd.min.js` `4.4.0` (`index.html:15`) | Fija | Solo para el panel de administración |
| **Google OAuth** | Flujo de login en cliente | A través de Supabase Auth | — | El proveedor, los dominios permitidos y su funcionamiento requieren verificación en Supabase **[SIN ACCESO]** |
| **Supabase Storage** | El cliente sube y obtiene URL de avatares | Bucket `user-avatars` (`js/profile-ui.js:322`) | — | Configuración del bucket no verificada; el resumen previo de consulta 7 está pendiente de salida original (ver `04-base-de-datos.md` §0.1 y §7) |
| **Supabase Realtime** | Suscripciones a cambios desde el SDK | WebSocket (`js/realtime-sync.js`) | — | Tablas publicadas/configuración no verificadas; falta resultado de consulta 12 |
| **GitHub** | Repositorio de código | — | — | Activo |
| **Vercel** | Endpoint público observado en comprobación anterior | — | — | Respuesta del 2026-12-01 documentada en §10; configuración/estado actual **[SIN ACCESO]** |

**Servicios no detectados en el código del snapshot:** no aparecen integraciones de analítica de terceros, monitorización de errores, correo transaccional propio, mapas o pagos. Esto no descarta servicios añadidos desde paneles externos. **[COMPROBADO EN REPOSITORIO]**

**Dependencias de CDN sin integridad:** ninguna etiqueta `<script>` del snapshot usa `integrity=` (SRI). **[COMPROBADO EN REPOSITORIO]** (ver `06-seguridad.md` C-01).

## 7. Límites y riesgos de la infraestructura actual

| Riesgo | Descripción | Estado |
|---|---|---|
| Dependencia de CDN | Si jsDelivr o unpkg fallan, puede fallar la carga del SDK o los iconos. | **[DEDUCIDO DEL CÓDIGO]** |
| Versiones flotantes | `supabase-js@2` y `lucide@latest` pueden cambiar sin aviso. | **[COMPROBADO EN REPOSITORIO]** |
| Previsualización y promoción | No hay workflow/configuración de preview en el repositorio; no se sabe qué hace la integración externa ni qué rama despliega. | **[REPOSITORIO COMPROBADO / VERCEL NO VERIFICADO]** |
| Reversión | No hay procedimiento documentado en el repositorio; las capacidades del proyecto Vercel no se comprobaron. | **[REPOSITORIO COMPROBADO / VERCEL NO VERIFICADO]** |
| Monitorización | No se encontró servicio de monitorización en el código; puede existir configuración externa no visible. | **[COMPROBADO EN REPOSITORIO / SERVICIOS EXTERNOS NO VERIFICADOS]** |
| Copias de seguridad | No hay procedimiento documentado; copias disponibles y retención dependen del plan/configuración de Supabase. | **[SIN ACCESO / NO VERIFICADO]** |
| Límites de Supabase | Conexiones, cuotas y límites dependen del proyecto y plan vigentes. | **[SIN ACCESO / NO VERIFICADO]** |
| Límite de tasa propio | El cliente llama a Supabase directamente con configuración publicable; no hay proxy/backend propio en el repositorio. | **[COMPROBADO EN REPOSITORIO]**; controles de Auth/RLS externos pendientes |
| Modo sin conexión | No se encontró Service Worker ni caché de aplicación. | **[COMPROBADO EN REPOSITORIO]** |

## 8. Entornos

- **Producción:** existe una comprobación externa histórica de `cromify.vercel.app` (2026-12-01, §10), pero la rama de producción y el despliegue actual no se conocen. **[COMPROBACIÓN PREVIA / ESTADO ACTUAL NO VERIFICADO]**
- **Desarrollo:** no hay entorno documentado en los archivos revisados. Los archivos `*.backup` sugieren copias manuales, pero no demuestran dónde se desarrolla. **[REPOSITORIO COMPROBADO / DEDUCCIÓN LIMITADA]**
- **Pruebas:** no hay entorno ni pipeline de pruebas documentados en el repositorio. La existencia de entornos externos no se verificó.
- **Base de datos de pruebas:** no se sabe si existe un segundo proyecto Supabase. El historial contiene referencias a varios proyectos, lo cual no prueba qué está activo (ver `04-base-de-datos.md` §1). **[NO VERIFICADO]**

## 9. Lo que necesito para completar este documento

1. **Dominio y despliegue actuales:** la URL `cromify.vercel.app` se usó en comprobaciones previas; falta confirmar desde Vercel si sigue siendo el dominio y despliegue activos.
2. **Acceso de solo lectura al panel de Vercel**, o exportación no sensible de la configuración, para verificar dominios, variables (solo nombres), rama, historial de despliegues, build/output, rewrites, cabeceras, caché y regiones.
3. **Protección de la rama y conexión con GitHub:** no son visibles en los archivos del repositorio ni se han comprobado en sus paneles. **[SIN ACCESO]**
4. **Acceso de solo lectura a Supabase** (ver `04-base-de-datos.md` §0.1 y §11), para confirmar proyecto activo, Auth, URLs de redirección, Storage, Realtime, políticas y límites del plan.

## 10. Comprobación histórica del endpoint (solo lectura; 2026-12-01)

Las observaciones de esta sección proceden de peticiones `GET` y `HEAD` a `https://cromify.vercel.app` realizadas el 2026-12-01. No se repitieron para la Issue #4 y no describen necesariamente el estado actual. No se envió ningún dato, no se inició sesión y no se llamó a Supabase desde el navegador de la aplicación.

| Comprobación | Resultado observado entonces | Estado de evidencia |
|---|---|---|
| Página principal | `HTTP/2 200`, `server: Vercel`, `content-type: text/html; charset=utf-8` | Comprobado el 2026-12-01; no repetido |
| `Strict-Transport-Security` | Presente (`max-age=63072000; includeSubDomains; preload`) | Comprobado el 2026-12-01; no repetido |
| `Content-Security-Policy` | **Ausente** | Comprobado el 2026-12-01; no repetido |
| `X-Frame-Options` | **Ausente** | Comprobado el 2026-12-01; no repetido |
| `X-Content-Type-Options` | **Ausente** | Comprobado el 2026-12-01; no repetido |
| `Referrer-Policy` | **Ausente** | Comprobado el 2026-12-01; no repetido |
| `Cache-Control` de la página | `public, max-age=0, must-revalidate` | Comprobado el 2026-12-01; no repetido |
| `/reset-password` | **404** | Comprobado el 2026-12-01; no repetido |
| `styles.css`, `js/api.js`, `js/user-ui.js`, `supabase-client.js`, `js/app.js` | `200`; tamaños idénticos a los del repositorio local (184.304, 36.572, 35.077, 17.773 y 10.333 bytes) | Comprobado el 2026-12-01; no repetido |
| Scripts referenciados por `index.html` | Los mismos que en el repositorio, en el mismo orden | Comprobado el 2026-12-01; no repetido |

**Lectura de los resultados:**
- En esa fecha, los recursos observados coincidían por tamaño con el código local asociado al commit `6081ab4` en cinco archivos; no se comparó el contenido completo. Esto no identifica el despliegue actual.
- En esa respuesta no se observaron CSP ni `X-Frame-Options`; si esas cabeceras siguen ausentes, el navegador no recibe esas defensas contra la incrustación en `iframe`. El estado actual requiere nueva comprobación autorizada.
- En esa fecha, `/reset-password` respondió 404. Si el resultado persiste, el enlace de recuperación no servirá la ruta; no se verificó el comportamiento actual.

**Pendiente de este apartado [SIN ACCESO / NO VERIFICADO]:** panel de Vercel (dominios, variables, despliegues, regiones) y cabeceras/reglas de caché actuales.
