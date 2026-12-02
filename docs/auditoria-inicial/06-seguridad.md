# 06 · Auditoría de seguridad

> **Leyenda:** **[COMPROBADO EN CÓDIGO]** observable en el snapshot (archivo:línea); no implica que la llamada tenga éxito en el servicio. **[DEDUCIDO]** impacto inferido, no reproducido. **[RESUMEN PREVIO]** conclusión de catálogos anterior sin salida original disponible. **[NO VERIFICADO]** depende de configuración actual de Supabase/Vercel u otra evidencia no disponible. **[SIN ACCESO]** no obtenible en este entorno.
>
> **Alcance:** lectura estática del repositorio y documentación previa. **No se han ejecutado pruebas dinámicas**, no se ha llamado a Supabase o Vercel y no se ha intentado acceder a datos de otros usuarios. No se confirmó una explotación. Las conclusiones sobre RLS, políticas, vistas, funciones, grants y Storage que proceden de catálogos anteriores son resúmenes no revalidados; ver `04-base-de-datos.md` §0–§0.1.

## 1. Resumen de riesgo

| Nivel | Hallazgos | Naturaleza |
|---|---|---|
| **Alto, condicional** | Z-02 | El código de administración borra filas de colección/cromos de todos los usuarios; el impacto solo ocurre si los permisos actuales lo autorizan. |
| **Alto potencial, no reproducido** | X-01 | Hay interpolaciones en `innerHTML`; la explotación depende de que datos controlables por usuario lleguen sin escapar al contexto correspondiente. |
| **Medio, demostrado en cliente** | A-01, A-02, Z-01, Z-03, D-04 | El rol y las zonas de UI se controlan en el cliente; el perfil de `localStorage` se restaura sin validar la sesión. No demuestra acceso a datos sin permiso del servidor. |
| **Medio/Bajo** | A-03–A-07, Z-04–Z-05, D-01–D-06, C-01–C-03, F-01 | Flujos incompletos, datos personales en cliente/logs, dependencias externas y validaciones cuya consecuencia depende del servicio o del origen de los datos. |
| **Pendiente de evidencia externa** | DB-01–DB-08 | Resúmenes previos de consultas de catálogo; no se consideran hallazgos actuales confirmados. Ver `04-base-de-datos.md` §0.1 y §9. |

**Conclusión:** el código demuestra que la autorización visible al usuario es cliente y que existen operaciones con alcance multiusuario. No demuestra que un usuario pueda realizar esas operaciones contra la base de datos: el resultado depende de RLS, grants, políticas, vistas, RPC y permisos actuales de Supabase, que no se consultaron. No se confirmó acceso indebido ni se probó una explotación.

## 1 bis. Riesgos de base de datos según resúmenes anteriores

No repetir aquí el análisis detallado de `04-base-de-datos.md` §9. Los siguientes registros son antecedentes documentales, no evidencia actual; su estado, impacto y severidad dependen de volver a obtener los resultados indicados en `04-base-de-datos.md` §0.1.

| ID | Gravedad potencial | Riesgo resumido | Evidencia/estado |
|---|---|---|---|
| **DB-01** | Crítica si se confirma | RLS desactivado y grants amplios sobre `users` podrían exponer/modificar perfiles. | Resumen previo de consultas 1 y 8; salidas ausentes. |
| **DB-02** | Alta si se confirma | Grants a `anon` en vistas; su efecto sobre RLS no se determina sin `security_invoker`. | Resumen previo de 5 y 8; consulta 11 pendiente. |
| **DB-03** | Alta si sigue vigente | Política de inserción en `user_cards` presuntamente sin restricción de propietario. | Resumen previo de consulta 2; salida ausente. |
| **DB-04** | Alta si además hay `EXECUTE` | Funciones `SECURITY DEFINER` con usuario por parámetro podrían operar sobre terceros. | Definición resumida en consulta 4; permisos de consulta 10 pendientes. |
| **DB-05–DB-08** | Media/Baja según vigencia | Política de actualización de perfil, rol admin por email, bucket público y privilegios `TRUNCATE`. | Resúmenes previos; ver detalle y límites en `04-base-de-datos.md` §7 y §9. |

## 2. Autenticación

