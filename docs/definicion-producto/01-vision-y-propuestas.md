# Cromify · Visión de producto y propuestas

## Estado y propósito

Este documento es una propuesta para debatir. No aprueba funcionalidades, alcance de una primera versión, prioridades ni arquitectura pendiente, y no autoriza implementación. Las propuestas deberán revisarse con el propietario antes de convertirse en alcance comprometido o Issues oficiales.

La aplicación histórica es una primera versión básica y una referencia funcional para entender algunos flujos, no un producto definitivo que haya que reproducir. El inventario disponible es estático: no se probaron los flujos en navegador ni se verificaron las operaciones contra los servicios externos. Por tanto, las funcionalidades descritas como existentes son candidatas a evaluar, no compromisos de migración.

## Visión

Cromify aspira a ser una plataforma de coleccionismo potente en capacidades, pero extremadamente sencilla de utilizar para el coleccionista. Debe permitir asociarse a álbumes, gestionar cromos que tiene, le faltan y tiene repetidos, consultar listados y compararlos. La administración y la automatización pueden ser completas sin trasladar esa complejidad a la interfaz cotidiana.

La experiencia normal debe centrarse en coleccionar, consultar faltantes y repetidos y comparar listados. Navegación intuitiva, acciones cómodas al tacto o con clic, controles claros, indicadores comprensibles y pocas decisiones por pantalla deben guiar toda la UX/UI. La experiencia móvil es una prioridad fundamental y el diseño debe ser mobile-first.

La evolución debe combinar:

- Migración de las funcionalidades actuales que se decida conservar.
- Rediseño integral de UX/UI y mejora de los flujos, no una réplica visual de la aplicación existente.
- Nuevas funcionalidades y evolución del producto a partir de necesidades validadas.
- Una base técnica capaz de crecer en usuarios y capacidades sin incorporar complejidad prematura.
- Un catálogo que pueda enriquecerse y mantenerse con controles de calidad y una experiencia móvil pensada desde el inicio.
- Operación observable y sostenible: incorporación de usuarios, métricas de uso, rendimiento, recuperación y costes.
- Vercel como plataforma de despliegue inicial.

### Capacidades por nivel de producto candidato

Estos niveles orientan el debate y no aprueban alcance ni fecha de entrega:

- **Esenciales:** gestión sencilla de colecciones y cromos; catálogo mantenible y selección de álbumes para gestionar colecciones; compartir listados y compararlos de forma informativa; experiencia mobile-first; permisos claros y operación segura.
- **Complementarias:** zona pública de descubrimiento avanzado, fichas completas, filtros y otras herramientas de exploración; búsqueda global, contribuciones colaborativas revisadas, estadísticas ampliadas y automatizaciones que ahorren trabajo sin añadir fricción. El catálogo mantenible y la selección de álbumes son capacidades fundamentales para gestionar colecciones; no requieren completar estas funciones públicas.
- **Ideas futuras:** PWA si aporta valor demostrado, escaneo de cromos, integraciones externas, gamificación o funciones comunitarias. No forman parte por defecto de la experiencia principal.

### Dirección técnica conocida, sin ampliar decisiones

- **Aprobado:** Angular moderno con TypeScript como tecnología principal del frontend.
- **Aprobado:** una única aplicación con zona pública y zona privada.
- **Propuesto, pendiente de decisión definitiva:** Supabase como backend inicial.
- **Plataforma inicial:** Vercel.
- La arquitectura detallada, el modelo de datos, permisos, integraciones y operación a escala siguen pendientes de definición y aprobación. Esta visión no los decide.

## Principios para evaluar propuestas

1. Resolver necesidades de coleccionistas antes de añadir complejidad o elementos sociales.
2. Separar lo que ya existe de lo que funciona bien, lo que conviene rediseñar y lo que sería nuevo.
3. Hacer explícitas privacidad, seguridad, accesibilidad y estados de error desde el diseño.
4. Diseñar incrementos verificables; no asumir que “plataforma completa” significa lanzar todas las ideas a la vez.
5. Validar supuestos con el propietario y, cuando sea posible, con coleccionistas antes de comprometer alcance.
6. Tratar las estimaciones de complejidad como relativas; no expresan prioridad, duración ni coste aprobado.

