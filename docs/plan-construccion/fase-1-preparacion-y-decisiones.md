# Fase 1 · Preparación y decisiones de construcción

## Identificación y estado

- **Identificador:** F1 (fase de construcción; no confundir con F0, auditoría de la aplicación actual).
- **Nombre:** Preparación y decisiones de construcción.
- **Estado:** propuesta de plan detallado, pendiente de revisión y aprobación del propietario. La estructura general de las seis fases está aprobada; este plan no inicia la implementación.
- **Tareas de referencia:** B-01, B-02, B-03 y B-15 del backlog candidato.
- **Milestone e Issues:** no se crean en esta tarea. B-01, B-02, B-03 y B-15 son identificadores del backlog documental, no Issues de GitHub.

## Referencias

- [Instrucciones permanentes del proyecto](../../.github/copilot-instructions.md).
- [Visión de producto y propuestas](../definicion-producto/01-vision-y-propuestas.md).
- [Backlog candidato](../definicion-producto/02-backlog-candidato.md).
- [Fase 0 · Auditoría y planificación](fase-0-auditoria-y-planificacion.md).

La aplicación histórica se trata como referencia funcional básica, no como una implementación que deba reproducirse ni migrarse íntegramente. La visión y el backlog aprobados son la referencia funcional de esta preparación.

## Objetivos y resultado esperado

1. Concretar y dejar revisable el alcance de la primera versión publicable candidata, distinguiendo lo esencial de las capacidades complementarias y futuras.
2. Registrar las decisiones de arquitectura necesarias para iniciar la siguiente fase, sin resolver por cuenta propia las decisiones reservadas al propietario.
3. Definir y obtener revisión del modelo conceptual base del catálogo que necesitan la administración manual y la gestión de colecciones.
4. Acordar una estrategia inicial de pruebas antes de preparar la aplicación en B-04.
5. Dejar documentadas dependencias, riesgos, exclusiones y bloqueos para las fases posteriores.

**Resultado esperado:** una definición de alcance V1, flujos UX iniciales, una propuesta de arquitectura y sus decisiones aprobadas o bloqueos explícitos, un modelo base de catálogo revisable y una estrategia inicial de pruebas. Los resultados deben ser suficientemente concretos para planificar B-04 y las tareas posteriores; no incluyen código, infraestructura ni cambios de datos.

## Alcance y exclusiones

### Incluido

- **B-01:** precisar el alcance de la primera versión publicable candidata y clasificar las capacidades históricas como conservar, adaptar, reemplazar, descartar o pendientes de decisión.
- **B-02:** iniciar la arquitectura de información, los flujos principales y el sistema UX/UI mobile-first. El diseño, la validación y la revisión de pantallas continúan durante las fases posteriores.
- **B-03:** comparar alternativas de backend; registrar decisiones de arquitectura, seguridad, privacidad y operación; definir el modelo conceptual base del catálogo.
- **B-15:** acordar la estrategia inicial de pruebas y una matriz de verificación para los flujos críticos antes de iniciar B-04.

### Excluido

- Implementar B-04 o cualquier funcionalidad, interfaz o API; configurar repositorios, entornos, CI/CD o servicios.
- Crear o modificar tablas, políticas, migraciones, datos o infraestructura, tanto de la aplicación nueva como de la histórica.
- Elegir Supabase sin aprobación expresa, o fijar proveedores, versiones, herramientas, políticas o esquemas que sigan pendientes.
- Implementar las funcionalidades B-05 a B-22, incluidos el catálogo, las colecciones, la zona pública, la búsqueda y la automatización con IA.
- Aprobar la publicación en producción, hacer merges o crear Issues, Milestones, Labels o Project items.
- Convertir en requisito V1 la búsqueda global, las fichas y exploración públicas avanzadas, las estadísticas ampliadas, la PWA, el escaneo, las integraciones, la comunidad o la gamificación.

La preparación de esta fase no autoriza la implementación. Para desarrollar cualquier fase, el plan deberá aprobarse y las tareas correspondientes deberán desglosarse y crearse en GitHub con Milestone, Labels, criterios de aceptación y pruebas.

## Funcionalidades y tareas relacionadas

