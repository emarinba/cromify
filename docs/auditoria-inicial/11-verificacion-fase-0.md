# 11 · Verificación y límites de la auditoría de Fase 0

> **Fecha de verificación/consolidación:** 2026-12-02
> **Snapshot del código:** `6081ab4341b2ff7336704efce28256f9bf4eb99c` (`main`)
> **Método:** consolidación documental basada en la inspección estática y los documentos ya existentes. No se volvió a inspeccionar el código para esta consolidación, no se modificó código ni se accedió a Supabase o Vercel.

## 1. Resultado ejecutivo

El repositorio contiene una auditoría amplia previa, organizada en los documentos [01–10](./01-resumen-general.md). Esta verificación evita duplicarla y añade el estado de las evidencias disponibles para la Fase 0. La arquitectura, el inventario funcional, los riesgos y la deuda técnica están descritos en esos documentos; sus afirmaciones sobre la base de datos deben leerse teniendo en cuenta la limitación de evidencia que se detalla en §3.

La auditoría **no está lista para cerrarse**: faltan las salidas originales de las consultas SQL 1–9, los resultados de 10–13 y varias verificaciones externas o manuales. El propietario aprobó el baseline de arquitectura Angular + TypeScript, Supabase y Vercel, registrado en el plan; la aprobación no autoriza la implementación y quedan detalles de diseño por decidir.

## 2. Cobertura y evidencias

| Área | Evidencia disponible | Límite |
|---|---|---|
| Funcionalidades y flujos | Inventario de funciones y estados en [02-funcionalidades.md](./02-funcionalidades.md); descripción de flujos y UX en [05-diseno-y-ux.md](./05-diseno-y-ux.md). | Estados funcionales inferidos de la lectura; no se han repetido los flujos en navegador con cuentas reales. |
| Arquitectura y estructura | Mapa de capas, carga de scripts y dependencias en [03-arquitectura.md](./03-arquitectura.md) y [09-inventario-tecnico.md](./09-inventario-tecnico.md). | Arquitectura externa y configuración de servicios no se pueden reconstruir solo desde el código. |
| Modelo de datos y relaciones | Modelo y relaciones resumidos en [04-base-de-datos.md](./04-base-de-datos.md), a partir de código y de resultados descritos en la auditoría previa. | No hay migraciones ni salidas originales de catálogo en el snapshot. Las conclusiones sobre el esquema no se han vuelto a contrastar contra Supabase. |
| Autenticación y roles | Recorridos de Auth y determinación de rol revisados en `js/auth.js`; hallazgos ampliados en [06-seguridad.md](./06-seguridad.md). | La configuración del proveedor, sesiones y usuarios reales depende del panel de Supabase. |
| Permisos, RLS, funciones y triggers | Hallazgos registrados en [04-base-de-datos.md](./04-base-de-datos.md) y [06-seguridad.md](./06-seguridad.md). | Sin salidas originales de consultas ni acceso de solo lectura al proyecto; los permisos de ejecución y opciones de vistas están pendientes. |
| Storage y Realtime | Uso desde cliente descrito en [04-base-de-datos.md](./04-base-de-datos.md) y [09-inventario-tecnico.md](./09-inventario-tecnico.md). | La configuración actual de buckets y la publicación Realtime no se pudieron comprobar en el servicio. |
| Integraciones y despliegue | Dependencias del cliente y límites del repositorio en [07-infraestructura.md](./07-infraestructura.md). | No hay acceso al panel de Vercel. Las comprobaciones HTTP que ese documento atribuye al 2026-12-01 no se repitieron en esta verificación. |
| Variables y credenciales | El código no consume variables de entorno; la configuración pública de Supabase está en el cliente. No se reproduce ningún valor aquí. | Las variables configuradas en Vercel, si las hay, no son visibles desde el repositorio. |
| Problemas y deuda técnica | Catálogo de hallazgos funcionales, de seguridad, arquitectura e infraestructura en [08-problemas-y-limitaciones.md](./08-problemas-y-limitaciones.md). | Los hallazgos basados en configuración externa deben validarse antes de considerarse actuales. |
| Pruebas y calidad | El snapshot no muestra manifiesto de paquetes, archivos de tests, configuración de runner/lint ni workflows de CI. `05-diseno-y-ux.md` documenta además barreras estáticas de teclado/etiquetas y ratios de color de referencia. | No se han ejecutado pruebas funcionales, visuales, automatizadas ni con tecnologías asistivas; los cálculos de color no sustituyen una auditoría contextual. |
| Funcionalidades a conservar | Inventario de funcionalidades existentes en [02-funcionalidades.md](./02-funcionalidades.md). | No se propone retirar ni cambiar funcionalidades; su alcance debe confirmarse antes de definir arquitectura o implementación. |

El snapshot auditado es una aplicación estática HTML/CSS/JavaScript, con una página, 15 archivos JavaScript bajo `js/` y `supabase-client.js`, dependencias de navegador por CDN y acceso directo desde el cliente a Supabase. No contiene servidor propio, `package.json`, migraciones, pruebas ni configuración versionada de Vercel. El detalle del comportamiento y módulos está en los documentos enlazados, no se infiere únicamente de nombres de archivo.

## 3. Resultados de las 13 consultas SQL de Supabase

Se encontró [consultas-supabase-solo-lectura.sql](./consultas-supabase-solo-lectura.sql), con las consultas 1–9 y el bloque adicional 10–13. El archivo contiene **las consultas**, no sus resultados.

### Consultas 1–9