**Escala relativa:** Baja / Media / Alta / Muy alta. La complejidad final dependerá del alcance, las reglas de producto, los servicios elegidos y las evidencias pendientes.

## Propuestas funcionales

### P-01 · Zona pública y descubrimiento de álbumes

- **Tipo:** funcionalidad nueva; la aplicación actual muestra álbumes disponibles dentro del dashboard autenticado, no un catálogo público identificado en el inventario.
- **Necesidad:** permitir que una persona entienda qué álbumes puede coleccionar antes de comprometerse con una cuenta o iniciar una colección.
- **Funcionamiento candidato:** se propone una zona pública para presentar Cromify y explorar álbumes con información aprobada, pero sus páginas de descubrimiento avanzado, fichas completas, filtros, orden y herramientas de exploración no son requisitos previos para gestionar una colección. Esa gestión requiere un catálogo mantenible y que el usuario pueda seleccionar álbumes; podrá apoyarse en esos datos sin esperar a completar la experiencia pública. El alcance de la zona pública, búsqueda global y datos visibles queda por definir.
- **Valor:** reduce la barrera de entrada y facilita descubrir el contenido de la plataforma.
- **Complejidad:** Alta.
- **Dependencias y riesgos:** el catálogo mantenible y la selección de álbumes sostienen la gestión de colecciones; el descubrimiento público tiene dependencias y alcance propios. Definir metadatos y visibilidad pública, fuente y mantenimiento del catálogo, SEO/rendimiento, moderación del contenido y límites entre rutas públicas y privadas. No publicar datos de usuarios por defecto.

### P-02 · Usuarios, cuentas y perfiles

- **Tipo:** conservar como candidatas algunas capacidades actuales y mejorar su diseño y fiabilidad.
- **Referencia actual:** login y registro por email, OAuth con Google, cierre de sesión y perfil con nombre, apodo, avatar y progreso. La recuperación de contraseña está incompleta; la sesión y el rol tienen limitaciones documentadas.
- **Necesidad:** ofrecer acceso fiable y una identidad útil sin exponer información personal innecesaria.
- **Funcionamiento candidato:** flujos coherentes de alta, acceso, salida y recuperación; perfiles con información cuya visibilidad el usuario pueda comprender y controlar. Proveedores de acceso, campos de perfil, edición y opciones de privacidad requieren decisión.
- **Valor:** establece una experiencia segura y consistente entre la zona pública, la colección y el uso de enlaces compartidos.
- **Complejidad:** Alta.
- **Dependencias y riesgos:** decisión de backend y autenticación, verificación de permisos fuera del cliente, tratamiento de datos personales, recuperación de cuenta, borrado/exportación de datos y requisitos legales. El rol administrativo actual basado en email no es una propuesta de autorización para la nueva aplicación.

### P-03 · Colecciones y gestión de cromos

- **Tipo:** núcleo funcional existente candidato a conservar; experiencia y reglas a revisar.
- **Referencia actual:** álbumes, colecciones de usuario, cromos con estados «falta», «tengo» y «cambiado», contador de repetidos, filtros, agrupaciones y listas de faltantes/repetidos. «Cambiado» pertenece a la aplicación histórica y no representa necesariamente un estado de la nueva experiencia. El inventario no demuestra que todos los recorridos funcionen en producción.
- **Necesidad:** permitir organizar de forma rápida y fiable qué álbumes y cromos tiene una persona.
- **Funcionamiento candidato:** asociar al usuario con álbumes y permitirle registrar de forma simple cada cromo como «me falta», «lo tengo» o «repetido»; consultar listados claros y actualizar su colección. Antes de implementar deberán definirse las reglas de cantidades, transiciones entre estados y cálculo de repetidos. No se presupone ningún comportamiento todavía pendiente de aprobación.
- **Valor:** resuelve el trabajo central de seguimiento de una colección.
- **Complejidad:** Alta.
- **Dependencias y riesgos:** decisiones sobre el modelo de colección y catálogo, integridad de datos, permisos por usuario, concurrencia, migración de datos si se requiere, accesibilidad de controles y comportamiento sin conexión (si se considerase). Definir las reglas funcionales antes de implementar es necesario para mantener coherentes estados, cantidades y repetidos; el estado histórico «cambiado» no representa por sí mismo un flujo de intercambio.