### 2.1 Qué muestra el código [COMPROBADO EN CÓDIGO]
- Email y contraseña mediante `signInWithPassword` y `signUp` (`js/auth.js:133-219`).
- Login con Google mediante `signInWithOAuth` con `redirectTo: window.location.origin` (`js/auth.js:224-243`).
- Restablecimiento de contraseña por email mediante `resetPasswordForEmail` (`js/profile-ui.js:518-530`).
- Persistencia de sesión: el SDK de Supabase gestiona su propio token, y **además** la app guarda una copia del usuario en `localStorage` con clave `cromify_user` (`js/auth.js:8`, `:93`).

### 2.2 Hallazgos

**A-01 · Rol de administrador decidido en el cliente.** *Medio en la interfaz; impacto sobre datos pendiente.* [COMPROBADO EN CÓDIGO]
- El rol se asigna comparando el email con una constante literal en tres puntos: `js/auth.js:36`, `:205` y `:327`.
- El rol se guarda en `localStorage` y se reutiliza en cada carga (`js/auth.js:17-23`). Un usuario puede cambiarlo en el navegador y desbloquear controles de la interfaz; esto demuestra una barrera cliente modificable, no autorización en servidor.
- Las operaciones de datos dependerán de RLS/grants/políticas. No se verificó si el cambio de UI permite leer o escribir datos. **[NO VERIFICADO]** Ver `04-base-de-datos.md` §0.1 y §9.
- La columna `users.role` **sí se lee** de la base de datos (`js/auth.js:64`) pero **nunca se usa**: `loadUserProfile` construye el objeto con `...this.currentUser` y no toma `data.role` (`js/auth.js:71-77`). Existe por tanto una fuente de verdad en la base de datos que el cliente ignora.

