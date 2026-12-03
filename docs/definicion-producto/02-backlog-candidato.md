# Cromify · Backlog candidato

## Estado y uso

Este backlog es una propuesta para debatir; **no son Issues creadas ni trabajo aprobado**. Los identificadores `B-xx` y `EP-xx` son locales a este documento. No se han creado Issues, Projects, Milestones ni Labels en GitHub.

Las clases indican el papel potencial de cada bloque, no prioridad ni compromiso:

- **Fundación:** definición o capacidad necesaria antes de construir una experiencia coherente.
- **Evolución:** capacidad candidata para incorporar después de disponer de la base.
- **Futuro:** idea que conviene conservar, pero que necesita análisis o validación adicional.

La complejidad es relativa (Baja, Media, Alta, Muy alta; se permiten rangos como Media-Alta), no una estimación de duración o coste. Las dependencias sugieren un orden lógico, no una hoja de ruta aprobada. Los criterios de aceptación son preliminares y deberán refinarse antes de crear Issues oficiales.

Cromify debe ser potente en administración y automatización, y extremadamente sencilla para el coleccionista. La prioridad de producto de abajo es **candidata y relativa**, no aprobación de alcance, versión, fecha ni orden de lanzamiento. Las categorías Fundación/Evolución/Futuro describen la madurez/dependencia del trabajo y se mantienen diferenciadas de esencial/complementaria/futura.

## Épicas candidatas

| Épica | Propósito |
|---|---|
| **EP-01 · Definición de producto y experiencia** | Decidir alcance candidato, evaluar funcionalidades históricas y diseñar los flujos e interfaz de la nueva Cromify. |
| **EP-02 · Fundamentos de plataforma e identidad** | Resolver decisiones técnicas pendientes, preparar la base de entrega y los flujos de cuenta y perfil aprobados. |
| **EP-03 · Descubrimiento y colecciones** | Habilitar la experiencia pública elegida y el seguimiento de colecciones/cromos que se decida migrar. |
| **EP-04 · Catálogo, administración y progreso** | Mantener el catálogo y operar usuarios/permisos de forma segura; ofrecer progreso según reglas acordadas. |
| **EP-05 · Compartir y comparar colecciones** | Compartir listados autorizados y comparar faltantes/repetidos con resultados solo informativos. |
| **EP-06 · Automatización e ideas futuras** | Evaluar automatización e integraciones de valor directo; mantener funciones sociales y gamificación fuera del foco esencial. |
| **EP-07 · Calidad, seguridad y fiabilidad** | Acompañar la construcción con pruebas, permisos seguros, accesibilidad, rendimiento y prevención continua de regresiones. |
| **EP-08 · Operación, crecimiento y escalabilidad** | Preparar observabilidad, recuperación, métricas, control de costes y evolución gradual de capacidad. |

### Prioridad de producto candidata

| Nivel | Tareas candidatas | Enfoque |
|---|---|---|
| **Esencial** | B-01 a B-05, B-07, B-08, B-10 y B-15 a B-17 | Coleccionar con sencillez en móvil; mantener el catálogo y consultar/seleccionar álbumes para colecciones personales; compartir y comparar listados; disponer de administración básica, controles de calidad y operación segura. |
| **Complementaria** | B-06, B-09, B-11, B-12 y B-18 a B-20 | Descubrimiento público avanzado, mejoras de progreso, catálogo colaborativo/avanzado, estadísticas, automatización, métricas y búsqueda global. |
| **Futura** | B-13, B-14, B-21 y B-22 | Ideas que requieren demostrar valor o viabilidad; no deben añadir complejidad cotidiana por defecto. |

El nivel es una sugerencia para debatir. No significa que todas las tareas esenciales deban formar parte de un mismo lanzamiento; el propietario debe aprobar el alcance.

## Fundación

### B-01 · Definir alcance inicial y decisión sobre funcionalidades existentes

- **Épica:** EP-01.
- **Objetivo:** convertir la visión en un alcance debatible, decidir qué problemas resolver en el primer incremento y evaluar las funcionalidades históricas sin asumir migración total.
- **Dependencias:** ninguna.
- **Subtareas candidatas:** clasificar cada grupo del inventario como conservar, adaptar, reemplazar, descartar o pendiente; acordar usuarios/escenarios prioritarios y exclusiones explícitas; decidir qué explorar sobre catálogo avanzado, búsqueda, experiencia móvil, PWA y escaneo.
- **Criterios preliminares:** cada grupo funcional tiene una disposición y justificación revisada por el propietario; se documentan supuestos, preguntas abiertas, límites y señales de éxito; no se implementa ni se convierte automáticamente todo lo existente en requisito.
- **Complejidad:** Media.