### P-04 · Progreso y estadísticas

- **Tipo:** concepto existente candidato a conservar y mejorar.
- **Referencia actual:** se calculan porcentajes por colección y estadísticas de perfil; las estadísticas del dashboard no se renderizan correctamente y buena parte de la analítica administrativa está rota según la lectura estática.
- **Necesidad:** ayudar a entender el avance y detectar qué falta sin cifras contradictorias.
- **Funcionamiento candidato:** mostrar progreso derivado de reglas definidas y ofrecer vistas individuales; agregados generales o comparativas serían opcionales. Definir qué cuenta como progreso, cómo tratar repetidos y qué métricas puede ver cada rol.
- **Valor:** hace tangible el avance y ayuda a entender la colección y sus listados.
- **Complejidad:** Media para métricas personales básicas; Alta para analítica agregada o comparativa.
- **Dependencias y riesgos:** modelo de datos confiable, definición de métricas, rendimiento de agregaciones, privacidad y prevención de mostrar resultados parciales como válidos.

### P-05 · Compartir y comparar colecciones

- **Tipo:** capacidad nueva de compartir y comparar; no es una negociación ni un intercambio transaccional. El estado actual «cambiado» no confirma que exista un flujo entre personas.
- **Necesidad:** facilitar la comparación de listados de coleccionistas sin convertir la aplicación en una plataforma de mensajería u ofertas.
- **Funcionamiento candidato:** cada colección tiene su propia configuración de privacidad, pública o privada, que el propietario puede cambiar. Cualquier persona puede consultar, sin registrarse ni iniciar sesión, los enlaces de una colección pública: a la colección completa, sus cromos faltantes, sus repetidos o la colección de un álbum concreto. Las colecciones privadas no son accesibles mediante enlaces públicos. Compartir listados no implica publicar datos personales del propietario. **«Comprobar cambios»** requiere que ambos usuarios estén registrados y tengan ese mismo álbum en sus respectivas colecciones. Compara los repetidos de una persona con los faltantes de la otra y viceversa, y muestra las coincidencias y cantidades disponibles en cada sentido. Debe contemplar coincidencias en ambos sentidos, en uno solo o ninguna, respetando siempre la privacidad y los permisos.
- **Límites explícitos de la propuesta:** comparación exclusivamente informativa, sin mensajes, chat, ofertas, negociación, aceptación/rechazo de intercambios ni modificación de estados o inventarios.
- **Valor:** permite encontrar coincidencias con una interacción directa y comprensible, preservando el control de cada colección.
- **Complejidad:** Alta.
- **Dependencias y riesgos:** colecciones y repetidos correctos, política de privacidad por colección, enlaces revocables o limitados según se decida, autorización al consultar listados y claridad visual para distinguir datos propios y compartidos. No revelar colecciones privadas ni datos personales del propietario.

### P-06 · Comunidad y funciones sociales

- **Tipo:** idea futura, no parte de la experiencia esencial.
- **Necesidad:** no se ha demostrado que una red social aporte más valor que compartir y comparar colecciones.
- **Funcionamiento candidato:** cualquier función social adicional requeriría justificar una necesidad concreta y definir alcance con el propietario; no se propone feed social ni mensajería como dirección del producto.
- **Valor:** incierto; no debe desplazar la facilidad de coleccionar ni añadir carga de moderación sin beneficio directo.
- **Complejidad:** Alta o Muy alta.
- **Dependencias y riesgos:** privacidad, moderación, abuso, soporte y requisitos legales. Mantener fuera del alcance inicial salvo aprobación expresa y evidencia de valor.

### P-07 · Administración y operación del catálogo