| Backlog | Relación con F1 | Resultado que se prepara |
|---|---|---|
| **B-01 · Definir alcance inicial** | Alcance directo de la fase. | Matriz revisable de capacidades V1 incluidas, excluidas y pendientes, con justificación y supuestos. |
| **B-02 · Diseñar flujos y sistema UX/UI** | Trabajo inicial en F1 y transversal a las fases posteriores. | Flujos iniciales mobile-first y necesidades de diseño/validación que continuarán durante la construcción. |
| **B-03 · Resolver arquitectura y decisiones pendientes** | Alcance directo de la fase. | Alternativas evaluadas, decisiones pendientes identificadas, modelo conceptual base y decisiones sometidas a aprobación. |
| **B-15 · Definir estrategia de pruebas** | Alcance directo de la fase; su automatización se desarrollará progresivamente después. | Estrategia inicial y matriz de verificación para habilitar B-04 sin esperar a completar toda la automatización. |

La división siguiente desglosa el trabajo para planificarlo. No crea identificadores de Issue ni autoriza iniciar tareas de implementación.

## Decisiones técnicas y justificación

### Baseline aprobado que se conserva

| Área | Estado registrado |
|---|---|
| Frontend | Angular moderno con TypeScript es la decisión aprobada. F0 enumera expresamente componentes standalone, Angular Router y Signals en la tabla del baseline aprobado y justifica esas opciones; no fija una versión concreta. |
| Aplicación | Una aplicación con zonas pública y privada. |
| Despliegue inicial | Vercel. |
| Aplicación histórica | No modificar su infraestructura, base de datos, código histórico ni tag. |

Estas decisiones no seleccionan por sí solas el backend, el modelo físico de datos, la autenticación, las políticas de autorización, las herramientas de pruebas o la configuración de producción.

### Backend: decisión pendiente

Supabase es la propuesta inicial del proyecto, no una selección definitiva. B-03 debe preparar una comparación neutral y una recomendación para decisión expresa del propietario. Como mínimo, comparar:

1. **Supabase como plataforma integrada propuesta:** PostgreSQL, Auth, Storage y Realtime disponibles dentro de una misma oferta. Evaluar adecuación al dominio relacional, control de acceso, madurez de permisos, exportación/portabilidad, costes, límites y operación.
2. **Backend gestionado compuesto:** base de datos relacional gestionada junto con servicios separados de autenticación y almacenamiento. Evaluar flexibilidad y portabilidad frente a la carga de integrar, proteger y operar varios servicios.
3. **Backend de aplicación propio:** API y lógica de dominio controladas por el proyecto, con base de datos y almacenamiento elegidos por separado. Evaluar control y personalización frente a la mayor responsabilidad de implementación, seguridad y operación.

La comparación debe considerar requisitos funcionales aprobados, autorización y privacidad, separación de entornos, migraciones versionadas, copias y recuperación, observabilidad, escalabilidad gradual, costes previsibles, portabilidad, dependencia del proveedor y capacidades del equipo. No debe asignar valores, volúmenes o presupuestos sin evidencia. Si no hay datos suficientes, registrar la incertidumbre como bloqueo o decisión pendiente en vez de asumirla.

**Decisión de salida:** el propietario aprueba una alternativa y su alcance para la siguiente fase, o confirma explícitamente que la decisión sigue pendiente. La arquitectura específica de backend no se implementa en F1.

### Modelo conceptual base del catálogo

B-03 debe definir, revisar y someter a aprobación un modelo conceptual suficiente para que B-08 mantenga el catálogo y B-07 permita seleccionar álbumes y gestionar cromos. Como mínimo, describir:

- Álbumes, categorías/secciones y cromos, y las relaciones entre ellos.
- Cómo se identifica de forma estable cada elemento y cómo se evitarán ambigüedades en el catálogo base.
- Qué datos pertenecen al catálogo compartido y cuáles son estados personales de cada colección; una corrección del catálogo no debe sobrescribir estados personales.
- Qué entidades y distinciones requiere la primera versión para catalogar y seleccionar álbumes.