### B-02 · Diseñar arquitectura de información, flujos y sistema UX/UI

- **Épica:** EP-01.
- **Objetivo:** definir y acompañar durante toda la construcción una experiencia distinta de la aplicación histórica, coherente en zonas públicas y privadas y priorizada para móvil.
- **Dependencias:** B-01.
- **Subtareas candidatas:** mapear y prototipar recorridos; definir y mantener sistema visual y componentes; validar flujos con usuarios cuando sea posible; revisar pantallas implementadas en cada incremento y registrar ajustes; documentar necesidades móviles que alimenten la evaluación de PWA de B-21.
- **Criterios preliminares:** los flujos y estados de carga, vacío, éxito y error tienen prototipos revisables; el sistema visual y sus componentes se mantienen coherentes durante el desarrollo; las pantallas implementadas se revisan en móvil y escritorio y sus flujos se validan frente a los escenarios acordados; los criterios de accesibilidad y responsive son verificables y se corrigen hallazgos antes de dar por aceptada cada experiencia.
- **Complejidad:** Alta.

### B-03 · Resolver arquitectura y decisiones de plataforma pendientes

- **Épica:** EP-02.
- **Objetivo:** transformar la dirección conocida en decisiones técnicas aprobadas sin asumir que una propuesta está cerrada.
- **Dependencias:** B-01; coordinar requisitos de experiencia con B-02.
- **Subtareas candidatas:** documentar la propuesta de backend (Supabase) para decisión; definir límites de dominio y el modelo base de catálogo antes de implementarlo; definir autenticación/autorización, privacidad, entornos, operación, criterios de rendimiento y crecimiento, y criterios para servicios externos.
- **Criterios preliminares:** Angular + TypeScript y Vercel quedan reflejados como dirección ya aprobada; la elección de backend y el diseño de datos/permisos se registran como pendientes hasta aprobación expresa; el modelo base de álbumes, categorías, cromos y sus relaciones se documenta y aprueba antes de que B-06, B-07 o B-08 lo implementen; se documentan riesgos, alternativas consideradas y consecuencias operativas, incluidos costes y recuperación.
- **Complejidad:** Alta.

### B-04 · Preparar base de aplicación y entrega

- **Épica:** EP-02.
- **Objetivo:** establecer una base verificable de desarrollo y despliegue una vez acordadas la dirección técnica y la estrategia de pruebas inicial.
- **Dependencias:** B-03 y la definición inicial de estrategia de pruebas acordada en B-15. No necesita esperar a que se complete toda su automatización.
- **Criterios preliminares:** la aplicación puede compilar y ejecuta las comprobaciones acordadas; los entornos están separados; no se exponen secretos; existe un flujo de preview y los cambios de producción quedan protegidos por las autorizaciones del propietario; la base permite validar la experiencia mobile-first definida en B-02.
- **Complejidad:** Media-Alta.

### B-05 · Implementar cuenta, sesión y perfil dentro del alcance aprobado

- **Épica:** EP-02.
- **Objetivo:** ofrecer una experiencia de identidad fiable sin trasladar automáticamente las limitaciones del cliente histórico.
- **Dependencias:** B-03, B-04, B-16 y los flujos aprobados en B-02.
- **Criterios preliminares:** solo se implementan métodos de acceso y campos de perfil incluidos en B-01; acceso, salida, persistencia y recuperación tienen resultados verificables; las vistas privadas y acciones se protegen mediante controles autorizados fuera de la interfaz; se documentan errores y tratamiento de datos.
- **Complejidad:** Alta.

### B-06 · Desarrollar zona pública de descubrimiento de álbumes