- **Tipo:** funciones administrativas actuales candidatas a conservar; requiere mejoras y posible ampliación.
- **Referencia actual:** administración parcial de álbumes, categorías y cromos maestros; importación imperfecta; sin gestión de usuarios visible; analítica con renderizadores y datos discordantes.
- **Necesidad:** mantener el catálogo y el servicio de forma potente y controlada, sin hacer compleja la experiencia del coleccionista.
- **Funcionamiento candidato:** una zona administrativa completa, dentro del alcance que se apruebe, para gestionar catálogo, álbumes, secciones, cromos, usuarios, permisos y configuración. La administración manual básica debe poder utilizarse sin automatización avanzada. Se propone aspirar a una herramienta administrativa asistida por IA para preparar uno o varios álbumes a partir de material de referencia: cuando el material lo permita, podrá extraer portadas, secciones, cromos, numeraciones, nombres e imágenes, e indicar posibles errores, duplicados y numeraciones incompletas. Los resultados podrán revisarse, corregirse y completarse manualmente antes de publicar; la publicación requerirá aprobación de un rol autorizado y conservará el historial de cambios. Las modificaciones del catálogo no deben alterar los estados personales de las colecciones.
- **Valor:** permite operar y automatizar el servicio sin exponer controles administrativos en la interfaz cotidiana.
- **Complejidad:** Alta.
- **Dependencias y riesgos:** autorización robusta en backend, trazabilidad de operaciones, validación y reversión de importaciones, protección de datos, separación de entornos y reglas de aprobación editorial. La IA y la automatización son complementarias, no requisitos para disponer de administración manual básica; la disponibilidad y calidad del material de referencia pueden limitar los resultados.

### P-08 · Gamificación, logros y retos

- **Tipo:** idea futura, no esencial.
- **Necesidad:** no se ha validado que los logros o retos mejoren directamente la gestión de colecciones.
- **Funcionamiento candidato:** conservar como posibilidad opcional para evaluar más adelante; no añadir recompensas, clasificaciones ni retos a la interfaz cotidiana por defecto.
- **Valor:** incierto mientras no se valide con coleccionistas.
- **Complejidad:** Media a Muy alta, según el alcance.
- **Dependencias y riesgos:** métricas fiables, reglas transparentes, privacidad y evitar incentivos que añadan presión, manipulación o complejidad.

### P-09 · Integraciones y evolución futura

- **Tipo:** mezcla de capacidades existentes candidatas a conservar y posibilidades futuras.
- **Referencia actual:** OAuth con Google está implementado en cliente pero su configuración externa no se verificó; el cliente utiliza servicios de Supabase y hay intentos de Realtime. Vercel es la plataforma inicial de despliegue. Ninguna integración futura queda aprobada por esta propuesta.
- **Necesidad:** conectar Cromify con servicios que reduzcan trabajo o aporten valor claro.
- **Funcionamiento candidato:** evaluar, cuando exista necesidad, fuentes externas de catálogos, importación/exportación, correo o notificaciones push, y APIs de terceros. Cada integración se decidiría individualmente.
- **Valor:** podría simplificar la incorporación de datos y avisar de eventos relevantes.
- **Complejidad:** Media a Muy alta, según integración.
- **Dependencias y riesgos:** disponibilidad y licencia de datos, términos de servicio, costes, límites de uso, consentimiento, privacidad, seguridad de credenciales, fiabilidad y dependencia de terceros.

### P-10 · Rediseño integral de UX/UI

- **Tipo:** mejora transversal necesaria para la nueva experiencia; no equivale a copiar las pantallas actuales.
- **Necesidad:** que una plataforma amplia en administración y automatización siga siendo extremadamente sencilla para el usuario normal; el inventario estático identifica fallos y no sustituye evaluación de uso.
- **Funcionamiento candidato:** definir navegación intuitiva mobile-first, acciones al tacto o con clic, controles cómodos, colores e indicadores claros y mínima complejidad. Mantener sistema visual y componentes, prototipos, validación de flujos y revisión de cada pantalla durante todo el desarrollo. La interfaz cotidiana prioriza colección, faltantes, repetidos y comparación; evaluar PWA por separado.
- **Valor:** facilita completar tareas centrales con menos pasos y errores, en especial desde móvil.
- **Complejidad:** Alta y transversal.
- **Dependencias y riesgos:** definición de alcance, pruebas con usuarios, criterios de accesibilidad, contenido real y consistencia entre diseño y reglas de producto. La adaptación visual no implica que se necesite una PWA. No se debe declarar accesibilidad completa sin evaluación.