El modelo es conceptual, no un esquema de tablas o migraciones. Editoriales, años, ediciones, variantes y demás extensiones avanzadas siguen el análisis de B-19: solo se incorporarán al modelo base si el propietario las aprueba como necesarias para V1. No deben convertirse en prerrequisitos artificiales de las colecciones básicas.

### Otras decisiones a registrar

- Límites de autenticación, autorización, roles y privacidad que requieren las zonas pública y privada. B-08 necesitará autorización fuera de la interfaz y una matriz de permisos aprobada; no se hereda el rol histórico basado en email.
- Separación requerida entre desarrollo, preview y producción, sin fijar una configuración de servicio aún no aprobada.
- Requisitos operativos y de seguridad que afecten la selección del backend: mínimo privilegio, protección de secretos, registro seguro de errores, recuperación y controles de acceso.
- Criterios de rendimiento y crecimiento que deben medirse más adelante, sin introducir objetivos numéricos inventados.
- Decisiones que se difieren a tareas posteriores: autenticación concreta (B-05), permisos detallados del catálogo (B-08), extensiones del catálogo (B-19), búsqueda (B-20) y automatización asistida por IA (B-11).

## Tareas desglosadas y orden propuesto

| Orden | Tarea de referencia | Trabajo y entregable |
|---|---|---|
| 1 | **B-01** | A partir de la visión aprobada, definir el límite de V1: incluir/excluir colecciones sencillas, catálogo mantenible, selección de álbumes, administración manual, cuentas y compartir/comparar; identificar expresamente lo complementario y futuro. Clasificar funcionalidades históricas sin asumir migración. Registrar criterios de inclusión, exclusiones, decisiones y supuestos para revisión del propietario. |
| 2 | **B-02** | Delinear flujos mobile-first esenciales: acceso y cuenta, selección de álbum, gestión de colección, enlaces compartidos y comparación; separar recorridos cotidianos de administración. Prototipar estados vacíos, carga, error y éxito relevantes. Definir necesidades iniciales de responsive y accesibilidad. La validación y revisión de pantallas no terminan en F1. |
| 3 | **B-03** | Comparar las opciones de backend y documentar pros, contras, costes/riesgos conocidos y datos faltantes. Preparar una recomendación sin declarar Supabase aprobado; obtener una decisión del propietario o dejar un bloqueo explícito que impida comenzar la implementación dependiente. |
| 4 | **B-03** | Definir el modelo conceptual del catálogo base y sus relaciones, identificadores y separación del estado de colección. No definir migraciones ni incorporar extensiones B-19 sin aprobación. Obtener revisión y aprobación antes de que B-08 o B-07 implementen sobre ese modelo. |
| 5 | **B-03** | Registrar arquitectura de identidad, permisos, privacidad, entornos, despliegue y operación requerida. Mantener Vercel como plataforma inicial. Delimitar qué queda decidido y qué requiere aprobación específica; documentar seguridad equivalente al backend elegido, sin suponer RLS salvo que corresponda a una opción aprobada. |
| 6 | **B-15** | Definir estrategia de pruebas y matriz de verificación para flujos críticos, incluyendo controles automatizados y revisiones manuales. Acordar cómo se comprobarán funcionalidad, privacidad/permisos, responsive, accesibilidad, rendimiento y regresiones, sin elegir herramientas ni exigir completar toda la automatización antes de B-04. |
| 7 | **B-01/B-02/B-03/B-15** | Consolidar decisiones, dependencias, riesgos, bloqueos y criterios de aceptación de F1; solicitar revisión del propietario. Registrar discrepancias sin resolverlas por inferencia. |

Las tareas 3–5 pertenecen a B-03 y pueden avanzar en paralelo cuando no dependan unas de otras. B-02 se coordina con la definición de alcance y permanece activa durante las fases 2–6.

## Dependencias

