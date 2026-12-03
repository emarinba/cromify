# Cromify · Alcance funcional de la primera versión publicable candidata

## Estado y propósito

**Este alcance está pendiente de aprobación; no autoriza a implementar ni publicar.** Define un límite funcional candidato para orientar las decisiones posteriores de UX, arquitectura y modelo de datos. «Primera versión publicable candidata» identifica el producto que se propone preparar para una publicación inicial; no significa que la publicación esté aprobada.

La [Issue #9](https://github.com/emarinba/cromify/issues/9) y el propietario establecen la visión y el backlog como documentos de referencia aprobados. Esa aprobación no implica que cada propuesta funcional que contienen esté aprobada para la primera versión publicable. Este documento concreta las inclusiones y exclusiones candidatas de esa versión y sigue pendiente de aprobación.

La aplicación histórica es una referencia funcional básica, no el producto que se deba reproducir ni migrar íntegramente. El alcance prioriza una experiencia nueva, sencilla y mobile-first, y una administración suficiente para mantener el producto.

## Fuentes y trazabilidad

- [Issue #9 · F1-01](https://github.com/emarinba/cromify/issues/9).
- [Visión de producto y propuestas](01-vision-y-propuestas.md) (aprobada como documento de referencia; las propuestas individuales no quedan por ello aprobadas para V1).
- [Backlog candidato](02-backlog-candidato.md) (aprobado como documento de referencia; sus propuestas y prioridades no quedan por ello aprobadas para V1).
- [Plan de Fase 1](../plan-construccion/fase-1-preparacion-y-decisiones.md), en particular las exclusiones y la relación de B-01 con las tareas posteriores.

Las referencias `P-xx` y `B-xx` identifican propuestas de producto y elementos del backlog aprobado como referencia; no son nuevas Issues ni decisiones automáticas de alcance V1.

## Límite funcional propuesto

La candidata V1 debe permitir que una persona cree y gestione una colección sobre álbumes que el equipo pueda mantener, consulte sus faltantes y repetidos, y comparta o compare listados con privacidad clara. Debe incluir administración manual segura del catálogo y una experiencia rediseñada para móvil y escritorio.

La capacidad esencial es **mantener el catálogo y seleccionar álbumes desde él para colecciones personales**. No requiere completar un catálogo público de descubrimiento avanzado, fichas extensas ni búsqueda global. El acceso a listados compartidos sí necesita una superficie pública limitada a los enlaces y datos que el propietario de una colección haya hecho públicos.

La propuesta no fija proveedores, esquemas, reglas de dominio aún no aprobadas, fechas ni orden de lanzamiento. Las capacidades esenciales son un conjunto candidato para validar, no una afirmación de que todas deban implementarse en un único incremento.

## Funcionalidades candidatas incluidas

| Capacidad | Alcance funcional candidato | Prioridad candidata y dependencias |
|---|---|---|
| Catálogo y selección de álbumes | Consultar los álbumes disponibles en el catálogo mantenido por Cromify y seleccionar uno para una colección personal. El catálogo debe poder ser mantenido manualmente por personal autorizado. La selección no depende de páginas de descubrimiento público avanzado. | Esencial. B-08 habilita la selección de B-07. Modelo conceptual base y permisos requieren decisión en B-03; diseño de flujos en B-02. |
| Administración manual del catálogo | Crear y editar manualmente álbumes, secciones/categorías y cromos, con numeraciones, portadas e imágenes dentro del modelo y las reglas que se aprueben. Incluir validación y confirmación de cambios, y restringir la administración a roles autorizados. | Esencial, limitada al catálogo. Depende de B-03, B-04 y controles de B-16; no requiere B-07 ni automatización avanzada. El alcance exacto de campos y roles queda pendiente. |
| Cuenta y sesión | Proporcionar los flujos de cuenta necesarios para que cada persona acceda a sus colecciones y salga de su sesión. Recuperación de acceso deberá quedar definida como parte de una experiencia de cuenta fiable. No se presupone un proveedor o método específico. | Esencial para colecciones privadas. B-05 depende de decisiones de B-03, la base de B-04, controles de B-16 y flujos de B-02. Proveedores, campos de perfil y reglas de recuperación están pendientes. |
| Colecciones personales y cromos | Crear una colección a partir de un álbum seleccionable y registrar qué cromos faltan, se tienen o son repetidos; consultar listados de faltantes y repetidos. La nueva interfaz puede rediseñar los flujos históricos. | Esencial. B-07 depende de cuenta, catálogo seleccionable de B-08, B-04 y controles de B-16. Las reglas de estados, cantidades, transiciones y totales deben aprobarse antes de implementar. |
| Compartir listados | Permitir que cada colección tenga privacidad pública o privada controlada por su propietario. Para una colección pública, proponer enlaces consultables anónimamente a la colección completa, sus faltantes, sus repetidos o la colección de un álbum concreto. Una colección privada no debe quedar accesible por enlaces públicos. Compartir listados no revela por defecto datos personales del propietario. | Esencial candidata según B-10. Depende de B-05, B-07, B-08 y B-16; no depende de B-06. La política y el comportamiento de enlaces deben revisarse en B-02/B-03. |
| Comparación informativa | Si dos personas registradas tienen el mismo álbum en sus colecciones, comparar los repetidos de una con los faltantes de la otra y viceversa. Mostrar coincidencias y cantidades disponibles por cada sentido, incluidos resultados en ambos sentidos, en uno solo o en ninguno. | Esencial candidata según B-10. Depende de colecciones, catálogo, identidad y permisos. Requiere aprobar las reglas de cantidades y la identidad del álbum que se compara. |
| Experiencia adaptable y sencilla | Diseñar recorridos prioritarios mobile-first para cuenta, selección de álbum, actualización de colección, consulta de faltantes/repetidos, administración manual y compartir/comparar. La experiencia debe contemplar estados de carga, vacío, error y confirmación, y adaptarse también a escritorio. | Esencial y transversal. B-02 acompaña estas capacidades; validación y controles se concretan en B-15/B-16. No implica una PWA ni funcionamiento sin conexión. |

La comparación es **exclusivamente informativa**: no incluye mensajería, chat, ofertas, negociación, aceptar o rechazar intercambios, ni modificar inventarios o estados de colección.

## Exclusiones de la candidata V1

| Capacidad excluida del requisito de lanzamiento | Motivo / referencia |
|---|---|
| Descubrimiento público avanzado, fichas completas, filtros y exploración extensa de álbumes | Complementario (P-01/B-06). No es requisito para mantener el catálogo ni seleccionar álbumes para colecciones. |
| Búsqueda global de álbumes, cromos o personas | Complementaria (P-12/B-20). La consulta necesaria para seleccionar un álbum no convierte la búsqueda global en requisito. |
| Catálogo avanzado de ediciones, variantes y metadatos ampliados | Complementario y pendiente (P-11/B-19). No incorporarlo al modelo sin una decisión explícita; si se vuelve necesario para identificar álbumes comparables, resolverlo antes del alcance afectado. |
| Contribuciones colaborativas, importación avanzada, procesamiento asistido por IA y publicación automatizada | Complementario (P-07/B-11). La administración manual básica debe funcionar sin ello. |
| Estadísticas ampliadas, comparativas y analítica administrativa | Complementarias (P-04/B-09/B-12). No confundir las listas de faltantes/repetidos necesarias con analítica o gamificación. |
| Comunidad, feed social, mensajería y gamificación | Futuras (P-06/P-08/B-13); no son necesarias para el trabajo cotidiano de coleccionar. |
| Integraciones, notificaciones y fuentes externas de catálogo | Futuras (P-09/B-14); evaluar cada una por separado si aparece una necesidad validada. |
| PWA, instalación, uso sin conexión o sincronización | Evaluación futura (P-13/B-21); mobile-first no implica estas capacidades. |
| Escaneo por cámara o códigos de barras | Investigación futura (P-14/B-22), sin reconocimiento como requisito. |
| Métricas ampliadas de crecimiento, rendimiento y costes | Complementarias (P-15/B-18); no establecer objetivos sin evidencia. Las necesidades operativas mínimas se concretarán por separado. |
| Estado histórico «cambiado» como estado de cromo o flujo de intercambio | No se conserva por defecto: la visión no confirma que represente un flujo transaccional válido. La comparación propuesta no cambia colecciones. |
| Migración automática de datos históricos, OAuth específico, sincronización en tiempo real o copia de la analítica histórica | No son requisitos aprobados. Su necesidad, viabilidad y tratamiento deben decidirse aparte; el inventario histórico es estático y no prueba el funcionamiento de esas capacidades. |
| Administración general de usuarios, analítica, configuración avanzada y automatización | Fuera del alcance mínimo de administración manual de catálogo; los permisos necesarios para proteger el catálogo sí son requisito, pero su matriz concreta está pendiente. |

Quedan igualmente fuera cualquier funcionalidad o comportamiento no descrito como incluido, salvo que el propietario lo apruebe expresamente. No se asume que una capacidad histórica deba migrarse por el mero hecho de existir.

## Disposición de las propuestas de producto

Las propuestas P-01 a P-15 proceden de documentos aprobados como referencias de producto. Las disposiciones de esta tabla son la propuesta específica de alcance V1 de este documento, pendiente de aprobación; no se debe confundir la aprobación de las fuentes con la aprobación de cada funcionalidad para V1.

| Propuesta | Disposición en esta candidata | Justificación |
|---|---|---|
| P-01 · Zona pública y descubrimiento | Parcial: solo acceso anónimo a listados que se compartan; descubrimiento avanzado excluido. | Separa compartir de explorar un catálogo públicamente. |
| P-02 · Usuarios, cuentas y perfiles | Incluir cuenta/sesión mínima; detalles de perfil y método de acceso pendientes. | Una cuenta sostiene las colecciones privadas y la comparación; no se aprueba una identidad pública ampliada. |
| P-03 · Colecciones y cromos | Incluir gestión de colecciones y consulta de faltantes/repetidos; reglas de estados y cantidades pendientes. | Es el núcleo de la experiencia. |
| P-04 · Progreso y estadísticas | Excluir estadísticas ampliadas; progreso adicional pendiente. | Las listas necesarias no justifican métricas nuevas ni cálculos sin reglas acordadas. |
| P-05 · Compartir y comparar | Incluir como capacidad candidata en los límites descritos arriba; revisión expresa requerida. | Está propuesto como esencial, con privacidad y comparación informativa. |
| P-06 · Comunidad y funciones sociales | Excluir. | Idea futura, sin necesidad validada para V1. |
| P-07 · Administración y operación del catálogo | Incluir administración manual básica; automatización y administración ampliada excluidas. | Hace posible mantener y ofrecer álbumes seleccionables sin complejidad prematura. |
| P-08 · Gamificación | Excluir. | Idea futura, no esencial. |
| P-09 · Integraciones y evolución futura | Excluir del lanzamiento; decidir integraciones individualmente en el futuro. | No hay integración concreta aprobada. |
| P-10 · Rediseño integral UX/UI | Incluir como requisito transversal mobile-first, sin copiar las pantallas antiguas. | La sencillez de uso es central para que las capacidades no sobrecarguen al coleccionista. |
| P-11 · Catálogo avanzado | Excluir ampliaciones; mantener pendiente la necesidad de ediciones/variantes. | La administración manual del catálogo básico no requiere estas extensiones. |
| P-12 · Búsqueda global | Excluir. | No es necesaria para seleccionar desde un catálogo mantenido. |
| P-13 · Mobile-first/PWA | Incluir diseño mobile-first adaptable; excluir PWA/offline. | La prioridad móvil está expresada; la PWA es una evaluación separada. |
| P-14 · Escaneo | Excluir. | Investigación futura, sin requisito de reconocimiento. |
| P-15 · Crecimiento y operación sostenible | No incluir analítica de crecimiento como función V1; los requisitos mínimos de seguridad, calidad y operación deben concretarse por las tareas correspondientes. | No se fijan métricas ni objetivos operativos sin decisiones y evidencia. |

## Funcionalidades históricas: disposición candidata

La descripción histórica de la visión es un inventario estático, no una prueba funcional ni una auditoría de datos. Las siguientes disposiciones son recomendaciones para revisión, no una decisión de migración.

| Capacidad histórica identificada | Disposición candidata | Motivo y límite |
|---|---|---|
| Registro, inicio/cierre de sesión y cuenta por email | Adaptar | Mantener la necesidad de cuenta, rediseñar y verificar los flujos; método y proveedor definitivos pendientes. |
| OAuth con Google | Pendiente | La configuración externa no fue verificada; no convertirla en requisito. |
| Perfil, nombre, apodo, avatar y progreso | Adaptar / pendiente | No conservar automáticamente campos o visibilidad; decidir qué perfil necesita la experiencia. Progreso ampliado queda fuera. |
| Álbumes y colecciones personales | Adaptar | Conservar la finalidad de asociar álbumes a una colección, con selección desde el catálogo que se mantenga. |
| Estados «falta», «tengo» y repetidos | Adaptar | Son conceptos candidatos para V1; redefinir comportamiento y cantidades antes de construir. |
| Estado «cambiado» | Descartar como estado asumido | No implica por sí mismo un intercambio entre usuarios; la comparación propuesta es informativa. |
| Filtros, agrupaciones y listados | Adaptar selectivamente | Incluir listados útiles de faltantes/repetidos; no reproducir todos los filtros o agrupaciones sin validación. |
| Administración de álbumes, categorías y cromos | Adaptar | Incluir mantenimiento manual básico sujeto a autorización, validación e historial que se decidan. |
| Importación imperfecta y analítica administrativa discordante | Reemplazar o excluir | No migrar su comportamiento; automatización y analítica ampliada son complementarias. |
| Porcentajes y estadísticas de colección/perfil | Excluir o pendiente | No definir progreso hasta acordar fórmulas, cantidades y privacidad. |
| Realtime y servicios históricos | Pendiente / excluir como requisito | La propuesta histórica no justifica servicios concretos ni elección de backend. |
| Navegación y pantallas históricas | Reemplazar | Rediseñar flujos e interfaz; la referencia antigua no fija la UX de la nueva aplicación. |

## Prioridad candidata y dependencias

La visión y el backlog clasifican como esenciales, en conjunto, B-01 a B-05, B-07, B-08, B-10 y B-15 a B-17; complementarias, B-06, B-09, B-11, B-12 y B-18 a B-20; y futuras, B-13, B-14 y B-21 a B-22. Esa clasificación es candidata, no un orden aprobado ni una afirmación de que todas las tareas esenciales se entreguen en un solo lanzamiento. Esta propuesta no ordena entre sí las capacidades esenciales.

Dependencias funcionales relevantes para planificar:

1. **B-01 (este alcance)** debe aprobar el límite y registrar sus decisiones abiertas.
2. **B-02** define los flujos y la arquitectura de información para las capacidades aprobadas; acompaña el desarrollo, no solo el lanzamiento.
3. **B-03** requiere decidir arquitectura, autorización/privacidad y modelo conceptual base antes de implementación. Supabase sigue siendo una propuesta, no una decisión.
4. **B-15** acuerda estrategia inicial y matriz de verificación para flujos críticos antes de B-04.
5. **B-04** prepara la aplicación después de las decisiones técnicas y la estrategia inicial de pruebas.
6. **B-08** permite mantener el catálogo manual; **B-07** depende del catálogo/álbumes seleccionables además de cuenta, base de aplicación y controles.
7. **B-10** depende de identidad, colecciones, catálogo y controles de acceso. No depende de completar **B-06**.
8. **B-16/B-17** aportan controles y operación/recuperación pertinentes a considerar para aceptar la candidata; el alcance de su implementación corresponde a sus tareas, no se define aquí.
9. **B-19** solo precedería a capacidades que necesiten distinción de ediciones/variantes; esa necesidad debe decidirse antes de incluirlas. No se añade el catálogo avanzado por defecto.

Estas relaciones no autorizan iniciar ninguna Issue o fase siguiente.

## Decisiones pendientes

| Decisión pendiente | Responsable / referencia | No asumir mientras siga abierta |
|---|---|---|
| Aprobar o ajustar el alcance V1 propuesto en este documento. | Propietario; revisión de este B-01. | La aprobación de la visión y el backlog como referencias no aprueba automáticamente sus propuestas funcionales para V1. |
| Segmento prioritario, escenarios de uso y señales de éxito de V1. | Propietario; alimentar B-02 y refinamiento de tareas funcionales. | Inferir usuarios o umbrales de éxito. |
| Métodos de acceso, recuperación, campos del perfil y visibilidad. | B-03 para arquitectura/seguridad; alcance funcional para aprobación del propietario y posterior B-05. | Seleccionar proveedor, OAuth, campos o exposición de perfil. |
| Estados permitidos, transiciones, cantidades de repetidos, totales y cálculo de progreso. | Propietario; especificar antes de B-07; criterios de prueba en B-15. | Interpretar cantidades o el estado «cambiado» como reglas aprobadas. |
| Roles, permisos, aprobaciones e historial para la administración del catálogo. | B-03 y propietario; controles funcionales posteriores de B-08/B-16. | Dar privilegios por defecto o definir un rol administrativo concreto. |
| Detalles de privacidad pública/privada, enlaces, revocación y datos visibles. | Propietario y B-03; recorridos UX en B-02; verificar para B-10. | Exponer perfil/datos personales o fijar mecanismos de enlace. |
| Condiciones exactas para que dos álbumes sean comparables y significado de cantidades disponibles en cada sentido. | Propietario; modelo base en B-03 y reglas para B-10. | Añadir ediciones/variantes o inferir una identidad de álbum no decidida. |
| Entidades, campos, fuentes, derechos de imágenes y necesidades de migración del catálogo. | B-03 para modelo base; B-19 solo si se aprueban extensiones. | Añadir campos avanzados, proveedor o migrar datos históricos. |
| Pruebas y verificaciones para flujos críticos; requisitos mínimos de operación y recuperación. | B-15; decisiones de arquitectura/operación en B-03. | Imponer herramientas, métricas o umbrales no acordados. |

Si una respuesta cambia el conjunto de funcionalidades o el límite público/privado, actualizar esta propuesta antes de convertirla en alcance aprobado. Las decisiones de backend, arquitectura, modelo de datos y estrategia de pruebas corresponden a B-03/B-15 y no se resuelven en B-01.

## Criterios verificables de cierre del alcance

El documento podrá considerarse completo para revisión de B-01 cuando:

1. El propietario apruebe este alcance V1 o lo devuelva con observaciones concretas; se reconoce que la visión y el backlog están aprobados como documentos de referencia.
2. Todas las propuestas P-01 a P-15 tienen disposición explícita —incluida, excluida o pendiente— y justificación; queda claro que la aprobación de los documentos de referencia no aprueba automáticamente cada propuesta para V1.
3. Las capacidades históricas identificadas tienen disposición y motivo, incluyendo expresamente que no se presupone migración total y que el inventario disponible es estático.
4. Catálogo mantenible y selección de álbumes quedan distinguidos de descubrimiento público avanzado y búsqueda global.
5. Las inclusiones, exclusiones, prioridades candidatas y dependencias funcionales están descritas, y se indica que no constituyen un orden o autorización de implementación.
6. Estados/cantidades, roles, privacidad/enlaces, identidad de álbum y comparación aparecen como decisiones pendientes cuando no existe una regla aprobada.
7. Las capacidades complementarias y futuras no se convierten en requisitos del lanzamiento por defecto.
8. Las preguntas asignables a B-02, B-03 y B-15 están identificadas para que esas tareas las resuelvan dentro de sus respectivos alcances, sin duplicar decisiones en este documento.

La aprobación del alcance es una decisión de producto, no autorización para construir, cambiar arquitectura, acceder a servicios, modificar datos, hacer merge ni publicar.