- **Épica:** EP-03.
- **Prioridad candidata:** Complementaria.
- **Objetivo:** ofrecer la zona pública de descubrimiento de álbumes que se apruebe, con fichas, filtros y herramientas de exploración según el alcance decidido. No incluye como requisito la capacidad esencial de mantener el catálogo ni la consulta y selección de álbumes para colecciones personales; estas capacidades se cubren desde B-08 y B-07.
- **Dependencias:** B-01, B-02, B-03 (modelo base de catálogo), B-04, B-08 y B-16. B-19 debe preceder a cualquier ficha que use sus extensiones avanzadas aprobadas.
- **Criterios preliminares:** las páginas y campos públicos coinciden con la política de visibilidad aprobada; los visitantes pueden utilizar los recorridos de descubrimiento incluidos en alcance; el acceso a funciones privadas conduce a una transición clara sin filtrar datos de usuario. La consulta y selección de álbumes desde el catálogo para gestionar una colección no depende de completar este descubrimiento público.
- **Complejidad:** Alta.
- **Pendiente de decisión:** profundidad de la ficha de álbum, filtros, orden y si alguna acción requiere cuenta. El catálogo avanzado y la búsqueda global se refinan en B-19 y B-20. B-06 es trabajo complementario de descubrimiento público, no requisito para iniciar la gestión personal de colecciones de B-07.

### B-07 · Construir gestión personal de colecciones y cromos seleccionada

- **Épica:** EP-03.
- **Objetivo:** dar seguimiento a colecciones y cromos conforme a las reglas de producto acordadas.
- **Dependencias:** B-01, B-03 (modelo base de catálogo), B-04, B-05, B-08 (catálogo y álbumes seleccionables) y B-16. No depende de completar la zona pública ni el descubrimiento avanzado de B-06. B-19 debe preceder a cualquier función de colección que dependa de distinguir ediciones o variantes.
- **Subtareas candidatas:** acordar en la definición funcional las reglas de estado, transición y cantidad; implementar operaciones rápidas e intuitivas, especialmente mediante toques en móvil; cubrir consistencia, permisos, errores y recuperación frente a fallos.
- **Criterios preliminares:** el usuario puede marcar cada cromo como «lo tengo», «me falta» o «repetido» y gestionar cantidades según las reglas acordadas; antes de implementar se documentan las transiciones válidas, el cálculo de repetidos y su relación con cantidades, totales y progreso, sin presuponer reglas no aprobadas; estados, cantidades, totales y progreso son coherentes entre sí; los datos de otros usuarios no son accesibles y las operaciones incompletas no se presentan como exitosas. La selección de un álbum parte del catálogo de B-08 y no requiere completar las páginas públicas de B-06.
- **Complejidad:** Alta.

### B-08 · Proporcionar administración segura del catálogo aprobado

- **Épica:** EP-04.
- **Prioridad candidata:** Esencial.
- **Objetivo:** permitir mantener los álbumes, categorías y cromos que el producto decida soportar.
- **Dependencias:** B-01, B-03 (modelo base de catálogo), B-04 y B-16. No depende de B-07; la gestión del catálogo puede ser necesaria para habilitar las colecciones personales.
- **Criterios preliminares:** la zona administrativa incluye, según el alcance aprobado, gestión manual de álbumes, secciones, categorías, cromos, numeraciones, portadas e imágenes, además de usuarios, permisos y configuración; existe una matriz de roles y acciones, y ningún usuario obtiene permisos administrativos por defecto; la autorización se verifica fuera de la UI; entradas e importaciones se validan; los errores son visibles y los cambios revisables; B-19 precede a implementar extensiones avanzadas del catálogo. La administración manual básica funciona sin depender de la automatización avanzada de B-11.
- **Complejidad:** Alta.

### B-10 · Compartir colecciones y comprobar cambios

- **Épica:** EP-05.
- **Prioridad candidata:** Esencial.
- **Objetivo:** facilitar que coleccionistas compartan y comparen listados sin convertir Cromify en una plataforma de intercambios o mensajería.
- **Dependencias:** B-05, B-07, B-08 y B-16; B-19 antes de comparar datos cuya identidad dependa de ediciones o variantes. No requiere completar las páginas públicas ni el descubrimiento avanzado de B-06.
- **Criterios preliminares:** la privacidad pública o privada se configura individualmente para cada colección y el propietario puede cambiarla; no es una exposición global del perfil. Cualquier persona puede consultar, sin registrarse ni iniciar sesión, los enlaces de una colección pública: colección completa, faltantes, repetidos o colección de un álbum concreto. Las colecciones privadas no son accesibles mediante enlaces públicos y compartir listados no expone datos personales del propietario. **«Comprobar cambios»** está disponible solo si ambos usuarios están registrados y tienen ese mismo álbum en sus respectivas colecciones; compara repetidos de A con faltantes de B y repetidos de B con faltantes de A, muestra coincidencias y cantidades disponibles por cada sentido, y contempla coincidencias en ambos sentidos, en un solo sentido o ninguna. El resultado es exclusivamente informativo: no envía mensajes ni genera ofertas, negociaciones o confirmaciones; no permite aceptar ni rechazar intercambios; y no modifica inventarios, estados o cantidades. Se respetan siempre privacidad y permisos, y los listados privados no se exponen fuera del acceso concedido.
- **Complejidad:** Alta.

