# Fase 0 · Auditoría de la aplicación actual y planificación

## Identificación y estado

- **Identificador:** F0
- **Fase:** Auditoría de la aplicación actual y planificación de la nueva Cromify
- **Estado:** Consolidación documental realizada; auditoría y revisión del propietario pendientes. No se declara terminada la fase ni se autoriza implementación.
- **Snapshot auditado:** `main`, commit `6081ab4341b2ff7336704efce28256f9bf4eb99c`.
- **Milestone:** Fase 0 · Auditoría y planificación.
- **Project:** Cromify - Seguimiento.

## Objetivos

1. Comprender las funcionalidades y flujos actuales de Cromify.
2. Documentar la arquitectura, el modelo de datos, la seguridad, las integraciones y el despliegue conocido.
3. Separar hechos observados en el repositorio de conclusiones previas, inferencias y configuración no verificable.
4. Identificar riesgos, limitaciones, deuda técnica, pruebas existentes y preguntas para el propietario.
5. Producir una base revisable para decidir el alcance de la reconstrucción. El baseline de arquitectura aprobado por el propietario el 2026-12-02 se registra en «Decisiones técnicas y justificación»; los detalles no aprobados siguen pendientes.

## Visión de producto

La aplicación actual es una primera versión básica y una referencia funcional para comprender el producto; no es el modelo definitivo que la nueva Cromify deba reproducir. La aspiración es construir una plataforma completa y moderna para muchos coleccionistas.

La visión contempla, sin decidir aquí funcionalidades concretas ni prioridades:

1. Evaluar las funcionalidades actuales y migrar las que se decida conservar.
2. Rediseñar integralmente la UX/UI y mejorar los flujos.
3. Incorporar nuevas funcionalidades y permitir la evolución del producto.
4. Preparar la arquitectura para crecer en usuarios y capacidades, evitando complejidad prematura.
5. Utilizar Vercel como plataforma de despliegue inicial.

## Alcance

- Inspección estática del código, estructura, historial y documentación existentes.
- Revisión de resultados de las consultas Supabase de solo lectura si están disponibles.
- Documentación de hallazgos y de las evidencias ausentes.
- Creación y seguimiento de Issues, Milestone, Labels y Project de esta fase.
- Revisión final por el propietario antes de cerrar la fase.

## Exclusiones

- Implementar, refactorizar o cambiar la aplicación actual.
- Ejecutar consultas contra Supabase o modificar su estructura/datos.
- Modificar Vercel, despliegues, variables, ramas, tags o commits históricos.
- Elegir una arquitectura por cuenta propia. La dirección arquitectónica aprobada expresamente por el propietario se registra en «Decisiones técnicas y justificación»; los detalles de diseño e implementación siguen pendientes.
- Hacer merges o publicar en producción.

## Funcionalidades y sistemas implicados

- Aplicación web de gestión de colecciones y cromos, con flujos de usuario y administración descritos en `docs/auditoria-inicial/02-funcionalidades.md`.
- Autenticación, perfil, roles y sesión.
- Álbumes, categorías, cromos maestros, colecciones y estados de cromos.
- Analítica, acciones masivas y sincronización en tiempo real.
- Supabase Auth, Postgres/PostgREST, Storage y Realtime.
- CDN de dependencias y hosting Vercel, cuya configuración de panel no está disponible en esta auditoría.

## Tareas, dependencias y Issues

Todas las tareas se mantienen abiertas hasta verificar sus criterios y recibir la revisión del propietario. Las dependencias deben reflejarse también en GitHub.