### P-11 · Catálogo avanzado y fichas completas

- **Tipo:** ampliación candidata del catálogo existente; alcance pendiente.
- **Necesidad:** distinguir álbumes y ediciones cuando el catálogo básico no represente suficiente detalle para los coleccionistas.
- **Funcionamiento candidato:** evaluar metadatos como editorial, año, edición, variantes y una ficha completa del álbum. Distinguir la administración manual básica de la automatización avanzada: la primera permite crear y editar álbumes, secciones, cromos, numeraciones, portadas e imágenes; la segunda es una propuesta para que una herramienta administrativa asistida por IA prepare uno o varios álbumes desde material de referencia. Cuando el material lo permita, la IA podrá extraer portadas, secciones, cromos, numeraciones, nombres e imágenes e indicar posibles errores, duplicados y numeraciones incompletas. Los resultados deben poder revisarse, corregirse y completarse manualmente; solo un rol autorizado podrá aprobar su publicación. Conservar historial de cambios y evitar que las modificaciones del catálogo alteren los estados personales de las colecciones. La automatización avanzada no es requisito para disponer de administración manual básica.
- **Valor:** mejora la identificación, descubrimiento y organización del catálogo.
- **Complejidad:** Alta.
- **Dependencias y riesgos:** B-01 (alcance), modelo base de catálogo, tareas de administración y búsqueda, fuentes autorizadas, normalización, derechos sobre imágenes y datos, revisión humana y aprobación autorizada de propuestas automatizadas, y coste de mantener fichas correctas. La capacidad manual básica no debe depender de la disponibilidad o implementación de IA.

### P-12 · Búsqueda global

- **Tipo:** funcionalidad nueva o ampliación de búsqueda, según el alcance que se apruebe.
- **Necesidad:** encontrar contenido sin conocer de antemano el álbum o la colección donde aparece.
- **Funcionamiento candidato:** explorar una búsqueda que cubra álbumes y cromos; incluir coleccionistas solo si se aprueba expresamente y se definen sus reglas de visibilidad.
- **Valor:** reduce el tiempo para localizar contenido y puede conectar descubrimiento con colecciones.
- **Complejidad:** Alta.
- **Dependencias y riesgos:** catálogo y fichas, calidad de metadatos, rendimiento, relevancia, accesibilidad, límites de privacidad y protección frente a enumerar perfiles o información no pública.

### P-13 · Experiencia mobile-first y posible PWA

- **Tipo:** mejora transversal propuesta; la decisión de construir una PWA queda pendiente.
- **Necesidad:** permitir gestionar colecciones cómodamente desde teléfonos, incluidos contextos de uso con pantalla y conexión limitadas.
- **Funcionamiento candidato:** diseñar primero para móvil y adaptar progresivamente a pantallas mayores; investigar instalación, funcionamiento offline y sincronización como capacidades posibles de PWA, no como requisitos asumidos.
- **Valor:** mejora el acceso a la colección cuando se consulta fuera del escritorio.
- **Complejidad:** Alta para una buena experiencia móvil; Muy alta si se añade offline/sincronización.
- **Dependencias y riesgos:** validación con usuarios y dispositivos, decisiones de caché y privacidad, conflictos de sincronización, capacidades de navegador y coste de mantenimiento.

### P-14 · Investigación de escaneo de cromos