### B-15 · Definir estrategia de pruebas y prevención de regresiones

- **Épica:** EP-07.
- **Clase:** Fundación.
- **Objetivo:** acordar cómo verificar los criterios del producto y detectar regresiones durante la construcción, sin imponer herramientas antes de resolver la arquitectura.
- **Dependencias:** B-01 y B-03.
- **Criterios preliminares:** antes de iniciar B-04 queda acordada una estrategia inicial y una matriz proporcional de verificación para los flujos críticos; se define qué se comprobará automáticamente y qué requerirá revisión manual. La automatización, regresiones y cobertura se implementan progresivamente durante B-04 y las tareas funcionales; completar toda esa implementación no bloquea el inicio de B-04. La estrategia se actualiza al incorporar dominios como intercambios o comunidad.
- **Complejidad:** Media-Alta.

### B-16 · Incorporar controles continuos de seguridad, accesibilidad y rendimiento

- **Épica:** EP-07.
- **Clase:** Fundación.
- **Objetivo:** convertir los requisitos no funcionales en revisiones y pruebas que acompañen cada incremento, en vez de dejarlos para una auditoría final.
- **Dependencias:** B-02, B-03, B-04 y B-15.
- **Criterios preliminares:** las funcionalidades privadas y administrativas tienen verificaciones de autorización además de controles visuales; los flujos acordados se revisan con teclado, foco, contraste y tecnologías de asistencia según los criterios que se aprueben; las páginas y operaciones críticas se evalúan frente a objetivos de rendimiento acordados; los hallazgos se registran y corrigen antes de aceptar cada flujo; no se afirma conformidad completa sin evaluación suficiente.
- **Complejidad:** Alta.
- **Aplicación transversal:** B-05 a B-14 y las nuevas capacidades B-18 a B-22 deben incluir los controles pertinentes en sus propios criterios y pruebas.

### B-17 · Preparar monitorización, registro de errores y recuperación

- **Épica:** EP-08.
- **Clase:** Fundación.
- **Objetivo:** permitir detectar fallos y recuperar el servicio y los datos de forma verificable antes de depender de la plataforma en producción.
- **Dependencias:** B-03, B-04 y B-16.
- **Criterios preliminares:** existen procedimientos separados y documentados para (1) restaurar la aplicación y los servicios bajo operación del proyecto, comprobando su disponibilidad e integraciones, y (2) restaurar los datos, comprobando su integridad en un entorno aislado; se realizan y registran pruebas representativas de ambos procedimientos, sin ensayar restauraciones destructivas sobre producción; errores operativos relevantes pueden detectarse y revisarse sin registrar secretos ni datos personales innecesarios; responsabilidades y pasos de respuesta ante fallos están identificados.
- **Complejidad:** Alta.
- **Pendiente de decisión:** proveedor, frecuencia y retención de copias, objetivos de recuperación (tiempo y punto) y acceso operativo. No se presupone ningún valor ni proveedor.

## Evolución

### B-09 · Añadir progreso y estadísticas consistentes

- **Épica:** EP-04.
- **Prioridad candidata:** Complementaria.
- **Objetivo:** mejorar el concepto existente de progreso individual y decidir si se necesitan estadísticas adicionales.
- **Dependencias:** B-07, B-08 y B-16; B-19 antes de incluir agregaciones que distingan ediciones o variantes del catálogo avanzado.
- **Criterios preliminares:** cada métrica tiene definición documentada; los totales y porcentajes coinciden con los datos de prueba; la vista cotidiana ofrece progreso claro sin sobrecargar la gestión de cromos; estadísticas avanzadas permanecen separadas y opcionales; errores o datos parciales se distinguen de resultados válidos; la visibilidad respeta la política de privacidad.
- **Complejidad:** Media; Alta si incluye agregados o comparativas.
- **Pendiente de decisión:** métricas, comparativas, periodos y acceso público.

