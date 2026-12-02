# 10 · Estado inicial del proyecto (fotografía de referencia)

> Este documento fija la fotografía del código en el commit de referencia y consolida el estado documental de la Fase 0 a 2026-12-02. No describe cambios futuros ni equivale a una verificación actual de servicios externos.

## 1. Identificación de la fotografía

| Campo | Valor |
|---|---|
| Fecha de la auditoría | 2026-12-01 |
| Repositorio | `github.com/emarinba/cromify` (remoto `origin`) |
| Rama | `main` |
| Commit de referencia | `6081ab4` ("Add files via upload") |
| Número de commits | 52 |
| Primer commit | 2026-01-04 |
| Último commit | 2026-01-27 |
| Estado del árbol en la fotografía de referencia | Limpio salvo `.DS_Store` (sin ignorar) |
| Cambios de implementación durante la auditoría | **Ninguno** en código, configuración, base de datos ni despliegue. La auditoría y consolidación han actualizado documentación e Issues autorizados. |

## 2. Tamaño y composición

| Métrica | Valor | Cómo se obtuvo |
|---|---:|---|
| Archivos versionados | 21 | `git ls-files` |
| Archivos cargados por la aplicación | 18 (1 HTML, 1 CSS, 16 JS) | `index.html` |
| Archivos de respaldo no cargados | 3 (`*.backup`) | `git ls-files` |
| Líneas de HTML | 858 | `wc -l` |
| Líneas de CSS | 8.889 | `wc -l` |
| Líneas de JS cargado (incl. `supabase-client.js`) | 7.774 (7.075 + 699) | `wc -l` |
| Bytes de JS cargado (sin minificar) | 235.861 | `cat … \| wc -c` |
| Bytes de CSS | 184.304 | `wc -c` |
| Líneas de backups | 2.652 | `wc -l` |
| Vistas HTML | 7 | `index.html` |
| Contenedores de modal (`class="modal"`) | 10 | `grep` en `index.html` |
| Objetos globales de aplicación | 16 (incluido `SupabaseDB`) | Declaraciones `const X = {` |
| Métodos en objetos de aplicación | 219 (recuento orientativo) | ver `09-inventario-tecnico.md` §5 |
| Bloques `@media` | 104 | `grep` |
| Usos de `!important` | 499 | `grep` |
| Usos de `innerHTML` | 43 | `grep` |
| Pruebas automatizadas | 0 | — |
| Dependencias declaradas (`package.json`) | 0 | — |

## 3. Stack en el estado inicial

| Capa | Estado |
|---|---|
| Lenguaje | JavaScript vanilla, sin tipos |
| Marcado y estilo | HTML5 y CSS3 sin preprocesador |
| Framework | Ninguno |
| Compilación | Ninguna |
| Backend | Cliente preparado para Supabase (Postgres, Auth, Storage, Realtime); conexión y estado del servicio no verificados |
| Librerías | `supabase-js@2` (flotante), `chart.js@4.4.0`, `lucide@latest` (flotante), todas por CDN |
| Hosting | Vercel es la plataforma prevista por el proyecto. Una comprobación HTTP anterior registró una respuesta de `cromify.vercel.app` el 2026-12-01; el dominio y despliegue actuales y la configuración del panel siguen sin verificar (ver `07-infraestructura.md`). |
| Enrutado | Ninguno (sin URL por vista) |
| Estado | Objetos globales y `localStorage` |

**Arquitectura identificada:** `index.html` contiene las vistas y carga scripts clásicos de forma secuencial; `app.js` inicializa la aplicación, `auth.js` gestiona Auth, `api.js` accede directamente a Supabase, y módulos separados presentan UI de usuario, administración, analítica y Realtime. No hay servidor propio, router ni build. Conviven el modelo vigente del cliente `API` y el legado `SupabaseDB`, que no tiene consumidores. Detalle y límites en `03-arquitectura.md`.

## 4. Funcionalidades en estado inicial

Resumen por estado (detalle en `02-funcionalidades.md`):

| Estado | Cantidad aproximada | Ejemplos |
|---|---:|---|
| Operativa (provisional, sin prueba en navegador) | 35 filas | Login y registro, cambiar estado de cromo, búsqueda y filtros, modo oscuro, copiar faltantes, cerrar sesión |
| Parcial (incluye 1 "engañosa") | 15 filas | Unirse a álbum, importación CSV, subida de avatar, modal de repetidos, analítica de resumen |
| Rota | 9 filas | Estadísticas del dashboard de usuario, cuatro gráficos y tabla de analítica, top cromos, recuperación de contraseña, envío de email de reset |
| Sin uso o inacabada | 3 filas (más elementos de §8 de `02`) | Activar o desactivar álbum, botón de refresco de analítica, `SupabaseDB` |