| ID | Tarea | Dependencias | Issue | Situación leída el 2026-12-02 |
|---|---|---|---|---|
| F0-01 | Verificar inventario de funcionalidades y flujos de usuario/administración contra el código. | Ninguna | [#3](https://github.com/emarinba/cromify/issues/3) | OPEN / Project **In Progress**; inventario documentado, validación en navegador pendiente. |
| F0-02 | Verificar arquitectura, estructura, tecnologías, dependencias e integraciones del cliente. | Ninguna | [#2](https://github.com/emarinba/cromify/issues/2) | OPEN / Project **Todo**; documento actualizado, aceptación y configuración externa pendientes. |
| F0-03 | Consolidar el modelo de datos, relaciones y evidencias disponibles de las consultas Supabase 1–13; identificar expresamente lo que falta. | F0-02 | [#5](https://github.com/emarinba/cromify/issues/5) | OPEN / Project **In Progress**; conclusiones marcadas como resúmenes previos; faltan salidas originales de 1–13. |
| F0-04 | Revisar autenticación, roles, permisos, RLS, funciones, Storage y riesgos con etiquetas de evidencia. | F0-03 | [#7](https://github.com/emarinba/cromify/issues/7) | OPEN / Project **In Progress**; revisión estática documentada; verificación de políticas y paneles pendiente. |
| F0-05 | Documentar Vercel, configuración de despliegue, variables de entorno y límites de acceso. | F0-02 | [#4](https://github.com/emarinba/cromify/issues/4) | OPEN / Project **In Progress**; evidencia local e histórica fechada; panel actual pendiente. |
| F0-06 | Verificar UX, accesibilidad, problemas técnicos e inventario de pruebas, diferenciando lectura estática de pruebas reales. | F0-01, F0-02 | [#6](https://github.com/emarinba/cromify/issues/6) | OPEN / Project **In Progress**; revisión estática documentada; navegador, teclado y tecnología asistiva pendientes. |
| F0-07 | Consolidar baseline, riesgos, decisiones pendientes y revisión final de la auditoría. | F0-01 a F0-06 | [#8](https://github.com/emarinba/cromify/issues/8) | OPEN / Project **Todo**; documentos consolidados; revisión del propietario pendiente. |

Las Issues #2–#8 se mantienen **abiertas**. Estos estados de Project se consultaron para documentar el estado real; no se modificaron estados ni se cerraron tareas. Las actualizaciones documentales no equivalen a cumplir todas las verificaciones de cada Issue.

## Decisiones técnicas y justificación

La auditoría inicial documentó el sistema existente sin elegir arquitectura. Posteriormente, el propietario aprobó expresamente el 2026-12-02 el siguiente baseline para la nueva Cromify:

| Área | Estado y dirección |
|---|---|
| Frontend | Angular moderno con TypeScript, componentes standalone, Angular Router y Signals. |
| Aplicación | Una única aplicación con zona pública y zona privada. |
| Backend inicial | Supabase (PostgreSQL, Auth, Storage y Realtime) es la propuesta inicial; la decisión definitiva de backend queda pendiente. |
| Despliegue | Vercel. |
| Django/Python | No se incorpora inicialmente; podrá reconsiderarse si aparecen necesidades justificadas. |
| React/Next.js | Descartados para esta reconstrucción. |

**Motivos del baseline aprobado:** Angular y TypeScript ofrecen una base de componentes con tipado; standalone evita hacer de los NgModules un requisito estructural, Angular Router permite organizar la navegación de las zonas pública y privada y Signals aporta un modelo de estado reactivo. Una sola aplicación conserva una unidad de despliegue. Vercel es la plataforma de despliegue inicial. Se descarta React/Next.js para mantener una sola elección de framework frontend.

**Propuesta de backend:** Supabase podría cubrir datos relacionales, autenticación, archivos y eventos en tiempo real sin añadir un servicio Django/Python paralelo antes de que exista una necesidad justificada. Su selección como backend inicial sigue siendo una propuesta, no una decisión definitiva.

La dirección aprobada fija Angular + TypeScript, una aplicación con zonas pública y privada, y Vercel como plataforma inicial; **no autoriza iniciar la implementación** ni determina versiones concretas, modelo de datos, políticas RLS, estrategia de autenticación/autorización, configuración de entornos, estructura detallada de rutas, pruebas, CI o configuración de despliegue. La propuesta de backend y esos detalles requieren confirmación o planificación posterior y no se presuponen aquí.

## Criterios de aceptación

- El conjunto de documentos de `docs/auditoria-inicial/` explica cómo funciona el sistema y relaciona los flujos con la arquitectura y la persistencia, no solo enumera archivos.
- Cada hallazgo distingue evidencia del repositorio, resultado previo resumido, inferencia y aspecto no verificado.
- Se documentan autenticación, roles, permisos, RLS, tablas, relaciones, funciones, triggers, vistas, Storage, Realtime e integraciones, señalando el origen y los límites de la evidencia.
- Se documentan las funcionalidades actuales como referencia para decidir cuáles conservar y migrar, sin asumir su migración completa ni aprobar cambios o exclusiones.
- Se registran despliegue, variables (sin secretos), riesgos, problemas, deuda técnica, pruebas y carencias.
- Se registra explícitamente el estado de los resultados de las 13 consultas Supabase y no se inventan los datos ausentes.
- Los Issues de la fase incluyen alcance, criterios verificables, dependencias, pruebas, prioridad, Labels y Milestone.
- El Project permite seguir las tareas cuando los permisos lo permitan.
- El propietario revisa los resultados antes de cerrar la fase.
- No se modifica la aplicación, Supabase, Vercel ni historial de Git.

## Elementos de seguimiento de GitHub

- **Milestone:** [Fase 0: Auditoría y planificación](https://github.com/emarinba/cromify/milestone/1)
- **Project:** [Cromify - Seguimiento](https://github.com/users/emarinba/projects/1)
- **Labels aplicadas:** `phase-0`, `audit`, `priority-high` o `priority-medium`, y `documentation`.
- **Estado leído en GitHub el 2026-12-02:** Issues #2–#8 están abiertos. En el Project, #2 está en **Todo**, #3–#7 en **In Progress** y #8 en **Todo**. No se cambiaron estados en esta consolidación. Los documentos de #2–#7 están actualizados pero sus tareas no se consideran cerradas: quedan validaciones, evidencias y revisión. F0-07 consolida [10-estado-inicial.md](../auditoria-inicial/10-estado-inicial.md) y [11-verificacion-fase-0.md](../auditoria-inicial/11-verificacion-fase-0.md); requiere revisión del propietario.

## Pruebas y comprobaciones

1. Revisar `git status` y el diff para confirmar que no hay cambios de código o configuración.
2. Contrastar afirmaciones de la auditoría con el snapshot fijado y enlaces a los archivos relevantes.
3. Buscar en el repositorio resultados de las consultas SQL y actualizar la matriz de evidencias sin sustituir resultados ausentes por inferencias.
4. Comprobar que los Issues están en el Milestone, tienen Labels y aparecen en el Project.
5. Solicitar revisión del propietario de los documentos, evidencias externas y decisiones pendientes.

No se ejecutan pruebas funcionales en producción ni consultas a Supabase dentro de este plan.

## Dependencias

- Acceso a los resultados de las consultas SQL de Supabase, especialmente 10–13, si el propietario quiere verificarlos.
- Acceso de solo lectura a la configuración de Supabase/Vercel si se requiere cerrar sus puntos externos.
- Confirmación del propietario para aceptar el inventario funcional y la fotografía de referencia.

## Riesgos

- Los resultados resumidos en documentos previos pueden no reflejar la configuración actual del servicio.
- El recuento aproximado de filas no demuestra el volumen real.
- La falta de pruebas y acceso a los paneles limita las conclusiones de comportamiento y configuración.
- Interpretar planificación como autorización de implementación sería un cambio de alcance no permitido.
- La información de esquema, permisos y seguridad puede ser sensible; no se debe adjuntar secretos ni datos personales a Issues o documentación.

## Resultado esperado

Una auditoría documentada y revisable, una lista verificable de evidencias pendientes, un backlog de GitHub vinculado a esta fase y una decisión informada del propietario sobre los siguientes pasos. La Fase 0 no incluye implementación ni autoriza la fase de desarrollo.
