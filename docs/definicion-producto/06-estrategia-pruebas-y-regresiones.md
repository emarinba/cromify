# Cromify · Estrategia inicial de pruebas y prevención de regresiones

## Estado y propósito

Documento de definición de **F1-04 / B-15**, para revisión y aprobación del propietario. Acordar cómo verificar progresivamente la aplicación Angular y los flujos críticos de V1 antes de preparar B-04 y durante la construcción.

Esta estrategia no implementa pruebas, elige herramientas ni configura CI. El backend sigue pendiente de aprobación; por eso los niveles y escenarios se describen sin depender de un proveedor. La matriz se ampliará cuando se aprueben reglas de dominio y aparezcan nuevos flujos.

## Referencias y alcance

- [Issue #12 · F1-04](https://github.com/emarinba/cromify/issues/12).
- [Instrucciones permanentes del proyecto](../../.github/copilot-instructions.md).
- [Plan de Fase 1](../plan-construccion/fase-1-preparacion-y-decisiones.md).
- [Alcance funcional V1 aprobado](03-alcance-v1-candidata.md).
- [Flujos iniciales y criterios UX/UI](04-flujos-y-sistema-ux-ui.md).
- [Arquitectura propuesta y modelo conceptual base](05-arquitectura-y-modelo-conceptual.md).

La estrategia cubre la SPA Angular con componentes standalone, Router y Signals; las zonas públicas, privadas y de administración; el despliegue inicial en Vercel; y las capacidades incluidas en V1: cuenta, catálogo mantenible y selección de álbum, colecciones y cromos, faltantes/repetidos, enlaces compartidos y comparación informativa. No incorpora pruebas de funciones fuera del alcance, PWA/offline, búsqueda global, IA ni migración histórica.

## Principios de verificación

1. **Cada criterio aprobado tiene evidencia:** vincular criterio de aceptación → escenario → nivel de prueba → resultado esperado. No basta con compilar.
2. **Probar primero lo más barato que dé confianza:** lógica pura en unitarias; comportamiento visible en componentes; integración donde intervengan servicios o permisos; E2E solo para recorridos esenciales completos.
3. **Probar también lo que debe rechazarse:** intentos anónimos o no autorizados contra datos privados y operaciones administrativas, no solo el camino correcto de la interfaz.
4. **Separar pruebas automatizadas de juicio manual:** automatizar casos repetibles y deterministas; revisar manualmente usabilidad, accesibilidad y apariencia en los tamaños de pantalla acordados.
5. **No convertir incógnitas en resultados esperados:** si falta una regla de cantidad, privacidad o autorización, registrar el caso bloqueado hasta aprobarla.
6. **Aislar los datos:** usar cuentas y datos sintéticos en entornos no productivos; ninguna prueba de esta estrategia requiere acceso a datos o servicios productivos.
7. **No fijar cobertura porcentual ni umbrales inventados:** valorar cobertura por riesgo y trazabilidad de criterios. Acordar objetivos medibles cuando exista una arquitectura y una forma repetible de medir.

## Niveles de prueba

| Nivel | Qué verifica | Casos adecuados en Cromify | Criterio de uso |
|---|---|---|---|
| **Unitarias** | Una unidad de lógica aislada, con dependencias sustituidas. | Derivación de faltantes/repetidos desde cantidades; comparación de dos conjuntos de cromos; validación y normalización de datos; reglas de navegación derivadas de estado. Solo después de que las reglas funcionales estén aprobadas. | Rápidas, deterministas y enfocadas en resultados y límites; no acoplarlas a detalles privados de implementación. |
| **Componentes** | Componente standalone y su interacción con entradas, acciones y estado visible, usando dependencias controladas. | Formularios de acceso y catálogo; controles de estado de cromo; vistas vacías, carga, error y éxito; enlace público; resultado de comparación; foco, teclado y etiquetas observables. | Cubrir interacciones y estados accesibles sin requerir backend real. Probar resultados de Signals desde la perspectiva del usuario, no la implementación interna de Signals. |
| **Integración** | Colaboración de varias unidades y la frontera con navegación, identidad, persistencia o autorización. | Servicios de funcionalidad y adaptador de datos; rutas públicas/privadas; consultas de colección; reglas de acceso de lectura/escritura; lectura limitada por enlace; cambios de catálogo sin alteración de registros personales. | Ejecutar con dependencias reales en un entorno de prueba aislado cuando la arquitectura esté aprobada. Para Supabase, incluir pruebas de autorización/RLS si se selecciona; no definir políticas en B-15. |
| **Extremo a extremo (E2E)** | Recorrido completo desde navegador por las pantallas y servicios de prueba acordados. | Acceso → seleccionar álbum → crear/actualizar colección → consultar faltantes/repetidos; compartir y abrir un enlace público; comparación elegible; administración de catálogo con rol autorizado. | Mantener una suite pequeña de recorridos de alto riesgo; evitar repetir a nivel E2E cada regla ya cubierta en unitarias o componentes. Ejecutar contra entornos de prueba/preview, nunca producción. |

Las pruebas manuales complementan todos los niveles: recorrido UX de los prototipos, responsive en móvil/escritorio, teclado/foco, contraste, etiquetas y revisión de estados. Las pruebas automatizadas no demuestran por sí solas la calidad visual ni conformidad completa de accesibilidad.

## Matriz inicial de cobertura

`P0` indica riesgo esencial o de privacidad que bloquea aceptar el flujo afectado. `P1` indica comprobación de calidad importante que se incorpora junto con el flujo. Estas etiquetas priorizan la verificación, no añaden funcionalidades.

| Prioridad / área | Escenarios que deben verificarse | Automatización recomendada | Revisión manual / resultado observable |
|---|---|---|---|
| **P0 · Acceso y sesión** | Acceso y salida válidos; registro/recuperación según el método aprobado; estados de validación, carga y error; acceso a una ruta privada sin sesión. | Componentes para formularios y estados; integración para sesión/ruta; recorrido E2E de acceso y salida cuando el proveedor esté elegido. | Recorrer teclado y móvil; confirmar que no se muestra éxito antes de confirmar la respuesta. Método, proveedor y errores específicos siguen pendientes. |
| **P0 · Catálogo y selección** | Catálogo con álbum disponible; catálogo vacío; error de consulta; selección confirmada; fallo de selección sin crear/mostrar una colección como válida. | Unitarias para reglas aprobadas; componentes para lista/estados; integración para consulta/creación; E2E de añadir un álbum. | Revisar legibilidad de identificación del álbum, confirmación y retorno al contexto. No exigir descubrimiento avanzado ni búsqueda global. |
| **P0 · Colección y cromos** | Actualización autorizada de registros propios; rechazo de cambios de otra persona; estado y cantidades coherentes según reglas aprobadas; error de escritura no presentado como éxito. | Unitarias de reglas; componentes de control/lista; integración de autorización y persistencia; E2E de actualización sobre fixture aislada. | Comprobar que la interacción conserva contexto y que los mensajes corresponden al resultado. Los casos exactos de transición quedan bloqueados hasta aprobar estados/cantidades. |
| **P0 · Faltantes y repetidos** | Listas calculadas a partir de datos controlados; resultados con cero, una y varias copias si esas reglas se aprueban; lista vacía diferenciada de error o carga incompleta. | Unitarias para derivaciones; componentes para listas/estados; integración para consultas. | Validar etiquetas, identidad del álbum y lectura de cantidades. No definir la semántica de cantidad desde la prueba. |
| **P0 · Compartir y privacidad** | Enlace anónimo de colección pública devuelve solo su alcance; colección privada no queda accesible públicamente; cambiar privacidad respeta la regla aprobada; no se exponen datos personales ni otras colecciones. | Integración para permisos y superficie de datos; pruebas negativas de acceso; E2E de apertura anónima y rechazo privado. | Recorrer cambio de privacidad, copia y lectura del enlace. Retención, revocación y caché se prueban cuando se decidan. |
| **P0 · Comparación** | Solo comparar cuentas/colecciones habilitadas; mismo álbum y cromos con identidad coincidente; coincidencias en ambos sentidos, en un solo sentido y ninguna; consulta no modifica registros. | Unitarias para dos direcciones y cantidades aprobadas; integración para autorización/lectura; E2E de un caso elegible y uno no autorizado cuando las reglas estén definidas. | Comprobar que se distinguen claramente A→B y B→A y que el resultado no parece una transacción. La identificación de la contraparte y su autorización son bloqueos previos. |
| **P0 · Administración del catálogo** | Rol autorizado puede realizar operaciones manuales aprobadas; usuario sin autorización no puede leer/escribir funciones administrativas; datos inválidos se rechazan; corrección/edición no sobrescribe estados personales. | Componentes de formularios; integración para permisos, validación e integridad; E2E de alta/edición y acceso denegado en entorno aislado. | Revisar validación, confirmación, recuperación del formulario ante error y claridad de resultado. Roles, campos y ciclo de publicación deben aprobarse primero. |
| **P1 · Errores y recuperación** | Fallos de red/servicio y respuestas inválidas se presentan como error; reintento conserva contexto cuando sea seguro; no convertir error en cero, vacío o guardado aparente. | Unitarias para transformación de errores; componentes para estados; integración para fallos controlados. | Forzar o simular fallos representativos y confirmar que el usuario sabe si la operación se completó. |
| **P1 · Responsive y accesibilidad** | Navegación pública, colecciones, listas, compartir, comparar y administración utilizables en vistas móvil/escritorio; controles con nombre, foco y orden operable. | Componentes para atributos/estados y regresiones estructurales que la herramienta elegida permita. | Revisión manual de móvil, escritorio y ancho intermedio; teclado/foco, contraste, etiquetas y tecnologías de asistencia según criterio aprobado. WCAG 2.2 AA aparece como objetivo propuesto en B-02, pendiente de confirmación; no declarar conformidad sin evaluación. |
| **P1 · Rendimiento y operación** | Medir recorridos representativos de consulta/escritura y carga del catálogo en entorno controlado; confirmar que errores de servicio son visibles. | Automatizar mediciones repetibles después de acordar entorno, muestras y método; comprobar estados y errores con pruebas de integración. | Registrar condiciones y resultado observado. Objetivos, umbrales, carga y recuperación no se inventan en B-15; coordinar con B-03/B-17/B-18. |

### Casos transversales de regresión

- Permisos se verifican en el backend además de comprobar que la UI oculta o muestra controles correctamente.
- El estado privado de una colección no se filtra en listados públicos, comparación no autorizada, errores ni resultados parciales.
- Los cromos referenciados por colecciones mantienen su identidad cuando se corrige información del catálogo; el cambio no reescribe datos personales.
- Cada acción de escritura tiene un resultado comprobable: éxito confirmado, rechazo visible o error recuperable; nunca un fallback con apariencia de éxito.
- La navegación pública, privada y administrativa conserva el contexto correcto al recargar o usar retroceso, según las reglas de sesión aprobadas.

## Progresión y puertas de calidad

| Etapa | Antes de aceptar / comenzar | Qué no se exige en esta etapa |
|---|---|---|
| **G0 · Antes de B-04** | Estrategia y matriz revisadas por el propietario; relación de criterios V1 y riesgos críticos; separación de pruebas automáticas/manuales; decisión de B-03 aprobada o bloqueos explícitos para componentes dependientes; plan de datos y entornos de prueba sin producción. | No requiere suite completa, CI configurada, umbral de cobertura ni selección de herramienta no aprobada. |
| **G1 · Preparación de base en B-04** | Acordar herramientas tras B-03. Para aceptar la base, debe poder ejecutarse un conjunto mínimo y documentado de comprobaciones del proyecto (análisis/lint si se adopta, chequeo de tipos, build y pruebas iniciales de la aplicación/componentes); revisar rutas públicas/privadas básicas en un entorno aislado. | No bloquea B-04 exigir toda la automatización E2E o todas las pruebas de dominio antes de que exista la aplicación base. |
| **G2 · Desarrollo de capacidades** | Cada tarea funcional añade verificaciones de su criterio y riesgo; automatiza lógica y estados repetibles en el nivel más bajo adecuado; integra autorización y datos en entorno de prueba; recorre manualmente UX/responsive/accesibilidad pertinente. | No se posponen permisos, pruebas negativas o estados de error hasta una auditoría final. |
| **G3 · Revisión de candidata V1** | Recorrer flujos P0 completos en el entorno de release/preview con datos sintéticos; verificar accesos permitidos y denegados, listas compartidas, comparación y administración; revisar responsive, accesibilidad, errores y regresiones; documentar fallos abiertos y decisión de aceptación. | No se afirma que la candidata esté lista por compilar ni se usan datos de producción para probar. |

La existencia de un bloqueo de B-03 (por ejemplo backend o permisos sin decisión) impide implementar y probar de forma representativa la integración afectada; no invalida las pruebas unitarias o de componentes que puedan definirse sin ese proveedor.

## Mantenimiento de la estrategia y flujo por cambio

Para cada cambio futuro:

1. Relacionar el cambio con el criterio de aceptación y el riesgo que cubre; actualizar la matriz cuando aparezca o cambie un flujo.
2. Identificar caminos válidos, inválidos y condiciones de acceso; acordar las reglas de producto antes de fijar resultados esperados.
3. Elegir el nivel más bajo que pruebe el comportamiento, y añadir integración o E2E cuando el riesgo atraviese capas o permisos.
4. Ejecutar las comprobaciones pertinentes al cambio y la regresión del flujo afectado; no declarar éxito si alguna falla.
5. Para un defecto corregido, añadir primero una reproducción determinista en el nivel apropiado, de modo que evite su regresión.
6. Registrar resultados manuales de prototipos/dispositivos y defectos pendientes con su impacto; no ocultar una incidencia como estado vacío.

La suite automatizada debe permanecer determinista y rápida para los cambios habituales. E2E debe cubrir pocos recorridos de alto valor y usar datos controlados, no pausas temporizadas frágiles. Un objetivo de cobertura porcentual no sustituye la trazabilidad requisito-riesgo-prueba.

### Datos y entornos de prueba

- Crear fixtures sintéticas que representen, como mínimo, una persona anónima, dos coleccionistas elegibles/no elegibles y una cuenta con permisos administrativos; el modelo final de roles debe aprobarse antes de fijar identidades.
- Incluir álbumes, secciones, categorías y cromos controlados, junto con colecciones pública/privada y cantidades que cubran las reglas aprobadas.
- Mantener fixtures repetibles y reiniciables en entorno aislado; nunca utilizar datos reales de usuarios ni secretos de producción.
- Las pruebas unitarias y de componentes no deben depender de servicios externos. La integración usa un backend local/de prueba o equivalente que se determine tras B-03; E2E usa una preview/entorno aislado.
- La estrategia no configura ni accede a Vercel, Supabase u otros servicios en B-15.

## Herramientas, decisiones y pendientes

| Decisión o pendiente | Tratamiento en B-15 |
|---|---|
| Framework/runner unitario, de componentes y navegador; simulación de backend; integración con CI. | No seleccionar herramientas todavía. Evaluarlas después de B-03 con compatibilidad Angular, arquitectura aprobada, facilidad de uso, velocidad, estabilidad y coste operativo. |
| Backend, autenticación, permisos y si se usará RLS. | Mantener los casos descritos sin proveedor. Tras aprobar B-03, adaptar integración y pruebas de autorización; RLS solo aplica si se elige Supabase y requiere políticas aprobadas aparte. |
| Estados, transiciones, cantidades, ausencia de registro, repetidos y progreso. | Pendientes de producto antes de escribir resultados esperados para B-07. Preparar el esquema de escenarios, no inferir fórmulas. |
| Roles, asignación administrativa y permisos por operación. | Pendientes antes de probar autorización final de B-08. Mantener pruebas positivas y negativas planeadas. |
| Privacidad por defecto, enlaces, caducidad/revocación y autorización/consentimiento para comparar. | Pendientes antes de cerrar las pruebas de B-10. No tratar enlace público como permiso implícito para una colección privada o comparación. |
| Objetivos de rendimiento, navegadores/dispositivos objetivo y umbral de accesibilidad. | Acordar escenarios y medición con B-03/B-16/B-18. No inventar cifras ni afirmar WCAG sin evaluación. |
| Recuperación, monitorización y copias. | Coordinar verificaciones operativas con B-17; B-15 no ensaya restauraciones ni configura servicios. |

## Criterios verificables de cierre de B-15

B-15 puede presentarse al propietario para aprobación cuando:

1. La matriz enlaza los flujos críticos y requisitos de calidad de V1 con riesgos, niveles de verificación, método automático/manual y resultado observable.
2. Están incluidos acceso/sesión, selección de álbum, colección/cromos, faltantes/repetidos, enlaces públicos/privados, comparación y administración manual.
3. Hay verificaciones negativas de privacidad/autorización además de recorridos visuales exitosos.
4. Los niveles unitario, componente, integración y E2E tienen límites y usos distintos, con E2E reservado a recorridos críticos.
5. Se distinguen las condiciones mínimas de entrada a B-04 de la automatización progresiva, y las decisiones técnicas dependientes de B-03 están señaladas sin selección tácita.
6. La estrategia incluye responsive, accesibilidad, rendimiento, manejo visible de errores y regresiones sin imponer objetivos cuantitativos no aprobados.
7. Los datos/entornos previstos están aislados y no dependen de datos productivos.
8. El propietario revisa y aprueba la estrategia inicial. B-15 define la estrategia; las herramientas, su implementación y el mantenimiento de pruebas se incorporan a B-04 y a los trabajos funcionales correspondientes.

Este documento no ejecuta pruebas de aplicación, no modifica código o infraestructura y no cierra por sí mismo la Issue #12.