| Elemento | Dependencia o condición |
|---|---|
| B-01 | Sin dependencia previa; utiliza como referencia obligatoria la visión y el backlog aprobados. |
| B-02 | B-01 para priorizar los flujos de V1; sus actividades de diseño y validación continúan durante las fases posteriores. |
| B-03 | B-01 y coordinación con B-02 para alinear arquitectura con alcance y experiencia. El análisis del backend y el modelado conceptual pueden avanzar en paralelo, pero ambos necesitan aprobación antes de implementar los componentes que condicionan. |
| B-15 | B-01 y B-03, según el backlog. Debe quedar definida la estrategia inicial antes de B-04; la automatización se implementa gradualmente. |
| Fase 2 · Fundación de plataforma | No debe iniciar implementación hasta aprobar las decisiones de arquitectura que la afecten, el modelo base requerido y la estrategia inicial de pruebas. Si el backend sigue pendiente, se documenta como bloqueo; no se sustituye por una elección tácita. |
| Fases posteriores | B-07 requiere el modelo base y catálogo de B-08, pero no el descubrimiento público avanzado B-06. B-19 y otras capacidades complementarias no se adelantan a F1 salvo aprobación expresa del alcance. |

## Riesgos y cuestiones pendientes

- **Backend sin aprobación:** Supabase puede no satisfacer requisitos de coste, permisos, portabilidad u operación; una selección tardía puede retrasar B-04 y las tareas dependientes.
- **Alcance V1 sobredimensionado:** confundir plataforma completa con entregar todas las propuestas a la vez puede retrasar las necesidades esenciales del coleccionista.
- **Modelo de catálogo insuficiente o excesivo:** un modelo demasiado simple puede dificultar evolución; incorporar ahora ediciones/variantes no aprobadas puede añadir complejidad prematura.
- **Reglas de colección aún sin fijar:** estados «me falta», «lo tengo» y «repetido», cantidades, transiciones y cálculo de repetidos deberán acordarse antes de implementar B-07. F1 debe identificar el bloqueo y evitar inventar reglas.
- **Privacidad y roles:** los enlaces públicos de colecciones, comparación autenticada y administración requieren límites distintos y comprobables; los permisos no deben depender solo de la UI.
- **UX mobile-first:** decidir flujos sin validarlos puede introducir demasiadas acciones, pantallas o complejidad en la experiencia cotidiana.
- **Pruebas tardías:** retrasar la estrategia B-15 hasta después de B-04 aumenta el riesgo de regresiones o de no verificar permisos y privacidad.
- **Falta de evidencia externa:** la auditoría de F0 fue principalmente estática y no verificó paneles o servicios; ninguna configuración externa debe darse por cierta sin evidencia y autorización.
- **Costes y escala desconocidos:** comparar arquitecturas con cifras no verificadas puede crear compromisos falsos; registrar rangos o preguntas pendientes en lugar de afirmar estimaciones.

## Criterios de aceptación verificables

F1 puede proponerse para cierre cuando:

1. B-01 contiene una matriz de alcance V1 revisada: cada capacidad relevante está marcada como incluida, excluida o pendiente, con motivo y sin convertir propuestas complementarias/futuras en requisitos.
2. La matriz distingue expresamente catálogo mantenible y selección de álbumes esenciales de B-06, descubrimiento público complementario.
3. B-02 tiene recorridos iniciales revisables para flujos esenciales mobile-first, incluidos estados principales, y un mecanismo documentado para continuar UX/UI durante las fases posteriores.
4. B-03 presenta una comparación trazable de alternativas de backend, separa hechos, supuestos y datos ausentes, y registra la decisión del propietario o el bloqueo explícito. Supabase no aparece como aprobado sin decisión expresa.
5. El modelo conceptual de catálogo define relaciones base, identidad y separación entre catálogo y estado personal; consta revisión/aprobación antes de su uso en implementación.
6. La arquitectura registra las decisiones aprobadas (Angular moderno + TypeScript, aplicación pública/privada y Vercel inicial) y deja identificados los detalles pendientes sin asignar proveedores, versiones o esquemas no aprobados.
7. B-15 define una estrategia inicial y una matriz de pruebas ligada a requisitos críticos y a criterios de aceptación, antes de iniciar B-04, sin exigir que toda la automatización esté implementada.
8. Dependencias, riesgos, bloqueos y relación con las fases siguientes están documentados; no hay requisitos esenciales condicionados al descubrimiento público avanzado o a tareas futuras.
9. El propietario revisa el plan y las decisiones que le corresponden. Si una decisión necesaria para Fase 2 sigue pendiente, F1 no se declara lista para desarrollo dependiente.
10. La elaboración y revisión actual del plan no modifica elementos de GitHub. Tras la aprobación del propietario, crear las Issues de F1, su Milestone y las Labels correspondientes forma parte de completar la planificación de la fase. F1 no estará lista para iniciar su desarrollo hasta que esa planificación esté completada.