**A-02 · La sesión restaurada desde `localStorage` no se valida.** *Medio.* [COMPROBADO EN CÓDIGO]
- En `Auth.init`, si existe `cromify_user` en `localStorage`, se devuelve `true` **sin consultar** `auth.getSession()` (`js/auth.js:17-23`).
- Consecuencia demostrable en el flujo cliente: el estado local puede mostrar la aplicación aunque no represente una sesión vigente. Que las operaciones remotas se autoricen sigue dependiendo del token y de Supabase; no se probó acceso a datos con sesión revocada/fabricada.
- Los datos guardados en `localStorage` incluyen `id`, `email`, `name`, `role` y datos de perfil (`js/auth.js:32-37`, `:71-77`). Cualquier script ejecutado en el origen puede leerlos; el riesgo de robo vía XSS depende de una inyección efectiva (ver X-01).
- El caso de registro con confirmación pendiente y usuario guardado localmente ya está descrito en [Issue #3](https://github.com/emarinba/cromify/issues/3) y `02-funcionalidades.md` §1; se referencia aquí sin duplicar su análisis funcional.

**A-03 · Cierre de sesión solo local.** *Bajo.* [COMPROBADO EN CÓDIGO]
- `signOut({ scope: 'local' })` (`js/auth.js:260`) cierra la sesión en este navegador, pero no revoca otras sesiones abiertas (otros dispositivos).
- El error `'Auth session missing!'` se trata como éxito (`js/auth.js:261`), lo que puede ocultar fallos reales. Es aceptable como comportamiento, pero conviene saberlo.

**A-04 · Restablecimiento de contraseña incompleto.** *Medio (flujo de cuenta inaccesible por código).* [COMPROBADO EN CÓDIGO]
- El enlace del email redirige a `${origin}/reset-password` (`js/profile-ui.js:525`).
- No existe ninguna ruta ni manejador de `PASSWORD_RECOVERY` ni llamada a `updateUser({ password })` en el repositorio (búsqueda completa). **Un usuario que pulse el enlace no puede establecer una contraseña nueva.**
- La auditoría de infraestructura documentó un 404 de solo lectura en producción el 2026-12-01 (`07-infraestructura.md` §10); no se repitió la petición en este Issue. La configuración actual de Vercel no se verificó.
- Para el inventario funcional, ver también [Issue #3](https://github.com/emarinba/cromify/issues/3) y `02-funcionalidades.md` §1; aquí se registra solo el impacto de seguridad/cuenta.

**A-05 · Política de contraseña solo en cliente.** *Bajo.* [COMPROBADO EN CÓDIGO]
- Mínimo de 6 caracteres comprobado en `js/app.js:226` y en `supabase-client.js:76`. La política real la impone Supabase Auth y **no es visible** desde el repositorio. [NO VERIFICADO]

**A-06 · Confirmación de email.** *Configuración no verificada.*
- La app contempla ambos casos (confirmación de email y auto-login), según `js/app.js:240-254`. Si la confirmación de email está desactivada en Supabase, cualquiera puede crear cuentas sin verificar el correo. Depende de la configuración de Auth, que no es visible.

**A-07 · Sin protección propia contra fuerza bruta.** *Bajo / configuración externa pendiente.* [DEDUCIDO]
- No hay límite de intentos, CAPTCHA ni retardo en el cliente. Se depende del rate limiting de Supabase Auth, cuya configuración no se conoce.

**Zonas privadas:** la decisión de mostrar paneles se implementa en la UI cliente, no con rutas protegidas. No hay router en el snapshot; ocultar/mostrar secciones no constituye una frontera de autorización. El acceso efectivo a cada dato debe validarse en Supabase y permanece pendiente (ver `03-arquitectura.md` §10 y `04-base-de-datos.md` §0.1).

**Errores de autenticación:** el código registra errores en consola y algunos flujos continúan con estado local o un aviso genérico. Por ejemplo, un error en la inicialización puede acabar mostrando la vista de acceso, y un error al cargar perfil conserva el objeto local. Esto puede ocultar la causa o dejar información parcial; no demuestra por sí solo un bypass de autorización. (`js/auth.js:13-86`; ver también A-03.)

## 3. Autorización y control de acceso

**Z-01 · Operaciones administrativas invocables desde el cliente.** *Medio en la interfaz; impacto sobre datos depende del backend.* [COMPROBADO EN CÓDIGO]
- `js/api.js` contiene las operaciones de administración (crear, editar y borrar álbumes, categorías y cromos maestros; importación masiva) sin ninguna comprobación de rol. Los comentarios dicen "solo admin" (`js/api.js:56`, `:78`, `:257`, `:279`, `:298`, `:317`), pero es solo documentación.
- `AdminUI` (`js/admin-ui.js`) tampoco comprueba el rol antes de llamar a la API.
- **Efecto:** la llamada puede iniciarse desde la consola independientemente de los controles visuales; eso no demuestra que Supabase acepte el cambio. La autorización del servidor/RLS es **[NO VERIFICADA]** (ver `04-base-de-datos.md` §0.1).

**Z-02 · La cascada de borrado de álbum incluye operaciones sobre datos de otros usuarios.** *Alto, condicional.* [COMPROBADO EN CÓDIGO]
- `deleteAlbum` borra `user_cards` y `user_collections` de **todos** los usuarios (`js/api.js:101-231`).
- El alcance multiusuario está en el cliente. El borrado efectivo requiere permisos que lo permitan; no se probó ni se verificó RLS. Si cualquier usuario pudiera ejecutarlo, podría perderse el progreso de otros. **[RIESGO CONDICIONAL]** Ver `04-base-de-datos.md` §6.
- Además, la cascada no es transaccional y continúa tras errores parciales (ver `04-base-de-datos.md` §6).

**Z-03 · Operaciones de usuario sujetas a políticas del servidor.** *Medio, condicional.* [COMPROBADO EN CÓDIGO]
- `updateUserCard(userCardId, updates)` (`js/api.js:984-999`) acepta cualquier objeto de actualización. Si RLS no restringe por `user_id`, un usuario podría modificar cromos de otro.
- `leaveCollection` restringe el borrado de `user_collections` a `user_id` (`js/api.js:879`), lo cual es correcto a nivel de cliente, pero **sigue dependiendo de RLS**.
- El documento `04-base-de-datos.md` registra políticas previas sin sus salidas originales; no se concluye que estas operaciones puedan actuar sobre cuentas ajenas.

**Z-04 · Vistas y RPC de administración.** [NO VERIFICADO]
- `AnalyticsAPI` comprueba `Auth.isAdmin()` antes de consultar (`js/analytics-api.js:11-15`), pero esa comprobación es del cliente. El código consulta datos de usuarios y vistas/RPC; no demuestra que la base de datos lo permita a usuarios no administradores.
- Los permisos de vistas, definiciones `security_invoker` y `EXECUTE` no se vuelven a afirmar aquí: faltan salidas de consultas 5, 8, 10 y 11. Ver `04-base-de-datos.md` §0.1 y §9.

**Z-05 · Consulta directa desde la UI.** *Informativo.* [COMPROBADO EN CÓDIGO]
- El borrado de álbum en la UI hace una consulta directa de conteo a `user_collections` (`js/admin-ui.js:207`).
- No se ha demostrado una omisión de autorización por este hecho; la consulta sigue sujeta al acceso configurado en Supabase.

## 4. Protección de datos y exposición de información

**D-01 · Configuración cliente visible en el código.** *Informativo; depende de RLS.* [COMPROBADO EN CÓDIGO]
- `supabase-client.js:16-19` contiene la URL del proyecto y una clave de tipo `publishable`. Es el modelo previsto para aplicaciones de cliente, pero **solo es seguro si RLS está bien configurado**.
- La clave `publishable` está pensada para uso cliente y no equivale a una clave privada; la seguridad de los datos depende de permisos del servidor. Una búsqueda previa documentada no encontró `service_role`, claves privadas, tokens ni contraseñas; no se repitió un escaneo exhaustivo del historial en este Issue.
- En el historial se documentaron tres referencias de proyecto y claves publicables diferentes. Si proyectos antiguos siguen activos, su configuración de permisos también requeriría verificación. **[NO VERIFICADO]** Ver `04-base-de-datos.md` §1.

**D-02 · Email usado para identificar al administrador en el cliente.** *Bajo (exposición de identificador; autorización no demostrada).* [COMPROBADO EN CÓDIGO]
- Aparece en tres lugares de `js/auth.js` (`:36`, `:205`, `:327`) y el repositorio es público. No se repite el valor del email aquí.
- El código presenta la interfaz admin al email coincidente; esto no confiere permisos de servidor por sí mismo. La autorización efectiva depende de Supabase. Ver A-01.

**D-03 · Datos personales en la consola.** *Bajo/medio (exposición local a quien inspecciona el navegador).* [COMPROBADO EN CÓDIGO]
- `js/ui.js:126` imprime el objeto de usuario completo. `js/ui.js:134` imprime email y rol. `js/auth.js` imprime emails en numerosos puntos. `js/api.js` imprime identificadores de usuario. `supabase-client.js:449` y `:472` imprimen registros completos (`// DEBUG`).
- Cualquier persona con acceso a la consola del navegador de un usuario ve esta información. No es grave por sí solo, pero es ruido en producción.

**D-04 · Datos del usuario en `localStorage`.** *Medio si ocurre XSS o hay acceso al perfil del navegador.* [COMPROBADO EN CÓDIGO]
- Se guarda `{id, email, name, role, full_name, nickname, avatar_url}` en texto plano (`js/auth.js:93`). Cualquier XSS lo expone (ver X-01).

**D-05 · URL pública de avatar y archivos antiguos.** *Medio si el bucket es público; configuración pendiente.* [CÓDIGO COMPROBADO / CONFIGURACIÓN NO VERIFICADA]
- El cliente genera una URL con `getPublicUrl` para `user-avatars` (`js/profile-ui.js:322-329`), pero el acceso efectivo depende de la configuración del bucket, que solo aparece en un resumen previo de la consulta 7 (ver `04-base-de-datos.md` §7).
- Los avatares antiguos **no se borran** al subir uno nuevo (`js/profile-ui.js:319`): quedan archivos huérfanos con datos personales (imágenes).

**D-06 · Consultas de analítica incluyen referencias a emails.** *Exposición de datos no demostrada.* [CÓDIGO COMPROBADO / AUTORIZACIÓN NO VERIFICADA]
- El código consulta relaciones con `users(email)` (`js/analytics-api.js:163`), pero no se ha probado qué puede leer cada rol; depende de RLS, vistas y RPC. Ver Z-04 y `04-base-de-datos.md` §0.1.

## 5. Vulnerabilidades de inyección (XSS)

No hay `eval`, `new Function`, `document.write` ni `target="_blank"` en el código (búsqueda realizada). El riesgo principal es la plantilla con `innerHTML` y datos sin escapar.

Hay **sin CSP** (`index.html` no define ninguna política de contenido), por lo que un XSS tendría efecto completo.

**X-01 · Interpolación en `innerHTML` y atributos.** *Riesgo potencial; no reproducido ni confirmado como explotable.* [SINKS COMPROBADOS EN CÓDIGO]
- La auditoría estática anterior identificó, entre otros, `value="${this.filters.search}"` en `js/user-ui.js:416`, campos interpolados en `js/analytics-ui.js:432,446`, `data-group-key` en `js/card-groups.js:161-162` y atributos/plantillas en `js/cards-lists.js`, `js/profile-ui.js` y `js/admin-ui.js`. `Utils.escapeHtml` no escapa comillas dobles (`js/utils.js:180-184`). Esto demuestra sinks/escape insuficiente en ciertos contextos, no una explotación.
- La afirmación previa de que `activity.user_label` procede del email no está respaldada: el inventario funcional señala una discrepancia entre ese campo y el nombre que devuelve la API (ver [Issue #3](https://github.com/emarinba/cromify/issues/3) y `02-funcionalidades.md` §6). No se concluye que un usuario pueda inyectar HTML en la vista admin.
- Para establecer explotabilidad habría que verificar qué valores controlables llegan a cada sink, el contexto HTML concreto y el escape efectivo; no se hicieron pruebas dinámicas ni se inspeccionó producción.

**X-02 · Atributos de datos con comillas.** La revisión previa identificó `data-album-name` en `js/user-ui.js:159` con escape insuficiente para comillas en atributo. Riesgo potencial si un valor controlado por alguien distinto del administrador alcanza ese atributo; no se reprodujo ni se confirmó esa fuente. **[DEDUCIDO]**

## 6. Integridad de dependencias y CDN

**C-01 · Scripts de terceros sin SRI.** *Medio (riesgo de cadena de suministro).* [COMPROBADO EN CÓDIGO]
- `index.html:9` carga `@supabase/supabase-js@2` desde jsDelivr **sin versión fija** (cualquier 2.x) ni `integrity`.
- `index.html:12` carga `lucide@latest` desde unpkg. **Sin versión ni SRI.** Un cambio en el paquete se aplica sin aviso.
- `index.html:15` carga Chart.js con versión fija `4.4.0`, pero **sin SRI**.
- Riesgo: si un CDN o un paquete se comprometen, el código se ejecuta en el origen con acceso a `localStorage` y al cliente de Supabase.

**C-02 · CSP y cabeceras de seguridad.** *Medio como defensa en profundidad; estado actual del proveedor no verificado en este Issue.*
- En el snapshot no hay `<meta http-equiv="Content-Security-Policy">` ni `vercel.json`. **[COMPROBADO EN REPOSITORIO]**
- La auditoría de infraestructura documentó en una petición GET previa (2026-12-01) que la respuesta de `https://cromify.vercel.app/` no incluía CSP, `X-Frame-Options`, `X-Content-Type-Options` ni `Referrer-Policy`, y sí incluía HSTS (`07-infraestructura.md` §10). No se repitió la petición ni se verificó la configuración actual del panel.

**C-03 · Sin gestor de dependencias.** *Bajo.* [COMPROBADO EN SNAPSHOT] No hay `package.json`, lockfile ni herramienta de auditoría de vulnerabilidades. No es posible saber qué versiones se sirven realmente sin consultar los CDN; algunas versiones son variables (`C-01`).

## 7. Subida de archivos (avatares)

**F-01 · Validación de subida de avatares.** *Riesgo de configuración; explotación no demostrada.*
- El formulario tiene límite declarado de 2 MB y `accept="image/*"` (`index.html:415`; `js/profile-ui.js:298-310`). `accept` es una ayuda del selector, no una garantía del servidor. La auditoría previa no dejó verificación suficiente de una lista MIME/extensión ni de un límite servidor; la configuración actual del bucket no se ha comprobado.
- `image/*` incluye SVG. Que un SVG pueda ejecutarse depende del tipo de contenido y de cómo se sirva/abra; no se probó. Los detalles anteriores sobre bucket público y MIME son solo resumen previo de la consulta 7; ver `04-base-de-datos.md` §0.1 y §7.
- La auditoría previa registró una ruta `avatars/{userId}-{Date.now()}.{ext}`, `upsert: true` y extensión derivada del nombre original. Si sigue así, no valida por sí sola el contenido real del archivo; verificar implementación actual antes de considerar explotable.

## 8. Otros hallazgos de baja severidad

- **Validación de entrada solo en cliente.** La interfaz permite teclear repetidos y la importación no comprueba en cliente que `category_id` pertenezca al álbum (`js/card-groups.js:231-238`; `js/admin-ui.js:722`). Si la base de datos rechaza los valores depende de restricciones cuya evidencia actual falta; ver `04-base-de-datos.md` §0.1 y §2.7. [RIESGO CONDICIONAL]
- **Importación sin límite de tamaño ni de filas** (`js/admin-ui.js:686-748`, `js/api.js:402`). Un archivo grande puede saturar la petición. [DEDUCIDO]
- **Enlaces de Google.** `redirectTo` usa `window.location.origin`. Si el dominio de producción no está en la lista de URL permitidas de Supabase, el login fallará; si hubiera un dominio de previsualización, habría que añadirlo. [NO VERIFICADO]
- **Sin cabeceras de seguridad documentadas** (HSTS, X-Frame-Options, Referrer-Policy). Dependen de Vercel. [SIN ACCESO]
- **Clickjacking.** Sin `frame-ancestors` (no hay CSP). La aplicación puede embeberse en un iframe. [DEDUCIDO]

## 9. Protección de operaciones administrativas (resumen)

| Operación | Comprobación en cliente | Comprobación en servidor |
|---|---|---|
| Ver panel de administración | Sí, por email (`auth.js`) | [NO VERIFICADO] |
| Crear / editar / borrar álbum | No | [NO VERIFICADO] |
| Borrar álbum (cascada a datos de otros) | Confirmación en 3 pasos (solo UX) | [NO VERIFICADO] |
| Gestionar cromos maestros e importación | No | [NO VERIFICADO] |
| Ver estadísticas y emails de usuarios | Sí, por email (`analytics-api.js:11`) | [NO VERIFICADO] |
| Cambio masivo de categoría | No | [NO VERIFICADO] |

## 10. Lo que no se ha podido comprobar

1. **Políticas RLS, grants y permisos efectivos** de tablas, vistas y funciones. En `04-base-de-datos.md` solo hay resúmenes previos sin salidas originales; ver matriz §0.1 y §9.
2. **Funciones `admin_*`**, vistas y `SECURITY DEFINER`: definiciones vigentes, `security_invoker` y permisos `EXECUTE`; las consultas 4, 5, 10 y 11 carecen de resultados originales.
3. **Configuración de Auth**: confirmación de email, proveedores habilitados, política de contraseña, límites de tasa, duración de sesión, URLs de redirección permitidas, plantillas de email. [SIN ACCESO]
4. **Cabeceras HTTP y configuración actual de Vercel** (CSP, HSTS, frame options, rewrites, dominios y variables). Hay una comprobación GET previa en `07-infraestructura.md` §10, no repetida en este Issue.
5. ~~Visibilidad del repositorio~~ **Resuelto:** el repositorio es público (dato del propietario).
6. **Configuración de Storage**: políticas vigentes del bucket `user-avatars`, límite/tipos MIME y tipo de contenido servido. Los resúmenes anteriores no sustituyen la salida de consulta 7.
7. **Variables de entorno de Vercel.** El código no usa ninguna (es estático), pero el panel de Vercel podría tener variables definidas. [SIN ACCESO]
8. **Pruebas dinámicas** (intentos de acceso no autorizado, inyección real). No se han realizado; y no se realizarán sin autorización expresa y un entorno de prueba.

## 11. Pendiente para la siguiente fase

Las soluciones se decidirán contigo cuando revisemos esta auditoría. Lo que sí queda claro como prueba previa, sin modificar nada, es la verificación de RLS descrita en §10, puntos 1 y 2.