El recuento es de filas de las tablas de `02-funcionalidades.md`. Una misma fila puede agrupar varias funciones, por lo que no es un recuento exacto de funciones.

## 5. Problemas conocidos en estado inicial

Detalle y referencias en `08-problemas-y-limitaciones.md`. Los conteos de abajo describen el registro de hallazgos de ese documento, no una confirmación actual de cada defecto. En particular, los hallazgos DB-01–DB-08 dependen de resúmenes previos de SQL sin salidas originales; no se deben presentar como vulnerabilidades actuales verificadas. Véanse `04-base-de-datos.md` §0–§0.1 y `06-seguridad.md` §1.

| Severidad | Cantidad | Grupo principal |
|---|---:|---|
| Crítica en el registro | 2 | DB-01 y DB-02: resúmenes previos de RLS/grants/vistas, sin salidas originales ni revalidación; gravedad e impacto actuales pendientes |
| Alta en el registro | 15 | Mezcla de defectos estáticos, inferencias y hallazgos DB condicionales |
| Media en el registro | 33 | Mezcla de hallazgos de código, inferencias y configuración pendiente |
| Baja en el registro | 19 | Calidad, código muerto, cosméticos y DB-08 (resumen previo no revalidado) |
| **Entradas activas en el registro** | **69** | No significa que las 69 estén reproducidas o vigentes; cinco entradas se marcaron anuladas con base en resúmenes de esquema previos, también pendientes de evidencia original |

Desglose por prefijo: F (funcionales y de datos) 28 activos, S (seguridad) 10, DB (base de datos) 8, C (código y arquitectura) 22, más 5 anulados.
El resumen previo suma 68 por prefijo frente a 69 entradas activas en la tabla; el recuento debe reconciliarse antes de tratarlo como métrica exacta.

**Hallazgos prioritarios con evidencia de código:** el rol se resuelve en cliente y la sesión se restaura desde `localStorage` sin validar la sesión remota; operaciones de borrado de álbum abarcan datos de varios usuarios pero su efecto depende de RLS no verificado; hay interpolaciones HTML que constituyen riesgo potencial, no explotación demostrada. Entre los fallos funcionales registrados están estadísticas/analítica incompletas y recuperación de contraseña rota. Ver `06-seguridad.md`, `02-funcionalidades.md` y `08-problemas-y-limitaciones.md`; las conclusiones de DB allí dependen de la matriz de evidencia de `04-base-de-datos.md`.

El resumen general `01-resumen-general.md` y partes del catálogo `08-problemas-y-limitaciones.md` conservan lenguaje definitivo sobre hallazgos de base de datos. Para la situación probatoria consolidada prevalece la clasificación más reciente de `04-base-de-datos.md` y `06-seguridad.md`: DB-01–DB-08 son resúmenes previos no revalidados, no vulnerabilidades actuales confirmadas.

## 6. Autenticación y autorización en estado inicial

- Autenticación con Supabase Auth (email y contraseña, Google).
- Sesión persistida en `localStorage` y restaurada sin validar contra Supabase.
- Dos roles: administrador (por email literal en el código) y usuario.
- El código demuestra controles de rol en el cliente y restauración desde `localStorage`; esto no demuestra autorización efectiva sobre los datos.
- RLS, grants y permisos vigentes **no están confirmados**. Las afirmaciones anteriores de RLS desactivado/grants amplios para `users` y acceso a vistas `admin_*` son **resúmenes previos** sin salidas originales; su impacto es condicional (ver `04-base-de-datos.md` §0.1 y `06-seguridad.md`).

## 7. Datos en estado inicial