No se encontraron tablas de resultados, exportaciones ni respuestas originales en el repositorio. Sí hay conclusiones resumidas en la documentación previa, especialmente en [04-base-de-datos.md](./04-base-de-datos.md) y [06-seguridad.md](./06-seguridad.md). Esas conclusiones registran resultados previos para RLS, políticas, triggers, funciones, vistas, índices, Storage y grants; no son una reproducción verificable desde este snapshot.

La consulta 9 aparece resumida como `n_live_tup = 0` para todas las tablas. Es un recuento **aproximado**, no demuestra que las tablas estén vacías y no sustituye al resultado exacto de la consulta 13.

### Consultas 10–13

No se encontraron resultados ni conclusiones verificables de estas consultas. Por tanto, quedan pendientes:

| Consulta | Información que falta |
|---|---|
| 10 | Privilegios `EXECUTE` de funciones para `anon`, `authenticated` y `PUBLIC`. Sin esto no se puede confirmar quién puede invocar las funciones revisadas. |
| 11 | Opciones `reloptions` de las vistas, incluido si usan `security_invoker`. Las conclusiones sobre el modo de ejecución de las vistas no pueden confirmarse. |
| 12 | Tablas incluidas en publicaciones de PostgreSQL/RealtIme. No se puede confirmar si las tablas a las que se suscribe la aplicación están publicadas. |
| 13 | Recuentos exactos de las seis tablas consultadas. Se desconoce el volumen actual de datos. |

No se ejecutaron consultas ni se accedió a Supabase. Para cerrar esta parte se necesitan resultados de solo lectura, revisados por el propietario para excluir información sensible. No se deben inferir resultados faltantes a partir del código o de `n_live_tup`.

## 4. Estado del repositorio y alcance respetado

- El código de referencia continúa siendo `main`, commit `6081ab4341b2ff7336704efce28256f9bf4eb99c`.
- Esta consolidación actualiza solo `10-estado-inicial.md`, `11-verificacion-fase-0.md`, el plan de Fase 0 y la descripción de la Issue #8.
- No se modificaron código/configuración, otras Issues, estados de tareas, ramas, tags, commits, Supabase ni Vercel.
- Las instrucciones del proyecto están en `.github/copilot-instructions.md`; no se modificaron.

## 5. Decisiones y confirmaciones pendientes del propietario

1. Revisar y aceptar/corregir el inventario de funcionalidades de [02-funcionalidades.md](./02-funcionalidades.md), incluidas las funciones parcialmente rotas o incompletas.
2. Facilitar o revisar de forma segura las salidas originales de las consultas 1–13, o confirmar que las comprobaciones de Supabase queden como limitación pendiente por falta de evidencia.
3. Confirmar qué acceso de solo lectura o exportación no sensible puede proporcionarse para contrastar Supabase y Vercel; no compartir secretos.
4. Acordar si se autoriza más adelante una validación manual en navegador, con cuenta/entorno de prueba y sin tocar producción.
5. El baseline de arquitectura fue aprobado el 2026-12-02 y está registrado en el plan: Angular moderno con TypeScript, standalone, Router y Signals; una aplicación con zonas pública/privada; Supabase inicialmente; Vercel; Django/Python fuera inicialmente y React/Next.js descartados. Quedan por decidir detalles de diseño/implementación. Esa aprobación no autoriza a empezar a programar.
6. La autorización para implementar una fase debe concederse explícitamente por separado; no se presume a partir de la planificación o aprobación del baseline.

## 6. Criterio para cerrar la auditoría

La Fase 0 podrá proponerse para cierre cuando:

- se revisen y acepten los documentos de auditoría y el plan;
- se obtengan y documenten las evidencias externas pendientes o se acepte expresamente que queden como limitaciones;
- los Issues de auditoría queden completados y verificados, con sus bloqueos y dependencias reflejados;
- el propietario revise los resultados y confirme el cierre.

Este cierre **no** autoriza a programar, modificar la base de datos o infraestructura, hacer merges ni publicar.

## 7. Seguimiento en GitHub

- **Milestone:** [Fase 0: Auditoría y planificación](https://github.com/emarinba/cromify/milestone/1)
- **Project:** [Cromify - Seguimiento](https://github.com/users/emarinba/projects/1), vinculado al repositorio.
- **Issues abiertos y en el Project:**
  - [#2 · F0-02 Documentar arquitectura y dependencias actuales](https://github.com/emarinba/cromify/issues/2)
  - [#3 · F0-01 Inventariar funcionalidades y flujos actuales](https://github.com/emarinba/cromify/issues/3)
  - [#4 · F0-05 Verificar despliegue e integraciones externas](https://github.com/emarinba/cromify/issues/4)
  - [#5 · F0-03 Verificar modelo Supabase y evidencias SQL](https://github.com/emarinba/cromify/issues/5)
  - [#6 · F0-06 Revisar UX, accesibilidad y pruebas existentes](https://github.com/emarinba/cromify/issues/6)
  - [#7 · F0-04 Revisar autenticación, permisos y seguridad](https://github.com/emarinba/cromify/issues/7)
  - [#8 · F0-07 Consolidar auditoría y solicitar revisión del propietario](https://github.com/emarinba/cromify/issues/8)

**Estado leído en GitHub el 2026-12-02 (sin cambios en esta tarea):** Issues #2–#8 están abiertos. En el Project, #2 está en **Todo**; #3–#7 en **In Progress**; #8 en **Todo**. Los documentos de #2–#7 fueron actualizados, pero sus Issues siguen abiertos y no se consideran verificados/cerrados: quedan revisiones externas o manuales y aceptación del propietario. #8 continúa bloqueado por #2–#7 y por la revisión del propietario. Las etiquetas `phase-0`, `audit`, `priority-high`/`priority-medium` y `documentation` expresan fase, tipo y prioridad. Las dependencias restantes constan en GitHub.
