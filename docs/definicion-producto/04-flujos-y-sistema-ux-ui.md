# Cromify · Flujos iniciales y criterios UX/UI mobile-first

## Estado y propósito

Documento de definición inicial de **F1-02 / B-02**, para revisión del propietario. Traduce el alcance aprobado de V1 a recorridos, estructura de navegación y criterios UX/UI que orienten los prototipos y la futura implementación. No es un diseño visual final, una especificación de cada componente ni autorización para programar.

El trabajo UX/UI es transversal: estos flujos y criterios deben revisarse cuando se diseñen e implementen las pantallas posteriores, no se consideran terminados al cerrar esta definición inicial.

## Fuentes y límites

- [Issue #10 · F1-02](https://github.com/emarinba/cromify/issues/10).
- [Instrucciones permanentes del proyecto](../../.github/copilot-instructions.md).
- [Plan de Fase 1](../plan-construccion/fase-1-preparacion-y-decisiones.md).
- [Visión de producto y propuestas](01-vision-y-propuestas.md), referencia aprobada.
- [Backlog candidato](02-backlog-candidato.md), referencia aprobada.
- [Alcance funcional V1 aprobado](03-alcance-v1-candidata.md).

Se contemplan solo las capacidades incluidas en V1: cuenta y sesión; consulta y selección de álbumes desde el catálogo mantenible; colecciones y cromos; faltantes y repetidos; compartir y comparar de forma informativa; administración manual del catálogo. No se añaden descubrimiento público avanzado, búsqueda global, IA, PWA/offline, comunidad ni intercambio transaccional.

El frontend aprobado es Angular moderno con TypeScript, la aplicación contempla zonas públicas y privadas y Vercel es la plataforma inicial. Este documento no selecciona bibliotecas UI, backend, proveedor de identidad, esquema de navegación técnico ni rutas URL.

## Modelo de experiencia

1. **Coleccionar primero:** la navegación cotidiana conduce a las colecciones, sus álbumes y sus listados de faltantes/repetidos.
2. **Una acción principal por contexto:** priorizar la siguiente tarea habitual y evitar presentar opciones administrativas o futuras en la experiencia del coleccionista.
3. **Móvil como punto de partida:** resolver primero lectura, controles y navegación en una pantalla estrecha; ampliar el espacio de trabajo en escritorio sin cambiar la lógica del recorrido.
4. **Público y privado distinguibles:** los enlaces compartidos se pueden leer sin cuenta solo si la colección es pública. Las colecciones privadas y las acciones personales requieren los permisos correspondientes.
5. **Administración separada:** las herramientas manuales del catálogo viven en una zona diferenciada y no se mezclan con la navegación de colección cotidiana.
6. **Reglas pendientes no se simulan:** mostrar estados y cantidades según reglas aprobadas; si una decisión de producto o de acceso falta, señalar el bloqueo, no inferir un resultado.

## Recorridos principales

Los pasos y salidas siguientes son mapas revisables. Los textos, campos y comportamientos sujetos a decisiones de producto se indican como pendientes en la última sección.

### UX-01 · Acceder, crear cuenta, recuperar acceso y salir

**Entrada:** una persona abre Cromify o intenta continuar una acción privada.

1. Mostrar acceso y ofrecer las alternativas de crear cuenta o recuperar acceso que se aprueben.
2. Pedir únicamente los datos definidos para el método de acceso elegido; indicar campos obligatorios y errores junto al campo correspondiente.
3. Mientras se procesa la solicitud, conservar el contexto y señalar que está en curso.
4. Si el acceso termina correctamente, llevar a la vista de colecciones; si la persona venía de una acción privada, retomar ese contexto cuando las reglas de sesión y navegación lo permitan.
5. Si hay un error, mantener los datos no sensibles que sea seguro conservar, explicar qué puede hacer la persona y permitir reintentar o recuperar acceso.
6. Desde la zona de cuenta, permitir salir con una confirmación o resultado visible; al completar, mostrar la zona pública o de acceso.

**Resultado esperado:** la persona entiende si ha accedido, si necesita corregir algo o si su sesión terminó. No se muestra una cuenta como creada o autenticada hasta recibir confirmación.

**Pantallas / estados a representar:** acceso; registro; recuperación; envío en curso; validación; confirmación/error; cuenta y salida.

### UX-02 · Consultar y seleccionar un álbum para una colección

**Entrada:** la persona accede a «Añadir álbum» desde sus colecciones.

1. Mostrar el catálogo mantenible disponible para selección, con la información básica aprobada que permita reconocer cada álbum.
2. La persona abre un álbum y revisa su identificación antes de seleccionarlo.
3. Confirma la selección para asociar el álbum a su colección.
4. Mostrar el resultado y entrar en la colección o volver al listado de colecciones con el álbum incorporado.
5. Si el catálogo está vacío, diferenciar esa condición de un error y explicar que aún no hay álbumes disponibles; no simular resultados.
6. Si la selección falla, explicar el fallo y ofrecer reintento sin comunicar que la colección se actualizó.

**Resultado esperado:** la persona puede comenzar una colección sin necesitar páginas públicas de descubrimiento avanzado. La búsqueda global, los filtros extensos y las fichas completas no forman parte del recorrido.

**Pantallas / estados a representar:** lista básica del catálogo; detalle/confirmación de selección; catálogo vacío; carga; fallo de consulta o selección.

### UX-03 · Gestionar la colección y actualizar cromos

**Entrada:** la persona abre una de sus colecciones.

1. Mostrar el nombre del álbum y las vistas principales: todos los cromos, faltantes y repetidos.
2. En la lista de cromos, presentar de forma legible el identificador/nombre aprobado y su estado actual.
3. La persona elige el estado o cantidad disponible para ese cromo mediante el control que se defina al aprobar las reglas de colección.
4. Confirmar visualmente el cambio solo cuando se haya guardado; si falla, conservar el contexto y comunicar que el estado anterior sigue vigente o que debe volver a consultarse.
5. Mantener la lectura de la lista estable después de una actualización para evitar que la persona pierda su posición.
6. Si no hay cromos cargados, distinguir una colección sin contenido de un fallo de carga.

**Resultado esperado:** el usuario puede actualizar «me falta», «lo tengo» o «repetido» según las reglas aprobadas, sin que la interfaz invente transiciones, cantidades o totales.

**Pantallas / estados a representar:** inicio de colección; lista de cromos; control de estado/cantidad; guardado; error de guardado; álbum sin cromos; carga.

### UX-04 · Consultar faltantes y repetidos

**Entrada:** desde la colección, la persona elige la vista de faltantes o la de repetidos.

1. Mostrar de forma inequívoca qué lista está consultando y a qué álbum/colección pertenece.
2. Presentar los cromos en una lista concisa; si una cantidad es pertinente, mostrarla solo conforme a la regla aprobada.
3. Permitir volver a la lista completa o cambiar entre faltantes y repetidos sin perder la colección activa.
4. Si la lista no contiene elementos, indicar el estado vacío con una explicación neutral; no confundirlo con una carga parcial o error.
5. Ofrecer acceso contextual a compartir esa lista si está dentro de las opciones aprobadas para enlaces públicos.

**Resultado esperado:** faltantes y repetidos se distinguen mediante texto y estructura, no solo por color o icono.

**Pantallas / estados a representar:** lista de faltantes; lista de repetidos; lista vacía; carga y error.

### UX-05 · Configurar privacidad y compartir un listado

**Entrada:** el propietario elige «Compartir» desde una colección.

1. Mostrar la privacidad actual de esa colección (pública o privada) y explicar qué implica para la lectura mediante enlace.
2. El propietario cambia la privacidad si corresponde y confirma la acción.
3. Una vez pública, ofrecer los tipos de listado incluidos en el alcance: colección completa, faltantes, repetidos o colección de un álbum concreto.
4. Mostrar el enlace resultante con una acción clara para copiarlo y una confirmación accesible al copiar.
5. Si el cambio de privacidad o la preparación del enlace falla, conservar el estado confirmado anterior, comunicar el error y ofrecer reintento.
6. Evitar presentar datos personales del propietario como parte del contenido compartido, salvo los campos cuya visibilidad se apruebe.

**Resultado esperado:** antes de compartir, la persona puede entender qué colección/lista expondrá y cuál es su privacidad. Los enlaces no hacen pública una colección por implicación ni por defecto.

**Pantallas / estados a representar:** configuración de privacidad; selección del tipo de lista; enlace listo/copiar; error; confirmación del cambio.

### UX-06 · Abrir un enlace público como visitante

**Entrada:** una persona abre un enlace compartido sin iniciar sesión.

1. Resolver el tipo de lista del enlace y mostrar el álbum y la lista autorizada, sin exigir cuenta para leer una colección pública.
2. Mantener visible el contexto de que se trata de un listado compartido y no de la colección personal del visitante.
3. Si el enlace no está disponible o el contenido no es accesible, mostrar una vista de indisponibilidad que no revele datos privados ni detalles innecesarios.
4. Ofrecer acceso/registro como opción separada, sin bloquear la lectura pública válida.

**Resultado esperado:** el visitante nunca confunde el listado de otra persona con datos propios; un enlace público no expone datos personales por defecto.

**Pantallas / estados a representar:** listado público; contenido no disponible; carga y error. Los textos y detalles de indisponibilidad dependen de la política de privacidad aprobada.

### UX-07 · Comparar colecciones («Comprobar cambios»)

**Entrada:** una persona autenticada inicia la comparación desde el contexto de un álbum de su colección.

1. Indicar que la comparación es posible solo cuando ambas personas registradas tienen ese mismo álbum en sus colecciones.
2. Identificar a la otra persona mediante el mecanismo que se apruebe; el flujo visual puede reservar este paso, pero no se presupone búsqueda pública de coleccionistas ni un método de invitación.
3. Antes de mostrar resultados, identificar claramente el álbum y diferenciar qué lista corresponde a cada persona.
4. Presentar dos direcciones: los repetidos propios que faltan a la otra persona y los repetidos de la otra que faltan al usuario.
5. Mostrar las coincidencias y cantidades disponibles por dirección según reglas aprobadas. Cubrir coincidencias en ambos sentidos, en un solo sentido y ninguna.
6. Si falta una condición necesaria o la comparación falla, mostrar una explicación y conservar claro el contexto; no presentar un resultado parcial como comparación válida.
7. Mantener la acción como informativa: no ofrecer enviar mensajes/ofertas, negociar ni modificar estados o cantidades.

**Resultado esperado:** ambas direcciones se entienden por separado, con sus cantidades, y no se confunden con una operación de intercambio.

**Pantallas / estados a representar:** inicio desde álbum; identificación del otro usuario (mecanismo pendiente); resultado bidireccional; sin coincidencias; condición no cumplida; carga/error.

### UX-08 · Administrar manualmente el catálogo

**Entrada:** una persona con autorización abre la zona de administración del catálogo.

1. Mostrar una lista diferenciada de álbumes administrables y una acción para crear o editar un álbum.
2. En el contexto de un álbum, permitir revisar y editar sus datos básicos, portada/imagen y secciones/categorías; dentro de estas, gestionar cromos, numeraciones e imágenes según el modelo aprobado.
3. Mostrar validación junto al campo con error y conservar los datos ingresados si la validación falla.
4. Antes de guardar, resumir la acción y solicitar confirmación cuando el cambio pueda afectar el catálogo compartido.
5. Tras guardar, indicar el resultado y volver al elemento editado o a la lista; si falla, dejar el formulario recuperable y no afirmar que se guardó.
6. Si no hay álbumes administrables, ofrecer la acción de crear solo a quien tenga autorización.

**Resultado esperado:** la administración manual puede mantener el catálogo sin IA, importación avanzada ni herramientas sociales; su navegación no se mezcla con la experiencia cotidiana del coleccionista.

**Pantallas / estados a representar:** lista administrativa; formulario de álbum; edición de secciones/categorías y cromos; validación; confirmación; guardado/error; catálogo vacío.

La comprobación de permisos debe ocurrir fuera de la interfaz según la arquitectura aprobada. La pantalla no debe ser la única barrera de una acción administrativa.

## Arquitectura de información y navegación

### Vistas públicas

- **Acceso / registro / recuperación:** flujos de identidad, separados del contenido de colecciones.
- **Listado compartido:** página pública de lectura limitada al tipo de enlace y a la privacidad aprobada.
- No se define una portada de descubrimiento, catálogo público extenso ni búsqueda global como parte de V1.

### Zona autenticada del coleccionista

| Nivel | Contenido |
|---|---|
| **Colecciones** | Lista de álbumes del usuario; estado vacío con acceso a seleccionar un álbum; entrada a cada colección. |
| **Catálogo / añadir álbum** | Consulta y selección del catálogo básico para iniciar una colección; no es una experiencia avanzada de descubrimiento. |
| **Colección** | Identificación del álbum; vistas «Cromos», «Faltantes» y «Repetidos»; acciones contextuales de «Compartir» y «Comparar». |
| **Cuenta** | Acceso a los controles de cuenta/sesión aprobados. Campos de perfil quedan sujetos a decisión de alcance. |

### Zona de administración

Se accede desde un punto separado de la navegación cotidiana, visible solo para roles autorizados según las decisiones de permisos. Sus niveles iniciales son: lista de álbumes → detalle/edición de álbum (incluidas portada/imagen) → secciones/categorías → cromos y numeraciones. No se añade en esta definición una administración de usuarios, analítica, configuración avanzada o publicación automatizada.

### Adaptación móvil y escritorio

| Contexto | Móvil | Escritorio |
|---|---|---|
| Coleccionista autenticado | Navegación primaria compacta de tres destinos: **Colecciones**, **Catálogo** y **Cuenta**. El detalle de colección conserva un encabezado con álbum y acceso local a cromos, faltantes y repetidos; compartir/comparar son acciones contextuales, no destinos primarios permanentes. | Navegación lateral persistente para los mismos destinos; contenido principal con más espacio para identificar el álbum y consultar/actualizar listas sin cambiar el orden del recorrido. |
| Visitante de enlace | Encabezado mínimo, contexto del listado y contenido legible en una columna; acceso a cuenta secundario. | Encabezado mínimo y lista centrada en el contenido compartido; no mostrar navegación privada como si la persona hubiera iniciado sesión. |
| Administración | Herramientas accesibles desde navegación separada; formularios y acciones en secuencia vertical, cómodos al tacto. | Zona administrativa diferenciada con navegación lateral propia y formularios/listas en el área de trabajo. |

La navegación conserva títulos, retroceso y contexto del álbum/colección al cambiar entre listas. En pantallas estrechas, las acciones secundarias pueden agruparse, pero las tareas principales no deben quedar ocultas ni depender de hover. Los prototipos deberán comprobar tamaños móvil y escritorio, además de un ancho intermedio para localizar quiebres.

## Criterios UX/UI transversales

### Jerarquía y sencillez

- Cada pantalla identifica claramente su sección, álbum/colección activa y acción principal.
- Priorizar colección, faltantes y repetidos; evitar mostrar opciones futuras o administrativas en tareas cotidianas.
- Usar etiquetas textuales concretas y consistentes para estados, privacidad y acciones; no depender de iconos sin nombre.
- Presentar primero la información necesaria para decidir y aplazar detalles no esenciales.
- No añadir paneles de estadísticas, porcentajes o contadores cuyo significado dependa de reglas aún no aprobadas.

### Interacción táctil y controles

- Diseñar controles táctiles con área cómoda y separación suficiente para evitar activaciones accidentales; como objetivo de prototipo, usar al menos 44 × 44 píxeles CSS cuando el espacio lo permita.
- Mantener la misma operación disponible con teclado y puntero; evitar acciones que dependan solo de gestos, arrastre o hover.
- Distinguir estado seleccionado, foco, desactivado y error de forma perceptible y no solo mediante color.
- En listas densas de cromos, proteger el contexto y el foco al actualizar un elemento.
- Deshabilitar visualmente una acción solo cuando la razón sea comprensible; si una condición impide continuar, explicarla.

### Estados de interfaz

| Estado | Criterio |
|---|---|
| **Carga** | Mostrar actividad en el contexto que espera la persona; mantener el encabezado/identidad del álbum y evitar presentar contenido anterior como actualizado. |
| **Vacío** | Indicar qué lista o catálogo está vacío y por qué puede serlo; ofrecer una acción pertinente cuando exista, diferenciándolo de una consulta fallida. |
| **Error** | Usar lenguaje claro, identificar si la acción no se completó y ofrecer reintento cuando tenga sentido. Preservar el contexto y los datos del formulario que puedan recuperarse de forma segura; no sustituir un error por una lista vacía o cero. |
| **Éxito** | Confirmar qué acción se completó y sobre qué colección/cromo/catálogo; el mensaje de éxito aparece solo tras confirmación real del resultado. |
| **Confirmación** | Explicar la consecuencia de la acción antes de ejecutarla, especialmente al cambiar privacidad o guardar un cambio del catálogo compartido. No introducir confirmaciones repetitivas para cada acción menor. |

### Accesibilidad

- Toda acción y campo tiene nombre/etiqueta comprensible; instrucciones y errores se asocian al control correspondiente.
- Orden de lectura y foco coincide con la secuencia del flujo; foco visible y retorno de foco predecible al cerrar un diálogo.
- El contraste de texto y controles se comprueba; estados no se comunican solo con color.
- Las listas y controles de estado son operables con teclado y tecnología de asistencia; los cambios importantes se anuncian sin mover inesperadamente el foco.
- El objetivo propuesto para revisión es WCAG 2.2 nivel AA; su adopción y la metodología de verificación deben coordinarse con el propietario y B-16. No declarar conformidad sin evaluación suficiente.

### Diseño responsive

- Empezar por una columna y las acciones principales en móvil; ampliar a paneles o columnas en escritorio solo cuando mejore la tarea.
- Mantener contenido, controles y textos sin recortes ni desplazamiento horizontal de página en anchos estrechos; las excepciones de listas densas deben ofrecer alternativa usable.
- Adaptar navegación, formularios y listas a móvil, tablet y escritorio sin eliminar una función incluida en V1.
- Comprobar orientación móvil, ampliación de texto y teclado virtual en formularios durante la revisión de prototipos.

## Decisiones pendientes y coordinación

| Pendiente | Responsable / dependencia | Límite para UX en F1-02 |
|---|---|---|
| Métodos de acceso, recuperación, persistencia de sesión y datos de cuenta. | B-03; implementación funcional posterior B-05. | Representar los pasos de acceso/recuperación sin fijar proveedor, campos o política de sesión. |
| Roles, autorización administrativa y límites de datos privados/públicos. | B-03; controles continuos B-16; catálogo B-08 y compartir/comparar B-10. | Separar estados de interfaz; no decidir roles ni confiar solo en ocultar opciones en UI. |
| Privacidad por colección, reglas de enlaces, revocación y contenido personal visible. | B-03 y propietario; aplicación posterior B-10. | Diseñar la explicación y estados; no fijar URLs, caducidad o mecanismo de revocación. |
| Estados de cromos, transiciones, cantidades, cálculos de faltantes/repetidos y totales. | Aprobación funcional antes de B-07; criterios de prueba en B-15; arquitectura/modelo en B-03. | Mostrar controles y estados de forma neutral hasta que existan reglas aprobadas; no definir fórmulas. |
| Identificación del álbum y del otro coleccionista para comparar; reglas exactas de cantidades por dirección. | B-03 para modelo/privacidad; propietario y posterior B-10. | Dejar visible el paso de selección/identificación como punto pendiente; no introducir búsqueda pública ni inventar invitaciones. |
| Campos, jerarquía e identidad del catálogo base; cuándo una edición/variante exige modelo avanzado. | B-03; extensiones opcionales B-19. | Usar entidades/campos aprobados cuando existan; no ampliar el catálogo para resolver incertidumbres sin decisión. |
| Validaciones y ciclo de edición/publicación del catálogo; historial de cambios. | Propietario, B-03 y posterior B-08. | Diseñar formularios y confirmación de cambios, sin asumir importación, publicación automatizada o reversión. |
| Umbrales de accesibilidad y comprobaciones de calidad. | Revisión de B-02, estrategia B-15 y controles B-16. | WCAG 2.2 AA se presenta como objetivo propuesto; no declarar conformidad antes de acordarlo y verificarlo. |

Las decisiones anteriores no bloquean la elaboración inicial de flujos. Si una decisión cambia la navegación o el comportamiento representado, actualizar este documento mediante revisión de B-02 antes de diseñar la pantalla afectada.

## Revisión y criterios verificables de B-02

El resultado inicial de B-02 estará listo para revisión cuando:

1. Los ocho recorridos de cuenta, selección de álbum, colección/cromos, faltantes, repetidos, compartir, lectura de enlace, comparación y administración manual indiquen entradas, pasos, resultados y estados principales.
2. Queden separados los enlaces públicos anónimos de las acciones privadas y de la comparación autenticada; compartir/comparar no proponen una transacción.
3. La estructura de navegación distingue coleccionista, visitante y administrador y describe su adaptación móvil y escritorio.
4. Los patrones documentan carga, vacío, error, éxito y confirmación, sin confundir error con ausencia de datos ni éxito antes de confirmar la operación.
5. Los criterios de sencillez, jerarquía, interacción táctil, teclado/foco, contraste, etiquetas y responsive son revisables en prototipos.
6. Las decisiones pendientes de B-03, B-15, B-16 y de las tareas funcionales posteriores están identificadas sin fijar reglas o proveedores.
7. El propietario revisa los flujos iniciales y queda acordada la forma de continuar la revisión UX/UI durante las fases posteriores.

La revisión puede hacerse recorriendo cada flujo con los escenarios incluidos, en prototipos para móvil y escritorio. Esta definición no sustituye pruebas funcionales de la aplicación ni selección de bibliotecas o arquitectura.