- El código usa un modelo cliente que hace referencia a seis tablas (`users`, `albums`, `categories`, `master_cards`, `user_collections`, `user_cards`); ello no confirma que esas tablas, relaciones o restricciones existan hoy en el proyecto activo.
- `04-base-de-datos.md` transcribe un esquema facilitado previamente y conclusiones resumidas de las consultas 1–9. No se localizaron salidas originales; no hay resultados para 10–13. El DDL y estado actual permanecen **no verificados**.
- Triggers, funciones, vistas, índices, políticas RLS, grants, Storage, Realtime, permisos `EXECUTE` y recuentos no se han comprobado contra la instancia actual. `SupabaseDB` es un modelo legado sin consumidores en el snapshot (hecho de código).
- Volumen actual de datos y proyecto Supabase activo: **desconocidos** [SIN ACCESO].

## 8. Infraestructura en estado inicial

- El snapshot es un sitio estático sin configuración de despliegue versionada en el repositorio.
- Sin variables de entorno usadas por el código.
- Clave pública de Supabase en `supabase-client.js`, con tres proyectos distintos en el historial.
- Hubo una comprobación HTTP histórica de solo lectura contra `cromify.vercel.app` el 2026-12-01; no es una verificación del estado actual. Dominios, rama, ajustes, cabeceras y despliegues actuales de Vercel: **no verificados** [SIN ACCESO].

## 9. Estado de calidad (descriptivo)

| Dimensión | Estado |
|---|---|
| Cobertura de pruebas | Nula |
| Documentación técnica | Comentarios en el código; sin README |
| Accesibilidad | `lang` y viewport presentes. Sin ARIA en el HTML inicial (un `aria-label` se añade dinámicamente); hay barreras estáticas de teclado/etiquetas y combinaciones de color a revisar. No se evaluó conformidad WCAG. |
| Responsive | 104 bloques `@media` y 499 usos de `!important`, con breakpoints repetidos/solapados; no verificado visualmente |
| Rendimiento | Sin medir; esperas fijas de 1,7 s al unirse; descargas repetidas en analítica |
| Seguridad | Autorización visible en cliente; no hay CSP en el snapshot y la respuesta pública anterior no la incluyó el 2026-12-01 (estado actual desconocido); CDN sin SRI |
| Mantenibilidad | Baja: código duplicado, globales, código muerto y estilos solapados |

## 10. Decisión aprobada para la nueva Cromify

El propietario aprobó el 2026-12-02 y el plan de Fase 0 registra este baseline:

- **Frontend:** Angular moderno con TypeScript, componentes standalone, Angular Router y Signals.
- **Aplicación:** una única aplicación con zona pública y zona privada.
- **Backend inicial:** Supabase (PostgreSQL, Auth, Storage y Realtime).
- **Despliegue:** Vercel.
- **Django/Python:** no se incorpora inicialmente; podrá reconsiderarse si aparecen necesidades justificadas.
- **React/Next.js:** descartados para esta reconstrucción.

Esta decisión fija la dirección aprobada; no define versiones, esquema, políticas, rutas detalladas, entornos, CI ni configuración de despliegue. **No autoriza la implementación.**

## 11. Limitaciones y evidencias pendientes

- No se ejecutaron pruebas funcionales en navegador, en dispositivos ni con tecnologías asistivas.
- No se accedió a Supabase ni se ejecutaron consultas; las consultas SQL 1–9 solo tienen resúmenes previos sin resultados originales y las consultas 10–13 carecen de resultados.
- No se verificaron RLS, políticas, grants, funciones, vistas, `EXECUTE`, Storage, Realtime ni recuentos actuales.
- No se accedió al panel de Vercel/Supabase. La observación HTTP de Vercel del 2026-12-01 es histórica, no actual.
- No se hicieron pruebas de carga ni mediciones de rendimiento.
- No se verificaron en navegador flujos, responsive, lector de pantalla, teclado ni contraste de todos los componentes.
- No se conocen las métricas reales de usuarios, colecciones o cromos.

Faltan salidas originales SQL fechadas e identificadas por proyecto/entorno, confirmación segura del propietario, configuración externa actual y validación manual en un entorno de prueba autorizado. Los detalles están en `04-base-de-datos.md`, `05-diseno-y-ux.md`, `06-seguridad.md`, `07-infraestructura.md` y `11-verificacion-fase-0.md`.

## 12. Cómo usar esta fotografía

- Cualquier cambio posterior debería poder compararse con esta tabla: mismo commit de referencia, mismo recuento de líneas y mismos problemas abiertos.
- Para comparar, ejecutar de nuevo los comandos indicados en §2 sobre el nuevo commit.
- Los problemas cerrados deben registrarse con su identificador (`F-`, `S-`, `C-`) de `08-problemas-y-limitaciones.md`.