### B-12 · Mejorar herramientas operativas y analítica administrativa

- **Épica:** EP-04.
- **Prioridad candidata:** Complementaria.
- **Objetivo:** reemplazar la analítica histórica rota por información útil para operar el producto, si se valida su necesidad.
- **Dependencias:** B-08, B-09, B-16 y B-17.
- **Criterios preliminares:** cada indicador tiene una definición y una fuente verificables; los estados vacíos/error no se confunden con cero; las vistas respetan permisos y minimizan datos personales.
- **Complejidad:** Media-Alta.
- **Pendiente de decisión:** indicadores, acceso, retención y uso operativo.

### B-11 · Revisar y publicar contribuciones al catálogo

- **Épica:** EP-04.
- **Prioridad candidata:** Complementaria.
- **Objetivo:** evaluar contribuciones y automatización avanzada para preparar cambios de catálogo con controles de calidad y revisión, sin alterar indebidamente las colecciones de otros usuarios.
- **Dependencias:** B-03, B-08, B-16 y B-19 para las extensiones del modelo que correspondan.
- **Capacidades candidatas:** (1) administración manual para crear y editar álbumes, secciones, categorías, cromos, numeraciones, portadas e imágenes, cubierta como capacidad básica en B-08; y (2) una herramienta administrativa avanzada, asistida por IA, que procese material de referencia y prepare uno o varios álbumes. La automatización de esta tarea es complementaria y no es requisito para disponer de administración manual.
- **Criterios preliminares:** cuando el material lo permita, la herramienta puede identificar y extraer portadas, secciones, cromos, numeraciones, nombres e imágenes; detecta y señala posibles errores, duplicados y numeraciones incompletas; permite revisar, corregir manualmente y completar los resultados antes de proponer su publicación; ningún cambio se publica sin validaciones y aprobación de un rol autorizado; se conserva historial revisable de cambios; las identidades y relaciones del catálogo se mantienen consistentes y una modificación del catálogo no reescribe los estados personales de las colecciones.
- **Complejidad:** Alta.
- **Pendiente de decisión:** quién puede proponer o aprobar, qué requiere revisión, qué material puede procesarse, qué automatización es viable y qué criterios editoriales se aplican.

### B-18 · Medir uso, rendimiento, costes y capacidad de crecimiento

- **Épica:** EP-08.
- **Clase:** Evolución.
- **Prioridad candidata:** Complementaria.
- **Objetivo:** usar señales reales para orientar incorporación de usuarios y crecimiento técnico gradual, evitando dimensionar o añadir servicios por anticipado.
- **Dependencias:** B-04, B-16 y B-17. No depende de B-09, que cubre estadísticas de progreso para coleccionistas.
- **Criterios preliminares:** las métricas de incorporación y uso tienen finalidad, privacidad y retención definidas; se acuerdan presupuestos de rendimiento y coste; se revisa el comportamiento con escenarios de carga acordados; las decisiones de capacidad se justifican con mediciones y una vía de evolución, no con cifras inventadas.
- **Complejidad:** Alta.
- **Pendiente de decisión:** objetivos de adquisición/uso, umbrales, escenarios de carga, presupuesto y acciones ante límites.

### B-19 · Enriquecer el catálogo y las fichas de álbumes

- **Épica:** EP-03 y EP-04.
- **Clase:** Evolución.
- **Prioridad candidata:** Complementaria.
- **Objetivo:** definir un modelo de catálogo avanzado y, solo tras su aprobación, implementar las extensiones que se decida incorporar.
- **Dependencias:** B-01 y B-03 para definir el modelo; B-04, B-08 y B-16, además de aprobación del propietario, antes de implementar y administrar extensiones.
- **Criterios preliminares:** la propuesta analiza estructura de álbumes y ediciones; editoriales y años; variantes; relaciones entre álbumes, categorías y cromos; identificadores únicos y prevención de duplicados; fuentes, derechos y mantenimiento de los datos. No se presupone que todos esos elementos se incluyan. El modelo y los elementos elegidos se aprueban antes de implementar cambios; después se comprueban relaciones e identificación única. El modelo resultante sirve de base a búsqueda, colecciones, estadísticas e intercambios cuando estos utilicen sus entidades o distinciones.
- **Complejidad:** Alta.
- **Pendiente de decisión:** vocabulario, obligatoriedad, estructura de ediciones/variantes, estrategia de identificación, fuentes, imágenes, derechos y política de actualización.