## Pruebas previstas

F1 define cómo se probará el producto más adelante; no ejecuta pruebas funcionales de la aplicación ni selecciona una herramienta de test. La estrategia debe incluir, al menos:

- **Flujos funcionales:** alta/acceso/salida según alcance; creación y selección de álbumes; actualización de estados/cantidades una vez aprobadas sus reglas; consulta de faltantes/repetidos; administración del catálogo; compartir listados públicos y comparar colecciones.
- **Privacidad y autorización:** lector anónimo de enlace público; denegación de acceso público a colección privada; comparación solo en condiciones aprobadas; separación de datos entre usuarios; permisos administrativos validados fuera de la interfaz.
- **Calidad UX:** viewport móvil y escritorio, teclado y foco, contraste y etiquetas; estados de carga, vacío, error y confirmación; revisión manual de flujos y pantallas.
- **Automatización y regresiones:** acordar qué controles se automatizan y en qué nivel; priorizar recorridos críticos. Cobertura, herramientas y umbrales concretos se definen tras la decisión de arquitectura, sin inventar porcentajes.
- **Rendimiento y operación:** establecer método y escenarios representativos; definir objetivos después de acordar necesidades y mediciones. Las pruebas de restauración de servicio y datos corresponden a B-17 en su fase.

No se ejecutan pruebas que modifiquen datos ni se accede a Supabase, Vercel u otros servicios externos durante la preparación de este plan.

## Relación con las siguientes fases

La estructura de seis fases aprobada se conserva:

1. **Fase 1 · Preparación y decisiones de construcción:** B-01, B-02, B-03 y B-15; este documento.
2. **Fase 2 · Plataforma y controles fundamentales:** B-04, inicio de B-16 y B-17, una vez superadas las decisiones de entrada de F1.
3. **Fase 3 · Identidad y catálogo administrable:** B-05 y B-08; B-16/B-17 continúan.
4. **Fase 4 · Colecciones y primera versión publicable candidata:** B-07 y B-10, junto con la finalización de las verificaciones y preparación operativa pertinentes. B-06 no es requisito.
5. **Fase 5 · Evolución complementaria:** B-06, B-09, B-11, B-12, B-18, B-19 y B-20, ordenadas por sus dependencias reales.
6. **Fase 6 · Evaluaciones futuras opcionales:** B-13, B-14, B-21 y B-22; no son requisitos de lanzamiento.

B-02 es transversal a las fases 2–6. La finalización de F1 habilita la planificación detallada de Fase 2, no su implementación automática.

## Relación con Issues de GitHub

Las tareas B-01, B-02, B-03 y B-15 son referencias del backlog candidato, no Issues existentes. No se crean Issues, Milestone, Labels ni Project items mediante este plan. Después de la aprobación del propietario, las tareas deberán desglosarse en Issues verificables, asociarse al Milestone de Fase 1 y clasificarse con Labels. Conforme a las instrucciones del proyecto, Fase 1 no estará lista para desarrollarse hasta que esa planificación y sus Issues estén completos.

## Resultado que debe aprobarse para cerrar F1

El propietario debe poder revisar y aprobar:

- El límite propuesto de la primera versión publicable y sus exclusiones.
- Los flujos UX iniciales y la continuidad transversal de B-02.
- La arquitectura propuesta y la decisión de backend, o el bloqueo explícito si sigue pendiente.
- El modelo conceptual base del catálogo.
- La estrategia inicial de pruebas y las dependencias de entrada de Fase 2.
- Los riesgos, las decisiones que aún requieren autorización y la descomposición que se convertirá en Issues.

La aprobación del plan cierra únicamente la planificación de F1. No autoriza por sí sola desarrollar Fase 1, iniciar Fase 2, cambiar arquitectura, acceder a servicios, modificar datos, hacer merges ni publicar en producción; esas autorizaciones se solicitan por separado.