- **Tipo:** investigación de una capacidad futura; no implica implementar reconocimiento.
- **Necesidad:** comprobar si cámara y códigos visuales pueden reducir el trabajo de registrar o identificar cromos.
- **Funcionamiento candidato:** estudiar reconocimiento de imagen/cámara y lectura de códigos de barras, disponibilidad de identificadores o imágenes de referencia, precisión con colecciones reales y posibilidad de corregir manualmente resultados.
- **Valor:** si resulta fiable, podría acelerar la identificación y actualización de colecciones.
- **Complejidad:** Muy alta e incierta.
- **Dependencias y riesgos:** muestras y derechos de imágenes, diferencias entre ediciones y variantes, permisos de cámara, compatibilidad de dispositivos, precisión, privacidad y coste de servicios o procesamiento. No asumir que todos los cromos tienen código de barras útil.

### P-15 · Crecimiento y operación sostenible

- **Tipo:** capacidad transversal para preparar la evolución; no fija objetivos de escala ni una arquitectura concreta.
- **Necesidad:** incorporar usuarios y evolucionar el servicio sin perder visibilidad de funcionamiento, rendimiento o coste.
- **Funcionamiento candidato:** definir métricas de incorporación y uso que respeten privacidad; observar errores y rendimiento; preparar recuperación, soporte y control de costes; medir antes de aumentar complejidad o capacidad.
- **Valor:** permite detectar problemas reales y crecer de forma gradual y sostenible.
- **Complejidad:** Alta o Muy alta, según el nivel de operación y escala objetivo.
- **Dependencias y riesgos:** decisiones de producto y privacidad, capacidad operativa, herramientas y costes de proveedores, datos de uso representativos y objetivos que aún no están definidos.

## Clasificación inicial de lo existente

Esta clasificación orienta el debate y no expresa aprobación de migración.

| Grupo | Candidatos derivados del inventario |
|---|---|
| **Evaluar para conservar** | Autenticación/cuenta; perfil; catálogo de álbumes; colecciones personales; estados y repetidos de cromos; búsqueda, filtros y listas; administración de catálogo. Cada capacidad necesita decisión de alcance y aceptación. |
| **Evaluar para mejorar o reemplazar** | Registro y recuperación; sesión y permisos; edición de perfil/avatar; alta/salida de colecciones; estadísticas; importación; administración y analítica; errores y estados de carga; navegación mobile-first, controles, indicadores y accesibilidad. La nueva experiencia puede resolver la necesidad de otra forma. |
| **Explorar como nuevo** | Descubrimiento público; colecciones públicas/privadas y enlaces compartibles; comparación informativa; catálogo avanzado y contribuciones revisadas; búsqueda global; escaneo; PWA e integraciones. Son propuestas, no compromisos. |

## Incertidumbres que requieren debate

- Qué segmentos de coleccionistas priorizar y qué problema resolver primero.
- Qué capacidades del inventario conservar, rediseñar, sustituir o retirar.
- Qué información de álbumes y perfiles será pública.
- Reglas de colecciones, repetidos, progreso, enlaces compartidos y comparación informativa.
- Roles, permisos, historial, revisión y protección del catálogo compartido frente a cambios indebidos.
- Qué automatización administrativa se justifica y qué operaciones requerirán revisión humana.
- Confirmar que no se incorpora mensajería, negociación o modificación de inventario en la comparación propuesta.
- Necesidad y límites de comunidad o gamificación; no son parte del foco cotidiano.
- Metadatos y fuentes para editoriales, años, ediciones, variantes e imágenes; alcance de búsqueda global.
- Necesidades móviles, valor de una PWA y viabilidad de cámara/lectura de códigos para escaneo.
- Backend definitivo: Supabase es una propuesta inicial, no una decisión cerrada.
- Fuentes de catálogo, licencias, notificaciones, privacidad, métricas de uso, objetivos de rendimiento, crecimiento y operación.
- La auditoría disponible es estática; no acredita funcionamiento en navegador ni configuración actual de servicios.

## Siguiente uso del documento

Revisar estas propuestas con el propietario, registrar decisiones y cuestiones abiertas, y solo después refinar las candidatas del [backlog](02-backlog-candidato.md) en tareas oficiales. La planificación no autoriza implementación.