### B-20 · Añadir búsqueda global de contenido aprobado

- **Épica:** EP-03.
- **Clase:** Evolución.
- **Prioridad candidata:** Complementaria.
- **Objetivo:** facilitar la localización de álbumes y cromos y, solo si se aprueba, de coleccionistas.
- **Dependencias:** B-08, B-16 y B-19 (modelo de catálogo aprobado). B-06 solo es dependencia si se decide integrar la búsqueda en la experiencia pública de descubrimiento; B-07 solo si se aprueba buscar dentro de colecciones personales; B-05 y las reglas de privacidad si se habilita búsqueda de personas. Ninguna de estas opciones bloquea la búsqueda de álbumes y cromos del catálogo.
- **Criterios preliminares:** las entidades incluidas y sus campos de búsqueda están aprobados; los resultados respetan visibilidad y permisos; búsqueda y estados vacíos/error son utilizables con teclado y en móvil; la calidad de resultados y el rendimiento se verifican con casos acordados.
- **Complejidad:** Alta.
- **Pendiente de decisión:** filtros, relevancia, alcance público y si se permite descubrir personas.

## Futuro

### B-13 · Evaluar logros y retos de coleccionismo

- **Épica:** EP-06.
- **Clase:** Futuro.
- **Objetivo:** comprobar si una capa opcional de gamificación aporta valor sin desviar el producto de la gestión de colecciones; no forma parte de la interfaz cotidiana ni se plantea como foco de producto.
- **Dependencias:** B-07, B-09 y B-16.
- **Criterios preliminares:** se valida el problema de usuario antes de diseñar recompensas; las reglas son transparentes y medibles; se analiza abuso, privacidad y efectos no deseados antes de cualquier lanzamiento.
- **Complejidad:** Media-Alta.

### B-14 · Evaluar integraciones, notificaciones y fuentes externas

- **Épica:** EP-06.
- **Clase:** Futuro.
- **Objetivo:** conservar opciones para automatizar datos o comunicaciones sin introducir dependencias antes de conocer su valor.
- **Dependencias:** B-03 y B-17; B-05 para notificaciones asociadas a cuentas; B-07/B-08 para fuentes de catálogo; B-16 para seguridad, accesibilidad y rendimiento de cualquier integración.
- **Criterios preliminares:** cada integración candidata tiene caso de uso, dueño, fuente autorizada, coste, licencia/términos, tratamiento de datos, límites y alternativa ante fallos documentados; solo se implementan las aprobadas; no se incorporan chat ni mensajería entre usuarios como parte de estas integraciones.
- **Complejidad:** Variable, de Media a Muy alta.
- **Ideas para analizar, no compromisos:** exportación de datos, proveedores de email/push, APIs o fuentes de álbumes y automatización de importaciones.

### B-21 · Evaluar si una PWA aporta valor a la experiencia móvil

- **Épica:** EP-01 y EP-06.
- **Clase:** Futuro.
- **Objetivo:** decidir con evidencia si instalación, uso sin conexión o sincronización justifican una PWA además de la experiencia mobile-first.
- **Dependencias:** B-02, B-03 y B-04.
- **Criterios preliminares:** se comparan necesidades de usuarios, compatibilidad de dispositivos/navegadores, privacidad de datos cacheados, conflictos de sincronización, costes y mantenimiento; se entrega recomendación documentada de continuar, posponer o no adoptar; no se implementa una PWA como parte de esta investigación.
- **Complejidad:** Media.

### B-22 · Investigar reconocimiento de cromos por cámara y códigos de barras

- **Épica:** EP-06.
- **Clase:** Futuro.
- **Objetivo:** evaluar viabilidad y utilidad del escaneo antes de comprometer una capacidad de reconocimiento.
- **Dependencias:** B-01, B-02 y B-03; coordinar muestras y datos de catálogo con B-08/B-19.
- **Criterios preliminares:** el análisis compara cámara/reconocimiento visual y códigos de barras con muestras representativas; registra precisión y límites, derechos y disponibilidad de imágenes/códigos, permisos de dispositivo, privacidad, compatibilidad, corrección manual y coste; presenta recomendación y criterios de descarte sin implementar el escaneo.
- **Complejidad:** Alta o Muy alta, todavía incierta.

## Dependencias y orden lógico propuesto

