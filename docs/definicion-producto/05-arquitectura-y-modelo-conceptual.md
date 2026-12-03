# Cromify · Arquitectura propuesta y modelo conceptual base

## Estado y propósito

Documento de resultado de **F1-03 / B-03**, para decisión del propietario. Define una arquitectura viable para el alcance V1 aprobado y un modelo conceptual inicial que permita evolucionar el catálogo y las colecciones sin mezclar responsabilidades.

**Recomendaciones no equivalen a decisiones aprobadas.** Angular moderno + TypeScript, componentes standalone, Angular Router, Signals, una sola aplicación pública/privada y Vercel como despliegue inicial son el baseline aprobado. Supabase sigue siendo una alternativa propuesta; ni este documento ni la comparación siguiente la seleccionan definitivamente. No incluye código, configuración de servicios, políticas RLS finales, esquema SQL ni migraciones.

## Referencias

- [Issue #11 · F1-03](https://github.com/emarinba/cromify/issues/11).
- [Instrucciones permanentes del proyecto](../../.github/copilot-instructions.md).
- [Plan de Fase 1](../plan-construccion/fase-1-preparacion-y-decisiones.md).
- [Alcance funcional V1 aprobado](03-alcance-v1-candidata.md).
- [Flujos iniciales y criterios UX/UI](04-flujos-y-sistema-ux-ui.md).

## Resumen ejecutivo

1. **Aplicación:** una SPA Angular, organizada por funcionalidades y con límites explícitos entre interfaz, lógica de aplicación y acceso a datos. Una zona pública atiende acceso y enlaces públicos; la zona privada gestiona colecciones; la administración manual del catálogo queda separada.
2. **Despliegue:** Vercel para la aplicación web y previews; mantener desarrollo, preview y producción separados. No se propone cambiar el proveedor inicial.
3. **Backend:** recomendación candidata: evaluar primero Supabase por su PostgreSQL gestionado y por reunir Auth y Storage en una oferta adecuada al modelo relacional. Mantener como alternativa una composición de servicios gestionados y como alternativa de mayor control un backend propio. La decisión corresponde al propietario.
4. **Datos:** separar catálogo global y registros personales de cada usuario. Las colecciones referencian identidades maestras estables; las correcciones del catálogo no alteran automáticamente los registros personales.
5. **Reglas no cerradas:** recomendar una representación de cantidad por cromo, pero no fijar su semántica. Estados, transiciones, cantidades, permisos, privacidad, categorías y unicidad de colección requieren confirmación antes de implementación.
6. **Comparación:** calcularla como lectura derivada de dos colecciones del mismo álbum, emparejadas por identidad estable del cromo; no persistir ni aplicar cambios de inventario. La autorización para consultar los datos de la otra persona sigue pendiente.

## Arquitectura general recomendada

### Diagrama de responsabilidades

```text
Navegador
  └─ Aplicación Angular (una SPA; rutas públicas, privadas y de administración)
       ├─ Interfaz y estado de presentación
       ├─ Servicios por funcionalidad
       └─ Adaptador de acceso a datos
             │
             ▼
       Backend elegido (pendiente de aprobación)
         ├─ Identidad y sesión
         ├─ Autorización e integridad de dominio
         ├─ Persistencia relacional del catálogo y colecciones
         └─ Almacenamiento de imágenes de catálogo, si se aprueba

Vercel: entrega de la aplicación y previews; no se le atribuye lógica de dominio
         ni se considera elegido un backend por desplegar el frontend allí.
```

La aplicación presenta la experiencia y coordina operaciones; el backend elegido es la autoridad para identidad, permisos, integridad y acceso a datos. La interfaz nunca es la única barrera de autorización. Las operaciones privilegiadas no deben exponerse desde el navegador ni depender de secretos incorporados en la aplicación.

### Límites de responsabilidad

| Capa | Responsabilidad | No debe asumir |
|---|---|---|
| Presentación Angular | Navegación, formularios, estados visibles, accesibilidad y experiencia responsive. | Que una ruta protegida o un botón oculto garanticen autorización. |
| Aplicación por funcionalidad | Coordinar casos de uso: catálogo, colección, compartir, comparar y administración manual. Validar entradas para dar feedback inmediato. | Ser la fuente de verdad de estados, cantidades, privacidad o permisos. |
| Acceso a datos | Centralizar consultas y escrituras de su funcionalidad, traducir respuestas del proveedor a modelos usados por la aplicación y exponer errores explícitos. | Un repositorio genérico que oculte diferencias de permisos o fusione todos los dominios. |
| Backend y persistencia | Identidad, autorización, restricciones de integridad, privacidad, almacenamiento durable y reglas aprobadas. | Confiar en identificadores, cantidades o roles afirmados por el cliente. |
| Vercel | Publicar la aplicación web y proporcionar el flujo inicial de preview/entrega que se apruebe. | Sustituir la decisión de backend o alojar automáticamente datos personales. |

### Organización inicial del frontend

Propuesta de estructura conceptual bajo `src/app/`:

```text
app/
  core/                  configuración común, sesión visible, errores y servicios transversales
  shared/                controles presentacionales reutilizables, sin reglas de dominio
  features/
    access/              acceso, registro y recuperación
    catalog/             consulta y selección de álbumes
    collections/         colecciones, cromos, faltantes y repetidos
    sharing/             privacidad por colección y vistas de enlaces públicos
    comparison/          lectura comparativa entre colecciones
    catalog-admin/       administración manual de álbumes, secciones y cromos
  app.routes.ts          composición de rutas públicas y privadas
```

Es una guía, no una obligación de crear una carpeta por cada vista. Cada funcionalidad puede agrupar sus páginas/componentes standalone, servicio de caso de uso y acceso a datos; mantener juntos los cambios que evolucionan por la misma razón. Compartir componentes visuales solo cuando exista una necesidad real de reutilización.

**Navegación y rutas:**

- Organizar rutas por contextos: acceso y enlaces públicos; colecciones del usuario; catálogo para selección; administración.
- Cargar las áreas funcionales de forma diferida cuando aporte una separación clara al flujo y al peso inicial.
- Usar Angular Router como fuente de navegación. La vista pública de un enlace no debe cargar la navegación privada como si hubiera sesión.
- Los guards del cliente sirven para navegación y feedback. La autorización de cada lectura/escritura debe validarse en el backend.
- No decidir ahora convenciones URL, estrategia de renderizado, bibliotecas UI ni mecanismo de despliegue de rutas.

**Estado:**

- Signals para estado efímero de presentación y para estado de sesión derivado del proveedor de identidad.
- Mantener en backend los datos persistentes de catálogo y colección; evitar duplicarlos en una tienda global.
- Mantener estado de filtros o contexto en la vista/ruta cuando sea útil para volver atrás; no persistir colecciones en almacenamiento local como solución offline, que no forma parte de V1.
- No añadir un gestor global ni una capa de caché hasta que los flujos reales demuestren que hacen falta.
- Cada servicio de funcionalidad debe distinguir carga, vacío, éxito y error; no convertir una respuesta fallida en lista vacía ni éxito aparente.

### Backend y despliegue

- Aplicación nueva e independiente de la histórica, con la misma SPA pública/privada.
- Vercel es la plataforma inicial aprobada para la aplicación. Mantener separados desarrollo, preview y producción, sus datos y credenciales.
- El backend debe soportar relaciones consistentes entre catálogo, cuentas y colecciones; autorización por usuario y rol; enlaces de lectura pública delimitada; y consultas comparativas sin escrituras.
- Versionar cambios de persistencia en migraciones una vez aprobado un backend relacional. Las migraciones, tablas, endpoints y políticas concretas quedan fuera de B-03.
- Supabase Realtime no es requisito funcional para V1; no habilitarlo por disponibilidad del proveedor. Evaluar más adelante solo ante un caso de uso que lo necesite.
- Si se requiere una operación privilegiada que no pueda autorizarse con permisos del backend, ejecutarla en un componente servidor controlado y mantener sus secretos fuera del navegador; decidir proveedor y patrón solo cuando haya ese caso de uso.

## Comparación de alternativas de backend

La comparación es cualitativa. Sin datos de tráfico, presupuesto, experiencia operativa o requisitos de recuperación, no se asignan costes, SLA ni estimaciones.

| Alternativa | Adecuación al producto | Ventajas | Costes, riesgos y operación |
|---|---|---|---|
| **Supabase: PostgreSQL + Auth + Storage y servicios integrados** | Alta para el modelo relacional de álbumes, colecciones y cromos; puede servir al frontend Angular y a vistas públicas/privadas. | Reduce trabajo inicial de ensamblar identidad, base de datos y ficheros; PostgreSQL soporta relaciones y consultas derivadas; permite aplicar autorización en el backend. Mantiene una ruta de salida mediante exportación de datos PostgreSQL, aunque APIs y Auth generan dependencia. | La configuración de permisos requiere diseño y pruebas rigurosas; RLS solo aplica si se elige Supabase y no se define aquí. El cliente puede quedar acoplado a sus SDK/API; hay que verificar límites, costes, copias, restauración, regiones y condiciones de portabilidad con información vigente antes de contratar. Realtime añade complejidad sin necesidad V1 demostrada. |
| **Servicios gestionados compuestos**: PostgreSQL gestionado, identidad y almacenamiento de objetos de proveedores elegidos por separado | Alta, si se conserva PostgreSQL y se diseña una autoridad clara para autorización. | Permite elegir cada servicio por adecuación y sustituir una pieza sin cambiar toda la plataforma; conserva un modelo relacional apto para el dominio. | Más integración, configuración y supervisión entre proveedores; las identidades, permisos, logs, copias y manejo de errores atraviesan varios sistemas. Mayor carga operativa y más puntos de fallo; portabilidad no es automática y el coste total puede ser menos evidente. |
| **API/backend propio con servicios gestionados**: lógica de dominio en un servicio del proyecto más PostgreSQL y almacenamiento seleccionados | Alta en control de reglas y permisos, pero no justificada para comenzar sin necesidades que lo exijan. | Centraliza casos de uso, autorización y validación de dominio detrás de una API propia; reduce el acceso directo del cliente a datos y facilita contratos de API estables. Una futura implementación puede mantenerse en TypeScript si el propietario la aprueba. | El equipo debe construir y operar API, autenticación/integración, validación, observabilidad y despliegues además de la aplicación; más componentes, latencia y mantenimiento desde el inicio. No se incorpora Django/Python ni se selecciona framework en esta propuesta. |

### Recomendación para decisión

**Recomiendo someter Supabase como opción preferida para V1, sin aprobarlo todavía**, con estas condiciones:

1. Confirmar con datos actuales la adecuación de costes, límites, regiones, copias/restauración y portabilidad antes de adoptar el proveedor.
2. Diseñar y probar la autorización en el backend para los casos de colecciones privadas, enlaces públicos, comparación y administración; no considerar el guard de Angular suficiente.
3. Usar PostgreSQL como fuente de verdad relacional y mantener el acceso desde Angular encapsulado por funcionalidad. No exponer claves privilegiadas en cliente.
4. Empezar con Auth y Storage solo en los casos incluidos en V1; dejar Realtime e integraciones para una necesidad aprobada.
5. Mantener las reglas de dominio documentadas y las migraciones versionadas para facilitar una salida gradual si el proveedor deja de ser adecuado.

La recomendación equilibra un equipo que debe construir una plataforma nueva con un dominio naturalmente relacional y un alcance V1 acotado. La alternativa compuesta es razonable si se requiere control contractual o separación de proveedores que Supabase no satisfaga. Una API propia debe reconsiderarse si las reglas, el aislamiento, las integraciones o el volumen de operaciones privilegiadas hacen insuficientes las capacidades gestionadas; no se propone como requisito inicial.

**Decisión pendiente del propietario:** aprobar Supabase bajo estas condiciones, seleccionar otra alternativa o pedir información adicional. Hasta entonces el backend permanece como bloqueo para implementar componentes que dependan de él; no se debe asumir una selección tácita.

## Modelo conceptual de datos

### Principios

1. Los elementos del catálogo son datos maestros comunes; los estados y cantidades son datos privados de una persona y de una colección.
2. Cada entidad tiene una identidad interna estable que no depende de su nombre visible, posición o número impreso.
3. Las relaciones de una colección apuntan a identidades del catálogo. Editar el catálogo no actualiza ni sobrescribe automáticamente los estados personales.
4. La comparación se calcula a partir de dos colecciones autorizadas y no produce escrituras ni una entidad de intercambio.
5. Privacidad de colección, acceso de administrador y visibilidad del perfil son conceptos diferentes y se autorizan por separado.

### Entidades y relaciones

| Entidad conceptual | Contenido y relaciones | Estado / decisiones pendientes |
|---|---|---|
| **Cuenta de autenticación** | Identidad gestionada por el proveedor aprobado; identificador de sujeto estable. Credenciales y mecanismos de acceso pertenecen al proveedor, no al modelo de perfil de Cromify. Una cuenta puede tener un perfil. | Proveedor, métodos de acceso, recuperación, borrado y exportación de cuenta quedan pendientes. |
| **Perfil de usuario** | Datos personales mínimos necesarios para la experiencia. Relación 1:1 con una cuenta. No es el lugar para guardar estados de colección ni datos públicos por defecto. | Campos, edición y visibilidad no están aprobados; no requerir nombre público para compartir una lista. |
| **Rol / asignación de rol** | Rol representa una capacidad del sistema; asignación vincula una cuenta con un rol. Una cuenta puede tener varios roles y un rol puede aplicarse a varias cuentas. | Propuesta conceptual: rol de coleccionista y rol con permisos de administración de catálogo. Nombres, granularidad, asignación, alcance y aprobadores quedan pendientes; no heredar el rol histórico por email. |
| **Álbum** | Elemento de catálogo identificable. Tiene datos descriptivos aprobados y puede tener una o más secciones. Sus datos y recursos de portada pertenecen al catálogo compartido. | Campos obligatorios, fuentes, licencias y reglas de edición quedan pendientes. Evitar introducir editorial, edición o variante como requisito sin aprobación. |
| **Sección** | Agrupación ordenada de cromos dentro de un álbum. Cada sección pertenece a un álbum; un álbum puede contener varias secciones. | Orden y campos descriptivos deben aprobarse. La necesidad de álbumes sin secciones explícitas debe resolverse antes de fijar restricciones. |
| **Categoría** | Clasificación del catálogo, distinta conceptualmente de la agrupación de cromos que representa una sección. Puede clasificar álbumes o secciones según la decisión del propietario. | Recomendación: no convertirla en requisito obligatorio ni duplicar datos de sección. Definir qué clasifica y su cardinalidad antes de implementar B-08; no inferirlo del uso histórico indistinto de «categoría/sección». |
| **Cromo** | Elemento maestro que pertenece a una sección y, por esa relación, a un álbum. Contiene identidad estable, numeración/identificador visible y los datos descriptivos aprobados. Puede referenciar una imagen del catálogo. | Recomiendo un identificador interno inmutable y conservar numeración como atributo, no como identidad. Regla de unicidad de numeración, duplicados, orden, imágenes y contenido quedan pendientes. |
| **Colección personal** | Asociación de una cuenta con un álbum; contiene los registros personales de cromos. Un usuario puede tener colecciones para varios álbumes; un álbum puede tener colecciones de varios usuarios. | Recomendación V1: como máximo una colección por cuenta y álbum. El propietario debe confirmar si se necesitan varias colecciones para el mismo álbum; ediciones/variantes podrían cambiar esa cardinalidad. |
| **Registro personal de cromo** | Relación entre una colección y un cromo del mismo álbum. Contiene el valor personal usado para derivar faltantes/tengo/repetidos; no copia campos del catálogo. Una colección puede tener muchos registros y cada registro pertenece a un solo cromo de catálogo. Se recomienda como máximo un registro por pareja colección-cromo. | Recomendación para discusión: un valor de cantidad poseída no negativo por registro y derivar «me falta» (cero), «lo tengo» (una) y «repetido» (más de una). No es decisión de producto: confirmar semántica, valor inicial, transiciones, cantidades y si se requiere estado no registrado antes de implementar. |
| **Privacidad de colección** | Propiedad individual de cada colección que define si puede leerse públicamente. No controla visibilidad del perfil ni concede acceso a las demás colecciones del usuario. | V1 contempla pública/privada por colección. Valor por defecto, efecto de cambiarla y autorización asociada requieren aprobación. |
| **Enlace compartido** | Recurso que apunta a una colección y limita la vista a colección completa, faltantes o repetidos. La colección ya identifica el álbum, por lo que no se duplica como entidad independiente del catálogo. | Recomiendo separar el enlace de la colección para poder representar alcance y ciclo de vida. La generación de URL no vuelve pública por sí sola una colección privada. Caducidad, revocación, regeneración y si la visibilidad pública basta o exige un enlace activo deben decidirse. |
| **Imagen / recurso del catálogo** | Referencia a un recurso administrado del catálogo, asociada al álbum o cromo; el binario puede residir en almacenamiento de objetos si se aprueba. | Proveedor, formatos, licencias, límites y reemplazo de imágenes pendientes. No almacenar binarios como parte de las reglas de colección. |

### Relaciones resumidas

```text
Cuenta ── 1:1 ── Perfil
Cuenta ── N:M ── Rol (mediante asignación)

Álbum ── 1:N ── Sección ── 1:N ── Cromo
Categoría ── clasificación de álbum/sección (relación exacta pendiente)

Cuenta ── 1:N ── Colección ── N:1 ── Álbum
Colección ── 1:N ── Registro personal de cromo ── N:1 ── Cromo
Colección ── 1:1 ── Privacidad (o atributo conceptual equivalente)
Enlace compartido ── N:1 ── Colección + alcance de vista

Comparación = consulta derivada de dos colecciones autorizadas del mismo álbum;
              no es una entidad de intercambio ni modifica registros personales.
```

La forma física de representar roles, privacidad, enlaces e imágenes se decide con el backend aprobado. El diagrama expresa dependencias del dominio, no tablas ni cardinalidades finales allí donde se han marcado pendientes.

### Separación catálogo / datos personales

- El catálogo mantiene álbumes, secciones, categorías, cromos, numeraciones e imágenes compartidas.
- Cada colección guarda solo la asociación de una persona con un álbum y sus registros personales de cromos, además de su configuración de privacidad.
- Una corrección de nombre, portada, orden o descripción actualiza la fuente maestra que consultan las colecciones. No reescribe cantidades o estados personales.
- Un cambio que retire o sustituya un cromo necesita una política de integridad y revisión: no borrar silenciosamente el referente de registros personales. Decidir si se archiva, redirige o bloquea la edición antes de implementar borrados.
- No se crea una copia completa del álbum/cromo por usuario. Evita divergencia del catálogo y permite administración centralizada.

### Comparación informativa sin mutación

Con el mismo identificador de álbum, el backend obtiene únicamente los registros personales autorizados de la persona A y de la persona B y alinea cada par por la identidad estable del cromo:

- **A ofrece a B:** cromos con sobrantes de A que B necesita.
- **B ofrece a A:** cromos con sobrantes de B que A necesita.
- Presentar ambos sentidos independientemente; cada uno puede contener coincidencias o no.
- Cantidades visibles derivan de las reglas aprobadas para registros personales.
- El resultado es una vista calculada para esa solicitud; no se guarda un inventario fusionado ni se actualizan registros.

La comparación no implica consentimiento para exponer la colección ni que cualquier usuario autenticado pueda leer los datos de cualquier otro. Antes de implementarla, el propietario debe aprobar cómo se identifica a la contraparte y qué permiso/consentimiento habilita la lectura comparativa, además de qué datos y cantidades puede ver cada participante. Esto es un bloqueo de autorización para B-10, no una decisión que se resuelva en Angular.

## Seguridad, privacidad y operación inicial

### Identidad y autorización

- Usar la identidad administrada por el backend elegido; vincular perfil y registros al identificador estable de la cuenta autenticada.
- Aplicar mínimo privilegio y denegación por defecto para acceso a datos personales y herramientas de administración.
- Separar controles para: leer/escribir colección propia; leer una vista compartida permitida; consultar comparación en condiciones aprobadas; gestionar catálogo como rol autorizado.
- Validar permisos en el backend en cada operación, incluyendo escrituras. La visibilidad de botones y los guards solo mejoran el flujo.
- La asignación de roles administrativos requiere una autoridad y un procedimiento aprobados; no habilitar privilegios por un atributo de perfil o email sin autorización.
- No definir ahora políticas RLS. Si se selecciona Supabase, evaluar RLS para toda tabla accesible desde el cliente, con permisos explícitos por operación y pruebas negativas de acceso cruzado.

### Enlaces públicos y datos personales

- Una lectura pública devuelve solo el alcance del enlace y los datos de catálogo/lista necesarios; no filtra email, perfil privado ni otras colecciones.
- Un enlace no debe ser predecible ni sustituir la autorización. La consulta debe comprobar conjuntamente el estado de privacidad de la colección y el alcance del enlace.
- Cambiar una colección a privada debe impedir nuevas lecturas públicas; el comportamiento de enlaces guardados, caché y revocación queda por aprobar.
- Los datos de comparación requieren autorización diferenciada; no reutilizar la condición de enlace público para inferir permiso de comparación.
- Minimizar datos personales y conservar errores/logs sin secretos ni contenido privado innecesario.

### Credenciales, entornos y recuperación

- No incluir secretos ni claves privilegiadas en el bundle Angular. Publicar solo configuración pública necesaria del cliente.
- Separar desarrollo, previews y producción, con proyectos/credenciales/datos aislados según la opción elegida; no probar migraciones ni permisos con datos productivos.
- Versionar migraciones y revisar cambios antes de aplicarlos; evitar operaciones destructivas y preservar la distinción catálogo/colección.
- Antes de depender de producción, acordar monitorización, copias, restauración y responsables. Proveedor, retención y objetivos de recuperación no se fijan en este documento.
- Revisar autorización, privacidad, accesibilidad, errores y comportamiento responsive junto con cada flujo; B-15/B-16 concretan estrategia y verificaciones.

## Evolución y decisiones que conviene posponer

Diseñar límites de dominio y relaciones estables ahora; adoptar más infraestructura solo cuando un requisito medible la necesite.

| Posponer | Razón / condición para reconsiderar |
|---|---|
| Realtime, suscripciones y sincronización en vivo | No hay un flujo V1 aprobado que lo necesite; añade canales, permisos y recuperación de desconexión. |
| Microservicios, colas, eventos y múltiples APIs | El dominio inicial puede mantenerse como una aplicación y un backend gestionado; separar cuando equipos, volumen o necesidades de aislamiento lo justifiquen. |
| API propia | Reconsiderar si reglas de dominio complejas, operaciones privilegiadas o contratos estables requieren una capa servidor propia. |
| Búsqueda global e índices especializados | No es requisito V1; empezar con la consulta básica del catálogo. |
| Ediciones, variantes y catálogo avanzado | B-19; añadir solo tras una necesidad funcional y decisión sobre identidad del álbum/cromo. |
| IA/importación automática, integraciones y notificaciones | Complementarias o futuras; requieren fuentes, derechos, controles y caso de uso aprobado. |
| PWA, almacenamiento offline y sincronización de conflictos | Fuera de V1; exige decisiones de privacidad en caché y resolución de escrituras concurrentes. |
| Métricas ampliadas y escalado anticipado | Establecer primero observabilidad y mediciones de operación; no inventar presupuestos o umbrales. |
| Migración de cuentas o colecciones de la aplicación histórica | No está aprobada por el alcance; requiere análisis separado de calidad, identidad, consentimiento y correspondencia del catálogo. |

## Decisiones para aprobación y bloqueos

| Tema | Recomendación | Estado / impacto |
|---|---|---|
| Backend | Supabase como alternativa preferida para la V1, sujeta a evaluación vigente de coste, límites, operación, recuperación y permisos. | **Aprobación del propietario pendiente.** Bloquea preparar la plataforma y controles concretos de B-04/B-16; no impide revisar este modelo conceptual. |
| Modelo base | Álbum → secciones → cromos, con IDs internos estables; categorías como clasificación no obligatoria hasta aclarar su semántica; colección personal referenciada al catálogo. | **Aprobación conceptual pendiente.** Necesaria antes de B-07/B-08; no es un diseño físico. |
| Cantidad y estado | Recomendar un único valor de cantidad por cromo y derivar etiquetas visuales, sujeto a confirmar reglas de producto. | **Decisión funcional pendiente / bloqueo de B-07.** Resolver ausencia de registro, transiciones, cantidades y repetidos. |
| Cardinalidad de colección | Una colección por usuario y álbum como hipótesis V1. | **Confirmación pendiente.** Revisar si pueden coexistir colecciones del mismo álbum o varias ediciones. |
| Autorización de roles | Roles asignados explícitamente y comprobados en backend, con mínimo privilegio. | **Matriz concreta pendiente.** Necesaria antes de administración de B-08 y accesos privados. |
| Enlaces y comparación | Enlaces acotados por colección y vista; comparación derivada y sin mutaciones. | **Reglas pendientes.** Definir visibilidad por defecto, ciclo de vida/revocación de enlace y permiso/consentimiento para comparar antes de B-10. |
| Categorías/ediciones | Mantener sección como agrupación de cromos y categoría como clasificación distinta; no añadir edición/variante por defecto. | **Semántica de categorías y necesidad de extensiones pendientes.** La decisión sobre ediciones/variantes corresponde a B-19. |
| Perfil y acceso | Proveedor y campos mínimos según las necesidades aprobadas. | **Pendiente de B-05/B-03.** No diseñar perfil público como requisito. |
| Operación | Entornos aislados y migraciones versionadas; definir copias, monitoreo y recuperación antes de producción. | **Propuesta de base; proveedor, retención, RTO/RPO y procedimiento requieren decisión.** |

No hay bloqueo para entregar esta recomendación conceptual. Sí hay decisiones que deben aprobarse antes de implementar el backend, los permisos, B-07, B-08 o B-10. No empezar esas decisiones técnicas por inferencia ni convertir las recomendaciones de este documento en elecciones del propietario.

## Verificaciones documentales realizadas

- Comparación de alternativas alineada con alcance, permisos, entornos, recuperación, observabilidad, crecimiento, costes conocidos, portabilidad y capacidades operativas; sin cifras inventadas.
- Arquitectura consistente con Angular moderno + TypeScript, standalone, Router, Signals, una SPA pública/privada y Vercel inicial; React/Next.js y Django/Python no se incorporan.
- Entidades mínimas y relaciones conceptuales descritas; datos de catálogo separados de registros personales.
- Cambios del catálogo no reescriben estados personales; reglas de borrado/archivo identificadas como pendientes.
- La comparación se define como lectura derivada sin mutación; autorización para leer datos de otra persona queda pendiente.
- No se eligió backend, no se fijaron políticas RLS, no se definió SQL, ni se accedió a servicios externos o se ejecutaron cambios de infraestructura.
