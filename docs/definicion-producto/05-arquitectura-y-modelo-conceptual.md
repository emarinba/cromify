# Cromify · Arquitectura propuesta y modelo conceptual base

## Estado y propósito

Documento de resultado de **F1-03 / B-03**. Define una arquitectura viable para el alcance V1 aprobado y el modelo conceptual del catálogo y las colecciones, incorporando las decisiones de producto aprobadas.

Angular moderno + TypeScript, componentes standalone, Angular Router, Signals, una sola aplicación pública/privada y Vercel como despliegue inicial son el baseline aprobado. Supabase/PostgreSQL es el backend previsto para Kromly en su conjunto: catálogo, colecciones y servicios asociados. RLS es un requisito de protección; las políticas concretas, la autenticación y los demás detalles operativos siguen pendientes de diseño. Este documento no define el esquema SQL ni las migraciones, y no incluye código ni configuración de servicios.

## Referencias

- [Issue #11 · F1-03](https://github.com/emarinba/cromify/issues/11).
- [Instrucciones permanentes del proyecto](../../.github/copilot-instructions.md).
- [Plan de Fase 1](../plan-construccion/fase-1-preparacion-y-decisiones.md).
- [Alcance funcional V1 aprobado](03-alcance-v1-candidata.md).
- [Flujos iniciales y criterios UX/UI](04-flujos-y-sistema-ux-ui.md).

## Resumen ejecutivo

1. **Aplicación:** una SPA Angular, organizada por funcionalidades y con límites explícitos entre interfaz, lógica de aplicación y acceso a datos. Una zona pública atiende acceso y enlaces públicos; la zona privada gestiona colecciones; la administración del catálogo queda separada.
2. **Despliegue:** Vercel para la aplicación web y previews; mantener desarrollo, preview y producción separados. No se propone cambiar el proveedor inicial.
3. **Backend:** Supabase/PostgreSQL es la arquitectura prevista para Kromly en su conjunto: catálogo, colecciones y servicios asociados. RLS debe proteger datos y operaciones; las políticas concretas, la autenticación y los detalles operativos quedan para el diseño técnico.
4. **Datos y separación de dominios:** separar claramente el catálogo compartido (administrado por la plataforma) de las colecciones personales de cada usuario. Las colecciones personales referencian identidades maestras estables; las modificaciones del catálogo nunca sobrescriben el estado personal de los cromos de cada usuario.
5. **Usuarios, roles y permisos:** modelo de tres niveles (**Superadministrador (Power)**, **Administrador** y **Usuario normal**). La interfaz muestra opciones según el rol, pero la seguridad real se impone en Supabase mediante RLS y controles de backend; ningún usuario puede modificar sus propios permisos ni elevar su rol.
6. **Catálogo flexible:** un mismo modelo admite cromos en la raíz y secciones opcionales anidadas; la numeración visible no define identidad ni orden. Los datos de contenido se separan de páginas y posiciones físicas.
7. **Reglas no cerradas:** estados, transiciones y cantidades de colección, campos definitivos, unicidad de numeración, variantes en colecciones y la distinción exacta entre colección de plataforma y colección personal requieren confirmación antes de implementación.
8. **Creación y publicación:** las vías manual, importada y asistida por IA alimentan el mismo borrador y flujo de revisión. Solo un administrador (o superadministrador) aprueba y publica; la IA no puede hacerlo.
9. **Comparación y consulta de faltas:** calcularlas como lectura derivada entre usuarios de un mismo álbum, emparejadas por identidad estable del cromo; no persistir ni aplicar cambios de inventario. Un usuario normal puede consultar las faltas de otros usuarios en un mismo álbum cuando estos permitan compartir esa información, como apoyo al intercambio y sin mensajería, chat ni foro.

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
       Supabase/PostgreSQL previsto (RLS para autorización)
         ├─ Identidad y sesión
         ├─ Autorización e integridad de dominio
         ├─ Persistencia relacional del catálogo y colecciones
         └─ Almacenamiento de imágenes de catálogo, si se aprueba

Vercel: entrega de la aplicación y previews; no se le atribuye lógica de dominio
         ni sustituye Supabase/PostgreSQL como backend previsto.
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
    catalog-admin/       administración manual, importación y propuestas de álbumes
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
- Versionar cambios de persistencia en migraciones de PostgreSQL. Las migraciones, tablas, endpoints y políticas RLS concretas quedan fuera de este modelo conceptual.
- Supabase Realtime no es requisito funcional para V1; no habilitarlo por disponibilidad del proveedor. Evaluar más adelante solo ante un caso de uso que lo necesite.
- Si se requiere una operación privilegiada que no pueda autorizarse con permisos del backend, ejecutarla en un componente servidor controlado y mantener sus secretos fuera del navegador; decidir proveedor y patrón solo cuando haya ese caso de uso.

## Comparación de alternativas de backend

La comparación siguiente conserva el análisis cualitativo de alternativas realizado anteriormente. La decisión vigente para Kromly en su conjunto es Supabase/PostgreSQL, con RLS como requisito de autorización. Sin datos de tráfico, presupuesto, experiencia operativa o requisitos de recuperación, no se asignan costes, SLA ni estimaciones.

| Alternativa | Adecuación al producto | Ventajas | Costes, riesgos y operación |
|---|---|---|---|
| **Supabase: PostgreSQL + Auth + Storage y servicios integrados** | Adecuada para el modelo relacional de álbumes, colecciones y cromos. | PostgreSQL soporta relaciones y consultas derivadas; RLS proporciona la frontera de autorización requerida para el acceso desde cliente. | RLS requiere diseño y pruebas rigurosas, que no se definen aquí. Hay que verificar límites, costes, copias, restauración, regiones y condiciones de portabilidad. Realtime no es requisito funcional V1. |
| **Servicios gestionados compuestos**: PostgreSQL gestionado, identidad y almacenamiento de objetos de proveedores elegidos por separado | Alta, si se conserva PostgreSQL y se diseña una autoridad clara para autorización. | Permite elegir cada servicio por adecuación y sustituir una pieza sin cambiar toda la plataforma; conserva un modelo relacional apto para el dominio. | Más integración, configuración y supervisión entre proveedores; las identidades, permisos, logs, copias y manejo de errores atraviesan varios sistemas. Mayor carga operativa y más puntos de fallo; portabilidad no es automática y el coste total puede ser menos evidente. |
| **API/backend propio con servicios gestionados**: lógica de dominio en un servicio del proyecto más PostgreSQL y almacenamiento seleccionados | Alta en control de reglas y permisos, pero no justificada para comenzar sin necesidades que lo exijan. | Centraliza casos de uso, autorización y validación de dominio detrás de una API propia; reduce el acceso directo del cliente a datos y facilita contratos de API estables. Una futura implementación puede mantenerse en TypeScript si el propietario la aprueba. | El equipo debe construir y operar API, autenticación/integración, validación, observabilidad y despliegues además de la aplicación; más componentes, latencia y mantenimiento desde el inicio. No se incorpora Django/Python ni se selecciona framework en esta propuesta. |

### Decisión vigente y límites

Supabase/PostgreSQL es el backend previsto para Kromly en su conjunto: catálogo, colecciones y servicios asociados. RLS es obligatorio para proteger permisos en backend. Las políticas concretas, la autenticación y los demás detalles operativos siguen pendientes de diseño. La interfaz Angular puede ofrecer navegación y feedback, pero nunca sustituye las políticas. Las alternativas de la tabla quedan como referencia, no como decisiones abiertas de producto.

El diseño de políticas por tabla y operación, la asignación técnica de roles, las migraciones y la verificación de costes, límites, regiones, copias/restauración y portabilidad se concretarán antes de desplegar servicios. No exponer claves privilegiadas en cliente. Realtime e integraciones no son requisitos V1.

## Modelo conceptual de datos

### Principios

1. Los elementos del catálogo compartido (álbumes, cromos y colecciones administradas por la plataforma) son datos maestros comunes; los estados y cantidades personales son datos propios de cada usuario y de su colección personal.
2. Cada entidad tiene una identidad interna estable que no depende de su nombre visible, posición o número impreso.
3. Las relaciones de una colección personal apuntan a identidades del catálogo. Editar el catálogo no sobrescribe ni altera el estado personal de los cromos de cada usuario.
4. La consulta de faltas de otros usuarios en un mismo álbum y la comparación se calculan a partir de colecciones autorizadas cuando el titular permite compartir esa información; no producen escrituras ni incluyen mensajería, conversaciones privadas, chat ni foro.
5. Privacidad / permiso para compartir faltas, rol de plataforma (**Superadministrador (Power)**, **Administrador**, **Usuario normal**) y visibilidad del perfil son conceptos diferentes y se autorizan por separado en backend.

### Entidades y relaciones

| Entidad conceptual | Contenido y relaciones | Estado / decisiones pendientes |
|---|---|---|
| **Cuenta de autenticación** | Identidad gestionada por el proveedor aprobado (Supabase Auth); identificador de sujeto estable. Credenciales y mecanismos de acceso pertenecen al proveedor, no al modelo de perfil de Kromly. Una cuenta tiene un perfil y exactamente un rol efectivo, mutuamente excluyente. | Proveedor, métodos de acceso, recuperación, borrado y exportación de cuenta quedan pendientes. |
| **Perfil de usuario** | Datos personales mínimos necesarios para la experiencia. Relación 1:1 con una cuenta. No es el lugar para guardar estados de colección, permisos ni roles administrativos. | Campos, edición y visibilidad no están aprobados; no requerir nombre público para compartir una lista. |
| **Rol y permisos de plataforma** | Cada cuenta tiene exactamente un único rol efectivo (no se acumulan roles). Modelo de tres niveles:<br>1. **Superadministrador (Power):** tiene todos los permisos; puede nombrar y revocar administradores normales; puede haber varios superadministradores de confianza; su alta y la de otros superadministradores se realiza exclusivamente mediante scripts SQL en la base de datos.<br>2. **Administrador:** es nombrado y revocado por un superadministrador; puede crear, consultar, editar y eliminar álbumes, cromos y colecciones administradas por la plataforma; nunca puede nombrar, revocar ni elevar roles de administrador o superadministrador.<br>3. **Usuario normal:** consulta los álbumes publicados del catálogo compartido, se une a colecciones, crea y gestiona su colección personal y los estados de sus cromos, y puede consultar las faltas de otros usuarios en un mismo álbum cuando estos permitan compartir esa información; no tiene acceso a opciones de administración.<br>Ningún usuario puede modificar sus propios permisos ni elevar su rol. | La interfaz Angular muestra u oculta opciones según el rol, pero la seguridad real se impone en Supabase mediante RLS y controles de backend. Quedan pendientes el esquema técnico de asignación de roles y las políticas RLS concretas por tabla y operación (no se diseñan migraciones SQL todavía). |
| **Colección administrada por la plataforma** | Entidad o agrupación del catálogo compartido que los administradores (y superadministradores) pueden crear, consultar, editar y eliminar, y a la que los usuarios normales pueden unirse. | **Distinción pendiente:** queda por concretar en producto si una «colección administrada por la plataforma» representa una agrupación/serie por encima de los álbumes o una vista/agrupación equivalente a álbumes coleccionables publicados. Documentado como ambiguo pendiente de cierre para no inventar reglas. |
| **Álbum** | Elemento compartido identificable con una identidad interna estable y datos descriptivos aprobados. Un mismo modelo admite álbumes sencillos, medios y complejos, con o sin secciones, cromos directos y estructura física opcional. Sus portadas y recursos visuales pertenecen al catálogo. | Los campos obligatorios definitivos, fuentes, licencias y reglas de edición siguen pendientes. No añadir campos temáticos obligatorios. |
| **Elemento de estructura del álbum** | Nodo ordenado que pertenece a un álbum y puede tener una sección padre. Tiene identidad estable, tipo sección/cromo y orden independiente del código impreso. Los nodos raíz pueden ser cromos o secciones, incluso coexistir; una sección puede contener cromos y subsecciones. | La jerarquía, la opcionalidad de secciones y la coexistencia están aprobadas. La forma de presentar el orden y las validaciones de integridad se concretan en el diseño técnico. |
| **Sección / subsección** | Tipo de elemento de estructura con una relación opcional a una sección padre. Así se modelan niveles jerárquicos sin un modelo distinto por complejidad; no se exige crear secciones. | Los nombres y campos descriptivos obligatorios no están fijados. No se incorpora un sistema de categorías paralelo a las secciones; solo se reconsiderará si aparece una necesidad concreta. |
| **Cromo** | Tipo de elemento de estructura con un identificador interno estable, independiente de su identificador visible. El código visible se conserva como texto para soportar numeración numérica, alfabética o personalizada; el orden del nodo es independiente. Puede ser normal o especial, con rareza y variantes opcionales. | Campos obligatorios definitivos, reglas de unicidad/duplicidad del código y semántica de rareza/variantes quedan pendientes. |
| **Variante de cromo** | Distinción opcional vinculada a un cromo, con identidad propia si el catálogo necesita representar variantes distintas. No es obligatoria para crear cromos o álbumes. | No está decidido si una variante es un elemento coleccionable independiente ni cómo se refleja en estados personales. |
| **Página y posición física** | Representan la disposición física separada del árbol de contenido. Una página pertenece al álbum; contiene posiciones ordenables con geometría y tamaño. Las posiciones pueden asociarse a cromos o variantes y representar huecos sin asociación. | Dimensiones, sistema de coordenadas, relación entre posiciones y cromos, páginas dobles, rotaciones y composiciones especiales siguen pendientes. |
| **Propuesta de catálogo** | Vincula un álbum en borrador con su vía de creación (manual, importación o asistencia de IA) y los materiales aportados. La importación valida ficheros y presenta los datos para revisión. La IA puede investigar o preparar propuestas, no aprobar ni publicar. Las tres vías usan el mismo modelo y convergen en borrador → revisión/corrección por administrador → aprobación → publicación. | Formatos y plantillas de importación y extracción automática por IA/OCR/reconocimiento no están definidos. |
| **Colección personal** | Espacio privado de una cuenta vinculado conceptualmente a un álbum publicado; contiene los registros personales que apuntan a identidades estables de cromos de ese álbum. Separada claramente del catálogo compartido. | La cardinalidad de colecciones personales por cuenta y álbum, así como la relación exacta con la «colección administrada por la plataforma», siguen pendientes. |
| **Registro personal de cromo** | Relación entre una colección personal y un cromo del álbum correspondiente. Guarda el estado/cantidad personal sin copiar los datos maestros. Las modificaciones al catálogo nunca sobrescriben el estado personal de los cromos de cada usuario. | Semántica, estados, cantidades, valor inicial y tratamiento de variantes en la colección siguen pendientes; confirmar antes de implementar B-07. |
| **Privacidad de colección y permiso de faltas** | Propiedad/autorización individual de la colección personal que define si puede leerse públicamente o si el usuario permite compartir sus **faltas** con otros usuarios en un mismo álbum. No concede acceso a las demás colecciones del usuario ni modifica permisos de rol. | V1 contempla pública/privada por colección y compartición de faltas para intercambio. Valor por defecto, granularidad y revocación requieren aprobación. |
| **Consulta de faltas (intercambio)** | Lectura derivada sobre el mismo álbum que permite a un usuario normal consultar las faltas de otros usuarios cuando estos han permitido compartir esa información. Funcionalidad de apoyo al intercambio **sin mensajería, sin chat, sin conversaciones privadas ni foro** en el alcance actual. | Pendiente definir el nivel de detalle visible (solo lista de faltas vs. cruce con repetidos), la forma de descubrimiento de usuarios en el álbum y las políticas RLS exactas (sin diseño SQL todavía). |
| **Enlace compartido** | Recurso que apunta a una colección personal y limita la vista a colección completa, faltantes o repetidos. La colección ya identifica el álbum, por lo que no se duplica como entidad independiente del catálogo. | Recomiendo separar el enlace de la colección para poder representar alcance y ciclo de vida. La generación de URL no vuelve pública por sí sola una colección privada. Caducidad, revocación, regeneración y si la visibilidad pública basta o exige un enlace activo deben decidirse. |
| **Recurso visual del catálogo** | Referencia opcional a una portada, imagen de cromo/variante o recurso visual de página. Los recursos pertenecen al catálogo, no a las colecciones personales. | Proveedor, formatos, licencias, límites y reemplazo de recursos siguen pendientes. No almacenar binarios como parte de las reglas de colección. |

### Relaciones resumidas

```text
Cuenta ── 1:1 ── Perfil
Cuenta ── N:1 ── Rol efectivo (exactamente uno: superadmin | admin | user; mutuamente excluyentes)
  - superadmin: alta exclusiva vía scripts SQL; nombra/revoca admin
  - admin: nombrado/revocado por superadmin; gestiona catálogo compartido
  - user: catálogo publicado, colecciones personales y consulta de faltas

Catálogo compartido (administrado por admin / superadmin):
  Colección de plataforma ── (relación exacta con Álbum pendiente)
  Álbum ── 0:N ── Elemento raíz (orden común)
  Sección ── 0:N ── Elemento hijo (solo una sección puede ser padre)
  Elemento ── tipo sección o cromo
  Álbum ── 0:N ── Página ── 0:N ── Posición ── asociación a cromo/variante
  Propuesta de catálogo ── Álbum en borrador

Dominio personal (propio de cada usuario; separado del catálogo):
  Cuenta ── 1:N ── Colección personal ── N:1 ── Álbum (vínculo conceptual; relación con colección de plataforma pendiente)
  Colección personal ── 1:N ── Registro personal de cromo ── N:1 ── Cromo
  Colección personal ── 1:1 ── Privacidad y permiso de compartir faltas
  Enlace compartido ── N:1 ── Colección personal + alcance de vista

Consulta de faltas / comparación = lectura derivada de colecciones autorizadas del mismo álbum
  cuando el titular permite compartir esa información; sin mensajería, chat ni foro
  y sin mutar registros personales.
```

El diagrama expresa el modelo conceptual, no tablas ni migraciones. RLS debe proteger las operaciones de catálogo, roles y colecciones personales en Supabase; las políticas concretas, las migraciones de estas nuevas entidades y las cardinalidades marcadas como pendientes se definirán en el diseño técnico y funcional.

### Separación catálogo / datos personales

- El catálogo compartido mantiene álbumes, secciones, cromos, códigos visibles, imágenes compartidas y las colecciones administradas por la plataforma. No se incorpora un sistema de categorías paralelo a las secciones; solo se reconsiderará si aparece una necesidad concreta.
- **Distinción pendiente sobre «colección»:** los administradores pueden crear, consultar, editar y eliminar colecciones administradas por la plataforma, y los usuarios normales pueden unirse a colecciones, consultar los álbumes publicados y crear y gestionar su colección personal y los estados de sus cromos. Queda pendiente de cerrar en producto si la «colección administrada por la plataforma» es una agrupación superior al álbum o coincide con el concepto de álbum coleccionable publicado al que el usuario se une; se documenta como ambigüedad abierta antes de diseñar tablas o migraciones.
- La estructura ordenada de contenido no depende de la numeración visible. Páginas y posiciones físicas se representan por separado y pueden omitirse si el álbum no las necesita.
- Crear manualmente, importar o recibir asistencia de IA produce el mismo tipo de álbum en borrador; solo un administrador (o superadministrador) puede revisar, aprobar y publicar.
- Cada colección personal guarda solo la asociación de una persona con un álbum publicado y sus registros personales de cromos, además de su configuración de privacidad y permiso para compartir faltas. La relación con una posible colección administrada por la plataforma queda pendiente.
- Los usuarios normales solo consultan álbumes publicados y gestionan sus propios registros personales; no crean ni modifican la estructura del catálogo ni las colecciones administradas por la plataforma.
- Una corrección de nombre, portada, orden o descripción en el catálogo actualiza la fuente maestra que consultan las colecciones personales. **Nunca sobrescribe ni modifica el estado personal de los cromos de cada usuario.**
- Un cambio que retire o sustituya un cromo necesita una política de integridad y revisión: no borrar silenciosamente el referente de registros personales. Decidir si se archiva, redirige o bloquea la edición antes de implementar borrados.
- No se crea una copia completa del álbum/cromo por usuario. Evita divergencia del catálogo y permite administración centralizada.

### Consulta de faltas y comparación informativa sin mutación

Con el mismo identificador de álbum, el backend obtiene únicamente los registros personales autorizados de los usuarios participantes y los alinea por la identidad estable del cromo:

- **Consulta de faltas entre usuarios:** un usuario normal puede consultar las faltas de otros usuarios en un mismo álbum únicamente cuando esos usuarios permitan compartir esa información. Se concibe como una funcionalidad de apoyo al intercambio **sin mensajería, sin conversaciones privadas, sin chat y sin foro** en el alcance actual.
- **Lectura comparativa (A y B):**
  - **A ofrece a B:** cromos con sobrantes de A que B necesita.
  - **B ofrece a A:** cromos con sobrantes de B que A necesita.
  - Presentar ambos sentidos independientemente; cada uno puede contener coincidencias o no.
- Cantidades y estados visibles derivan de las reglas aprobadas para registros personales.
- El resultado es una vista calculada para esa solicitud; no se guarda un inventario fusionado ni se actualizan registros personales.

La existencia de esta funcionalidad no implica exposición automática de la colección ni que cualquier usuario autenticado pueda leer los datos de cualquier otro. Antes de implementarla, el propietario debe aprobar el mecanismo exacto de permiso/consentimiento para compartir faltas, qué datos mínimos se muestran para el intercambio sin mensajería y cómo se aplica en RLS. Esto es un bloqueo de autorización para B-10, no una decisión que se resuelva en Angular.

## Seguridad, privacidad y operación inicial

### Identidad y autorización

- Usar la identidad administrada por Supabase Auth; vincular perfil, roles y registros personales al identificador estable de la cuenta autenticada.
- Aplicar mínimo privilegio y denegación por defecto para acceso a datos personales, consulta de faltas de terceros y herramientas de administración.
- **Modelo de tres niveles de rol:**
  - **Superadministrador (Power):** tiene todos los permisos; puede nombrar y revocar administradores normales; pueden existir varios superadministradores de confianza; su alta y la de otros superadministradores se realiza **exclusivamente mediante scripts SQL en la base de datos**.
  - **Administrador:** es nombrado y revocado por un superadministrador; puede crear, consultar, editar y eliminar álbumes, cromos y colecciones administradas por la plataforma; nunca puede nombrar, revocar ni elevar roles de administrador o superadministrador.
  - **Usuario normal:** puede consultar los álbumes publicados del catálogo compartido, unirse a colecciones, crear y gestionar su colección personal y los estados de sus cromos, y consultar las faltas de otros usuarios en un mismo álbum cuando estos permitan compartir esa información; no tiene acceso a las opciones de administración.
- **Inmutabilidad de privilegios propios:** ningún usuario puede modificar sus propios permisos ni elevar su rol.
- **Interfaz vs. seguridad real:** Angular debe mostrar u ocultar opciones de navegación y acciones según el rol del usuario, pero la seguridad real debe imponerse en Supabase mediante RLS y controles de backend. No confiar nunca en guards, rutas o controles ocultos en cliente.
- Separar controles para: leer/escribir colección personal propia; leer una vista compartida permitida; consultar faltas de otros usuarios en el mismo álbum cuando lo permitan; gestionar el catálogo como administrador o superadministrador; y nombrar/revocar administradores exclusivamente como superadministrador.
- Validar permisos en el backend en cada operación, incluyendo escrituras.
- No habilitar privilegios administrativos por un atributo editable del perfil o email en cliente.
- Las políticas RLS finales y migraciones de estas nuevas entidades no se diseñan en este documento. Deben cubrir cada tabla accesible desde el cliente, con permisos explícitos por operación y pruebas negativas de acceso cruzado y escalado de privilegios antes de publicar datos.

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
| Reglas aún no aprobadas del catálogo | El modelo flexible, códigos visibles, cromos especiales, rarezas/variantes opcionales y representación física son V1. No cerrar campos obligatorios, unicidad de códigos ni detalles de geometría hasta aprobarlos. |
| Importación y asistencia de IA | Las tres vías de creación y su flujo común de borrador, revisión, aprobación y publicación están aprobados. Formatos, plantillas y extracción automática/OCR/reconocimiento quedan pendientes; la IA no aprueba ni publica. |
| PWA, almacenamiento offline y sincronización de conflictos | Fuera de V1; exige decisiones de privacidad en caché y resolución de escrituras concurrentes. |
| Métricas ampliadas y escalado anticipado | Establecer primero observabilidad y mediciones de operación; no inventar presupuestos o umbrales. |
| Migración de cuentas o colecciones de la aplicación histórica | No está aprobada por el alcance; requiere análisis separado de calidad, identidad, consentimiento y correspondencia del catálogo. |

## Decisiones para aprobación y bloqueos

| Tema | Recomendación | Estado / impacto |
|---|---|---|
| Backend y autorización | Supabase/PostgreSQL previsto para Kromly en su conjunto: catálogo, colecciones y servicios asociados; las reglas de permisos se aplican mediante RLS. | **Decisión de producto aprobada.** Políticas concretas por tabla/operación, autenticación, asignación de roles y demás detalles operativos siguen pendientes del diseño técnico. |
| Modelo base | Un álbum flexible con cromos y secciones opcionales jerárquicas, orden independiente del código visible, atributos especiales/rareza/variantes opcionales y disposición física separada. | **Decisión conceptual aprobada.** El esquema SQL y las restricciones físicas no se definen aquí. |
| Cantidad y estado | Recomendar un único valor de cantidad por cromo y derivar etiquetas visuales, sujeto a confirmar reglas de producto. | **Decisión funcional pendiente / bloqueo de B-07.** Resolver ausencia de registro, transiciones, cantidades y repetidos. |
| Cardinalidad de colección | Una colección por usuario y álbum como hipótesis V1. | **Confirmación pendiente.** Revisar si pueden coexistir colecciones del mismo álbum o varias ediciones. |
| Administración del catálogo y roles | Modelo de tres niveles (**Superadministrador (Power)**, **Administrador**, **Usuario normal**): alta de superadministradores solo vía scripts SQL; nombramiento/revocación de administradores solo por superadministrador; administradores gestionan catálogo y colecciones de plataforma sin poder elevar o gestionar roles administrativos; usuarios normales consultan los álbumes publicados del catálogo compartido, crean y gestionan su colección personal y los estados de sus cromos, y consultan faltas compartidas; ningún usuario puede modificar sus propios permisos. | **Decisión de producto aprobada.** Asignación técnica de roles, RPC de gestión de administradores y políticas RLS concretas pendientes de diseño técnico (sin migraciones SQL todavía). |
| Distinción colección de plataforma vs. personal | Separación estricta entre catálogo compartido y colecciones personales de cada usuario. | **Distinción pendiente.** Concretar en producto si la «colección administrada por la plataforma» a la que se unen los usuarios es una agrupación superior a los álbumes o coincide con el álbum publicado. |
| Enlaces, comparación y consulta de faltas | Enlaces acotados por colección y vista; consulta de faltas de otros usuarios en un mismo álbum cuando permitan compartir esa información, orientada a intercambio **sin mensajería, chat, conversaciones privadas ni foro**. | **Alcance base aprobado; reglas operativas pendientes.** Definir visibilidad por defecto, ciclo de vida/revocación de enlace, permiso/consentimiento para compartir faltas y detalle visible antes de B-10. |
| Importación y asistencia de IA | Entrada manual, importada o asistida converge al borrador y a revisión/corrección, aprobación y publicación por administrador. | **Flujo aprobado.** Formatos/plantillas, materiales aceptados y extracción automática por IA/OCR siguen pendientes; la IA no aprueba ni publica. |
| Disposición física | Páginas, posiciones, huecos, tamaños y composiciones están separados del árbol de contenido. | **Requisito de modelo aprobado.** Dimensiones/coordenadas, páginas dobles, rotaciones y composiciones especiales pendientes. |
| Identificadores, rarezas y variantes | ID interno estable; código impreso independiente; cromos normales/especiales y rarezas/variantes opcionales. | **Capacidades aprobadas.** Campos obligatorios, duplicidades de código y tratamiento de variantes en colecciones pendientes. |
| Perfil y acceso | Proveedor y campos mínimos según las necesidades aprobadas. | **Pendiente de B-05/B-03.** No diseñar perfil público como requisito. |
| Operación | Entornos aislados y migraciones versionadas; definir copias, monitoreo y recuperación antes de producción. | **Propuesta de base; proveedor, retención, RTO/RPO y procedimiento requieren decisión.** |

El modelo conceptual refleja las decisiones aprobadas. Las reglas que permanecen pendientes deben cerrarse antes de implementar las partes que dependen de ellas; no inferir valores ni convertir las recomendaciones anteriores en decisiones nuevas.

## Verificaciones documentales realizadas

- Comparación de alternativas alineada con alcance, permisos, entornos, recuperación, observabilidad, crecimiento, costes conocidos, portabilidad y capacidades operativas; sin cifras inventadas.
- Arquitectura consistente con Angular moderno + TypeScript, standalone, Router, Signals, una SPA pública/privada y Vercel inicial; React/Next.js y Django/Python no se incorporan.
- Entidades mínimas y relaciones conceptuales descritas; catálogo compartido (incluyendo colecciones administradas por la plataforma) separado de colecciones personales, con distinción pendiente documentada.
- Modelo de usuarios y permisos de tres niveles (Superadministrador (Power), Administrador y Usuario normal) documentado, incluyendo alta exclusiva de superadministradores vía SQL, prohibición de auto-elevación de permisos e imposición real mediante RLS y controles de backend.
- Cambios del catálogo no sobrescriben ni reescriben el estado personal de los cromos de cada usuario; reglas de borrado/archivo identificadas como pendientes.
- La consulta de faltas y la comparación se definen como lectura derivada sin mutación ni mensajería (sin chat, conversaciones privadas ni foro), sujeta a que el usuario titular permita compartir sus faltas.
- Las vías manual, importada y asistida por IA convergen en un borrador; aprobación y publicación son operaciones administrativas, nunca automáticas por IA.
- Supabase/PostgreSQL y RLS son la arquitectura prevista y el requisito de autorización; no se definieron políticas RLS, SQL ni migraciones, ni se accedió a servicios externos o se ejecutaron cambios de infraestructura.