| Relación lógica | Dependencias candidatas |
|---|---|
| Definición y diseño | B-01 habilita B-02 y B-03; B-02 se mantiene durante la construcción, no se limita a una entrega inicial. |
| Estrategia de pruebas y aplicación base | B-01 + B-03 → definición inicial de B-15; B-03 + esa definición acordada → B-04. La automatización y prevención de regresiones de B-15 continúan junto a B-04 y las tareas funcionales; no bloquean el inicio de B-04. |
| Calidad antes y durante la construcción | B-02 + B-03 + B-04 + la estrategia inicial de B-15 → B-16. B-16 establece comprobaciones continuas para cada flujo y pantalla, no una revisión final aislada. |
| Plataforma e identidad | B-03 + estrategia inicial de B-15 → B-04; B-02 + B-03 + B-04 + B-16 → B-05. |
| Catálogo y descubrimiento | El modelo base aprobado en B-03 + B-04 + B-16 → B-08, sin depender de B-07; B-08 + B-02 + B-03 + B-04 + B-16 → B-06 (descubrimiento público complementario). B-19 precede a implementar en B-06/B-08/B-11 cualquier extensión avanzada aprobada. |
| Colecciones y comparación | B-05 + B-08 (catálogo y álbumes seleccionables) + B-16 → B-07; el descubrimiento público completo de B-06 no es requisito. B-05 + B-07 + B-08 + B-16 → B-10; tampoco requiere completar B-06. B-19 se requiere antes de usar ediciones/variantes en colecciones, estadísticas o comparación. |
| Progreso y analítica administrativa | B-07 + B-08 + B-16 → B-09; B-08 + B-09 + B-16 + B-17 → B-12. Las métricas que distingan ediciones/variantes consumen el modelo aprobado de B-19. |
| Contribuciones al catálogo | B-08 + B-16 + modelo aprobado de B-19 → B-11; revisión y permisos preceden a publicar cualquier cambio compartido. |
| Operación y crecimiento | B-03 + B-04 + B-16 → B-17 → B-18, independientemente de B-09; B-18 usa métricas acordadas y mediciones reales, no objetivos de escala inventados. |
| Modelo avanzado y búsqueda | B-01 + B-03 → definición de B-19; B-04 + B-08 + B-16 + aprobación del modelo → implementación de extensiones en B-19; B-08 + B-16 + el modelo aprobado de B-19 → búsqueda de álbumes y cromos en B-20. B-06 solo es necesaria si se decide integrar la búsqueda en la experiencia pública de descubrimiento; B-07 solo si se aprueba buscar dentro de colecciones personales; B-05 y reglas de privacidad si B-20 busca coleccionistas. Ninguna de estas opciones bloquea la búsqueda del catálogo. |
| Automatización e integraciones futuras | B-03 + B-17 + B-16 y los dominios pertinentes → B-14; las integraciones y notificaciones se evalúan caso a caso y no habilitan mensajería entre usuarios. |
| Investigaciones futuras | B-02 + B-03 + B-04 → B-21; B-01 + B-02 + B-03, coordinando datos representativos con B-08/B-19 → B-22. |

Las relaciones son orientativas y pueden cambiar al aprobar alcance y decisiones técnicas. B-15 y B-16 comienzan como trabajo de Fundación y sus prácticas acompañan las tareas funcionales; no se posponen hasta el final. El modelo base del catálogo se decide en B-03; B-19 propone extensiones opcionales y sus decisiones deben alimentar los trabajos que dependan de ellas. No se fijan fechas, sprints, prioridades ni orden de lanzamiento.

## Reglas para convertir candidatos en backlog oficial

Antes de crear una Issue:

1. Obtener revisión del propietario sobre el alcance y las propuestas pertinentes.
2. Resolver o registrar explícitamente las decisiones que bloquean la tarea, sin presentar Supabase ni otra arquitectura pendiente como aprobada.
3. Dividir la candidata solo si produce entregables independientes y verificables; mantener agrupados los detalles pequeños.
4. Completar en la Issue historia/necesidad, alcance, exclusiones, criterios de aceptación, pruebas, dependencias, complejidad y prioridad a decidir.
5. Cuando se autorice la fase correspondiente, crear la Issue, asignar Milestone/Labels y añadirla al Project según las instrucciones del proyecto.

La autorización para planificar este backlog no autoriza escribir código, modificar servicios, hacer merges ni publicar en producción.
