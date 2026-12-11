# Fase 2 · Plataforma y controles fundamentales

## Identificación y estado

- **Identificador:** F2.
- **Nombre:** Plataforma y controles fundamentales.
- **Estado:** plan detallado para revisión y aprobación del propietario. Este documento prepara el trabajo de la fase; no autoriza implementación, creación de infraestructura, modificaciones de datos ni publicación.
- **Alcance aprobado de fase:** inicio de B-04, inicio de B-16 y inicio de B-17.
- **Issues oficiales:** no se crean en esta tarea.
- **Milestone y Labels:** no se crean ni modifican en esta tarea.

## Referencias

- [Instrucciones permanentes del proyecto](../../.github/copilot-instructions.md).
- [Visión de producto y propuestas](../definicion-producto/01-vision-y-propuestas.md).
- [Backlog candidato](../definicion-producto/02-backlog-candidato.md).
- [Alcance funcional V1 candidata](../definicion-producto/03-alcance-v1-candidata.md).
- [Flujos y sistema UX/UI](../definicion-producto/04-flujos-y-sistema-ux-ui.md).
- [Arquitectura y modelo conceptual](../definicion-producto/05-arquitectura-y-modelo-conceptual.md).
- [Estrategia de pruebas y prevención de regresiones](../definicion-producto/06-estrategia-pruebas-y-regresiones.md).
- [Plan de Fase 0](fase-0-auditoria-y-planificacion.md).
- [Plan de Fase 1](fase-1-preparacion-y-decisiones.md).

## Entrada y estado de Fase 1

Las Issues de Fase 1 están cerradas y sus entregables documentales están disponibles:

| Issue | Estado | Entregable requerido |
|---|---|---|
| [#9 · F1-01](https://github.com/emarinba/cromify/issues/9) | Cerrada | Alcance V1 candidata. |
| [#10 · F1-02](https://github.com/emarinba/cromify/issues/10) | Cerrada | Flujos iniciales y sistema UX/UI mobile-first. |
| [#11 · F1-03](https://github.com/emarinba/cromify/issues/11) | Cerrada | Arquitectura propuesta y modelo conceptual base. |
| [#12 · F1-04](https://github.com/emarinba/cromify/issues/12) | Cerrada | Estrategia inicial de pruebas y prevención de regresiones. |

F2 puede planificarse, pero no puede declarar el backend ni la infraestructura como aprobados. Supabase sigue siendo una propuesta inicial. También quedan pendientes las reglas de cantidades, privacidad, roles, acceso y comparación.

## Objetivo

Definir y construir progresivamente la base técnica y operativa sobre la que se desarrollarán las fases funcionales de Cromify.

El resultado debe permitir:

- crear una aplicación Angular mantenible y verificable;
- separar claramente zonas públicas, privadas y administrativas;
- mantener identidad, datos y permisos fuera del navegador como autoridad final;
- usar entornos aislados sin datos ni secretos productivos;
- ejecutar controles repetibles de análisis, compilación, pruebas y revisión;
- preparar una línea inicial de errores, registros, monitorización y recuperación;
- incorporar accesibilidad y rendimiento desde el diseño de la base;
- evitar anticipar colecciones, administración avanzada, descubrimiento público, PWA u otros trabajos de fases posteriores.

## Alcance

### Incluido

1. Concretar la arquitectura técnica de frontend dentro del baseline aprobado.
2. Evaluar alternativas de backend y formular una recomendación para decisión del propietario.
3. Definir entornos y separación de datos y configuración.
4. Establecer la estructura inicial, convenciones y gestión transversal de errores.
5. Preparar los controles iniciales de identidad, autorización y secretos.
6. Seleccionar o proponer herramientas de calidad y automatización sin exceder el alcance aprobado.
7. Preparar una primera línea de monitorización, registro de errores y recuperación.
8. Establecer líneas base iniciales de responsive, accesibilidad y rendimiento.
9. Descomponer B-04, B-16 y B-17 en Issues pequeñas y verificables.

### Exclusiones

- Implementar en esta fase cuenta, perfil, catálogo, colecciones, compartición o comparación funcional.
- Crear migraciones físicas, tablas, políticas RLS, endpoints o datos cuando no exista una decisión aprobada.
- Modificar el modelo de datos o ejecutar migraciones contra una base existente.
- Acceder a Supabase, Vercel u otro servicio externo para crear proyectos, secretos o recursos.
- Instalar dependencias o configurar infraestructura antes de aprobar el plan y las decisiones correspondientes.
- Implementar PWA/offline, búsqueda global, IA, integraciones, analytics avanzado o catálogo de ediciones/variantes.
- Fijar umbrales numéricos de rendimiento, cobertura, recuperación o accesibilidad que no hayan sido aprobados.
- Crear Issues, Milestones, Labels o elementos de Project.
- Modificar otros documentos, hacer migraciones, desplegar, fusionar ramas, publicar o realizar commits/push/merge.

## Decisiones aprobadas y propuestas

| Área | Estado | Decisión |
|---|---|---|
| Frontend | Aprobado | Angular moderno con TypeScript, componentes standalone, Angular Router y Signals. |
| Aplicación | Aprobado | Una SPA con zonas pública, privada y administrativa. |
| Despliegue | Aprobado | Vercel como plataforma inicial de la aplicación web y previews. |
| Backend | Pendiente | Supabase es una propuesta preferente a evaluar, no una decisión aprobada. |
| Modelo físico de datos | Pendiente | No crear tablas, migraciones o políticas hasta decidir el backend y aprobar las reglas de dominio. |
| Identidad y métodos de acceso | Pendiente | Decidir proveedor, métodos, recuperación y perfil en B-05/B-03 antes de implementar identidad funcional. |
| Herramientas de pruebas/CI | Pendiente | Definir runner, linters, E2E y automatización mediante evaluación técnica tras fijar la versión y base Angular. |
| Enfoque cloud-first | Requisito aprobado; configuración pendiente | Desarrollo/construcción y pruebas remotos; previews Vercel accesibles por URL; demo estable separada; producción aislada. No instalar ni ejecutar herramientas de desarrollo en el Mac. Proveedores, proyectos, credenciales y servicios adicionales siguen pendientes de aprobación. |
| Accesibilidad | Pendiente de aprobación | WCAG 2.2 AA se mantiene como objetivo propuesto, no como conformidad declarada. |
| Rendimiento, alertas y recuperación | Pendiente | Definir escenarios y objetivos medibles antes de fijar umbrales. |

## 1. Arquitectura técnica definitiva

### Frontend aprobado

La nueva aplicación será una SPA Angular moderna dentro de una única entrega:

- TypeScript con comprobación estricta adecuada al proyecto.
- Componentes standalone como unidad funcional principal.
- Angular Router para navegación pública, privada y administrativa.
- Signals para estado efímero de presentación y derivado de sesión.
- Organización por funcionalidades dentro de `src/app/`, con límites claros entre presentación, casos de uso y acceso a datos.
- Lazy loading solo cuando aporte separación funcional y peso inicial real.
- Sin gestor de estado global ni caché persistente hasta que un flujo medible lo justifique.

Estructura conceptual mínima:

```text
src/app/
  core/                    identidad visible, configuración y errores transversales
  shared/                  componentes y utilidades sin reglas de dominio
  features/
    access/
    catalog/
    collections/
    sharing/
    comparison/
    catalog-admin/
  app.routes.ts
```

Esta estructura es una guía. No obliga a una carpeta por pantalla ni exige extraer una capa antes de que exista una responsabilidad real. Los componentes deben evitar conocer permisos o esquemas del proveedor; los servicios de funcionalidad coordinan casos de uso y delegan persistencia en adaptadores.

### Límites y flujo de datos

```text
Navegador
  -> Angular Router / componentes standalone
  -> Servicios de funcionalidad
  -> Adaptador de acceso a datos
  -> Backend aprobado
  -> Catálogo / cuentas / colecciones / permisos

Vercel -> entrega de la aplicación y previews
```

Las responsabilidades serán:

- el frontend presenta navegación, validación inmediata, estados y accesibilidad;
- los guards sirven para navegación y UX, no como autorización;
- el backend valida identidad, autorización e integridad en toda operación;
- el modelo persistente separa catálogo compartido de colección y registros personales;
- los errores se transforman y presentan sin aparentar éxito ante fallos.

### Criterios de aceptación

- Existe una estructura inicial documentada y coherente con las zonas publicadas por la navegación.
- Las rutas públicas, privadas y administrativas tienen límites visibles y dependencias separadas.
- La navegación no duplica reglas de autorización ni mezcla datos públicos y privados.
- El estado efímero usa Signals y no introduce una tienda global sin necesidad demostrada.
- Los servicios de datos tienen una frontera explícita que permite sustituir o adaptar el backend sin mezclar esquemas en componentes.
- El build puede verificar tipos, dependencias y configuración sin incluir secretos.

### Pruebas verificables

- Comprobación de tipos y build en una máquina limpia.
- Pruebas de componentes de rutas públicas/privadas y estados de carga, vacío, error y éxito.
- Prueba negativa de navegación privada sin sesión.
- Revisión manual responsive y de teclado de los patrones base.
- Verificación documentada de que el bundle no contiene claves privilegiadas.

## 2. Backend y persistencia

### Comparación de alternativas

| Alternativa | Adecuación | Beneficio inicial | Coste y riesgo |
|---|---|---|---|
| **Supabase: PostgreSQL, Auth, Storage y gestión integrada** | Alta para álbumes, secciones, cromos y colecciones relacionales; puede cubrir identidad y archivos. | Menor integración inicial, PostgreSQL relacional, Auth y Storage en una sola plataforma. | Configuración y pruebas rigurosas de permisos; RLS si se aprueba; dependencia de SDK/API; costes, límites, regiones, copias, restauración y portabilidad deben verificarse con información vigente. Realtime no debe activarse por defecto. |
| **Servicios gestionados compuestos** | Alta si se conserva PostgreSQL y se define una identidad y autorización claras. | Permite escoger y sustituir proveedores por pieza. | Integrar identidad, datos, archivos, secretos, logs y backups; más proveedores, puntos de fallo y operación. |
| **API/backend propio con PostgreSQL** | Alta en control y contratos, pero no proporcionada a la primera fase sin una necesidad real. | Centraliza reglas, validación y operaciones privilegiadas; ofrece una API estable propia. | Construir identidad/integración, permisos, despliegue, observabilidad y recuperación además del frontend. Más mantenimiento, componentes y riesgo. |

**Recomendación inicial:** someter Supabase como opción preferida para V1, sin aprobarla aún. Es la alternativa proporcional si el propietario confirma que sus costes, límites, regiones, backups, restauración y portabilidad son aceptables. No se recomienda Django/Python ni una API propia como requisito inicial.

Condiciones previas a aprobar Supabase:

1. Confirmar información vigente de plan, límites, costes y regiones.
2. Confirmar estrategia de backups, restauración y responsabilidad operativa.
3. Aprobar el modelo conceptual de catálogo y las reglas de privacidad.
4. Diseñar la matriz de permisos antes de crear políticas o tablas.
5. Definir si RLS se usa para acceso directo desde el cliente y cómo se prueban sus denegaciones.
6. Mantener secretos privilegiados fuera de Angular y de variables públicas.

Hasta obtener una decisión, no se seleccionará ni invocará un proveedor como realidad aprobada.

### Secuenciación backend

No iniciar diseño físico hasta que existan:

- decisión de alternativa;
- necesidad funcional aprobada;
- modelo conceptual base;
- matriz de autenticación y autorización;
- datos sintéticos de prueba;
- estrategia de entorno.

Una vez aprobada la plataforma, el primer trabajo backend puede limitarse a una esqueleto seguro que prepare identidad y persistencia sin incorporar B-05/B-07/B-08 completos.

### Criterios de aceptación

- Existe una decisión escrita: Supabase aprobado, alternativa seleccionada o bloque pendiente.
- La alternativa aprobada tiene una tabla de condiciones, costes conocidos, operación y salida/portabilidad.
- La arquitectura distingue catálogo común y registros personales.
- Ningún permiso se delega únicamente al cliente.
- La decisión de RLS o control servidor está documentada solo si corresponde al proveedor seleccionado.
- Las migraciones quedan como una responsabilidad futura versionada; no se ejecutan en F2.

### Pruebas verificables

- Prueba documental de que no hay claves privilegiadas en el bundle.
- Prueba positiva y negativa de una frontera de permiso representativa una vez exista backend.
- Prueba de que datos públicos y privados no se mezclan en fixtures o respuestas.
- Prueba de que operaciones fallidas no aparecen como éxito.

## 3. Entornos y configuración

### Entornos previstos

| Entorno | Uso | Datos | Configuración | Estado |
|---|---|---|---|---|
| **Edición de fuentes (habitual)** | Copilot modifica archivos fuente desde VS Code en el Mac; los cambios se suben a GitHub. | Solo código y fixtures sintéticas; nunca datos productivos. | No instalar ni ejecutar Node.js, npm, Angular CLI, dependencias o herramientas de compilación en el Mac. StackBlitz/WebContainers no forman parte del flujo. | Flujo aprobado; edición local de fuentes no significa ejecución local del toolchain. |
| **Build y Preview de Vercel (habitual)** | Desde los cambios de GitHub, Vercel instala dependencias, compila Angular y despliega la Preview; sus logs permiten diagnosticar y corregir fallos con Copilot. | Datos sintéticos separados de producción. | Vercel Hobby y presupuesto de 0 €; detener si cuota/condiciones no bastan, sin habilitar facturación. | Configuración de Vercel corresponde a F2-08; no se crea ni configura en F2-02. El propietario revisa las URLs de Preview en navegador, ordenador y móvil. |
| **Codespaces (opcional)** | El propietario puede configurar y usar puntualmente Codespaces por su cuenta. | Código y fixtures sintéticas; nunca datos productivos. | Solo cuota gratuita personal; no es requisito para desarrollar, compilar, probar ni cerrar F2-02. No crear ni configurar desde esta fase. | Opción independiente, no bloqueante. Si se agota la cuota gratuita, detener su uso; no habilitar facturación. |
| **Pruebas automatizadas remotas** | Chequeos que se definan en F2-07; GitHub Actions puede usarse para análisis/tipos/pruebas si mantiene coste cero. | Fixtures sintéticas reiniciables, sin usuarios reales. | Runners estándar gratuitos para repositorio público; credenciales/datos/servicios aislados de producción. | No sustituye el build/Preview de Vercel ni es requisito Codespaces; integración real espera a F2-04. |
| **Demo estable** | URL persistente de Preview de Vercel asociada a la rama `demo`, distinta de previews por cambio y producción. | Datos sintéticos, reiniciables y aislados. | Sin compra de dominio ni servicios de pago. | Definido en F2-03; provisión posterior solo mediante las autorizaciones previstas. |
| **Producción** | Servicio público y datos reales, cuando se autorice una publicación. | Datos reales y backups controlados. | Credenciales y servicios exclusivos de producción; solo configuración pública en Angular. | Fuera de F2 hasta autorización explícita. |

### Reglas de separación

- Copilot puede editar los archivos fuente desde VS Code en el Mac; Node.js, npm, Angular CLI, dependencias y herramientas de build no se instalan ni ejecutan localmente.
- Vercel realiza la instalación de dependencias, compilación Angular y despliegue de Preview desde los cambios subidos a GitHub. Los logs de Vercel se usan para diagnóstico; el propietario revisa las URLs desde navegador, ordenador y móvil.
- Codespaces es opcional, lo puede configurar el propietario por su cuenta y no es requisito para F2-02. StackBlitz/WebContainers quedan excluidos del flujo previsto.
- Ningún entorno de pruebas, preview o demo puede apuntar a producción ni usar sus credenciales.
- Los datos reales no se copian a pruebas, preview o demo.
- Las credenciales, conjuntos de datos y servicios de pruebas se mantienen aislados de producción; el mecanismo concreto se decide antes de aprovisionar servicios.
- Los fixtures deben representar al menos visitante anónimo, dos coleccionistas elegibles y una cuenta administrativa.
- Las migraciones se consideran cambios revisables y versionados; no se aplican automáticamente a producción sin procedimiento aprobado.
- Las configuraciones públicas y privadas se distinguen en documentación y acceso.
- Las ramas y variables de CI deben tener permisos mínimos.
- La estrategia no implica crear ahora proyectos, servicios, entornos ni despliegues en Vercel; esas decisiones y autorizaciones quedan pendientes.

### Criterios de aceptación

- Está definido el flujo de edición de fuentes con Copilot en VS Code del Mac, subida a GitHub y construcción/Preview remota en Vercel; no se ejecuta toolchain local.
- Vercel genera la Preview y los logs de build; el propietario puede revisar la URL en navegador, ordenador y móvil cuando F2-08 esté preparada.
- Codespaces es opcional y no es requisito para desarrollar, compilar, probar ni cerrar F2-02.
- Están definidos los límites de pruebas automatizadas remotas, preview por URL, demo estable y producción.
- Pruebas, preview y demo usan datos y credenciales separados de producción; ningún entorno no productivo puede escribir en ella.
- La demo estable es distinguible de una preview temporal y de producción.
- Las cuentas de prueba y fixtures están identificadas sin datos personales reales.
- Los cambios de producción necesitan autorización, revisión y protección.

### Pruebas verificables

- Revisar la matriz de entornos, credenciales, servicios y datasets para confirmar separación de pruebas/preview/demo frente a producción.
- Comprobar que las variables públicas no incluyen claves privilegiadas y que los entornos remotos no reciben credenciales productivas.
- Verificar por navegador que una preview usa una URL no productiva y datos sintéticos una vez F2-08 esté autorizada y configurada.
- Ejecutar persistencia, fixtures o migraciones solo en servicios aislados después de F2-04 y de una autorización específica; no aprovisionar ni modificar servicios en esta planificación.
- Confirmar que los datasets sintéticos de pruebas pueden reinicializarse sin afectar demo o producción.

## 4. Base técnica y convenciones

### Base inicial de proyecto

Preparar, una vez aprobada la fase:

- estructura Angular moderna con alias o límites claros solo si aportan mantenimiento real;
- scripts documentados para instalar, iniciar, comprobar tipos, analizar, construir y probar, ejecutados únicamente en entornos remotos;
- configuración de formato y linting compatible con la versión Angular aprobada;
- reglas de imports y organización por funcionalidades;
- configuración de entornos de Angular sin secretos;
- manejo centralizado de errores y estados visibles;
- borrado de código inicial que no represente funcionalidades futuras.

No añadir abstracciones prematuras para repositorios, plugins de datos o internacionalización hasta que exista una necesidad medible.

### Gestión de errores

Toda operación relevante debe diferenciar:

- carga;
- vacío válido;
- éxito confirmado;
- rechazo esperado;
- error recuperable;
- error inesperado.

Los servicios no deben transformar fallos en cero, lista vacía o éxito. Los componentes muestran mensajes comprensibles y conservan contexto seguro. Los logs excluyen secretos, contraseñas, tokens, datos personales innecesarios y contenido privado no requerido.

### Convenciones

- nombres explícitos de componentes, servicios y casos de uso;
- código frontend no debe contener reglas de autorización como única protección;
- fixtures sintéticos versionados y no usuarios reales;
- pruebas cercanas a su funcionalidad;
- no duplicar modelos de dominio por conveniencia si el adaptador de datos puede traducir de forma clara;
- cambios de migración, permisos o infraestructura requieren revisión separada.

### Criterios de aceptación

- Las fuentes iniciales pueden editarse con Copilot desde VS Code en el Mac y subirse a GitHub sin instalar ni ejecutar el toolchain localmente.
- Vercel instala dependencias, compila Angular y despliega la Preview; los logs y el resultado son consultables para diagnóstico. Chequeos automatizados adicionales se ejecutan remotamente si se acuerdan en F2-07.
- Los scripts producen resultados reproducibles en Vercel y en CI remoto para comprobaciones que existan.
- Los errores tienen estados visibles y una transformación centralizada documentada.
- No hay secretos versionados ni valores de producción.
- Las convenciones necesarias están aplicadas en los archivos iniciales y documentadas sin imponer complejidad innecesaria.

### Pruebas verificables

- Inicio reproducible del espacio remoto desde dependencias declaradas.
- Build limpio y comprobación de tipos.
- Prueba de componentes para carga, vacío, éxito y error.
- Análisis de configuración para detectar secretos o credenciales en el repositorio.
- Prueba de reintento seguro que conserve contexto cuando una operación pueda ser repetida.

## 5. Seguridad inicial

### Identidad y autorización

El backend aprobado será la autoridad para:

- identidad y sesión;
- asociación de cuentas con perfiles;
- lectura/escritura de colecciones propias;
- lectura pública limitada de enlaces;
- operaciones administrativas;
- permisos de comparación.

Los roles concretos no se inventan. Se propone como hipótesis mínima coleccionista y administrador de catálogo, pero cada operación, asignación y aprobación requiere decisión. No se hereda el rol histórico basado en email.

La interfaz puede ocultar acciones no autorizadas y mantener guards de navegación, pero nunca como sustituto de controles backend.

### Datos y secretos

- Minimizar datos personales.
- Separar perfil de colección y datos privados.
- Aplicar denegación por defecto y mínimo privilegio.
- No incorporar claves privadas o privilegiadas al bundle Angular.
- Mantener los secretos fuera del código y de la documentación.
- Limitar las credenciales de CI, preview y pruebas.
- Definir borrado/exportación solo cuando los flujos aprobados lo requieran.

### Controles pendientes

- métodos de acceso y recuperación;
- persistencia y caducidad de sesión;
- matriz de roles y asignación administrativa;
- política pública/privada por colección;
- alcance y ciclo de vida de enlaces;
- consentimiento y autorización para comparar;
- almacenamiento y tamaño de imágenes del catálogo;
- RLS y políticas físicas, solo si se aprueba el backend correspondiente.

### Criterios de aceptación

- Existe una matriz funcional de sujeto, operación y resultado permitido/denegado.
- Ningún usuario puede leer o escribir datos privados ajenos mediante UI o llamadas directas.
- Las herramientas administrativas están protegidas fuera del cliente.
- Los secretos no se encuentran en el repositorio, bundle ni logs.
- Las políticas concretas quedan como decisiones pendientes hasta aprobación.

### Pruebas verificables

- Acceso anónimo denegado a rutas privadas y datos privados.
- Usuario autenticado sin administración denegado ante operaciones administrativas.
- Colección privada no expuesta por su identificador o enlace público.
- Escritura ajena rechazada en el backend.
- Búsqueda del bundle para detectar claves privilegiadas.
- Revisión de logs sintéticos para asegurar que no contienen secretos ni datos innecesarios.

## 6. Calidad, análisis y automatización

### Herramientas recomendadas para evaluar

La selección final corresponde a una Issue técnica posterior una vez fijada la versión Angular.

| Función | Recomendación candidata | Criterio de decisión |
|---|---|---|
| Unitarias y componentes | Runner compatible con Angular moderno y TypeScript. | Determinismo, compatibilidad, velocidad y soporte mantenido. |
| E2E | Playwright o alternativa compatible Angular. | Navegación fiable, previews, trazabilidad y bajo mantenimiento. |
| Lint y formato | Angular ESLint y formato acordado. | Reglas mantenibles y sin dependencias obsoletas. |
| CI | GitHub Actions. | Integración con GitHub, PR, secretos y entornos; coste operativo razonable. |
| Build | Angular CLI. | Compilación tipada y reproducible. |
| Cobertura | Medición inicial opcional sin umbral numérico. | Usar trazabilidad requisito-riesgo-prueba, no porcentajes inventados. |

### Progresión mínima

- Unitarias para lógica pura una vez aprobadas las reglas.
- Componentes para formularios, estados y atributos observables.
- Integración para navegación, identidad y persistencia después de seleccionar backend.
- E2E solo para recorridos P0 completos y pocos recorridos críticos.
- Pruebas manuales de móvil/escritorio, teclado/foco y estados visuales.

### Puerta inicial de CI

Para aceptar la base, una PR puede ejecutar al menos:

1. restauración reproducible de dependencias;
2. comprobación de tipos;
3. linting si fue aprobado;
4. build;
5. pruebas iniciales de unitarias/componentes;
6. una revisión de configuración/secreto;
7. evaluación de preview solo si ya existe la infraestructura aprobada.

No se exige una suite E2E completa ni cobertura porcentual en la base inicial.

### Criterios de aceptación

- La versión Angular aprobada determina herramientas compatibles.
- Todas las comprobaciones tienen propósito, comando y criterio de resultado.
- La CI falla ante tipos, lint, build o pruebas fallidas según alcance acordado.
- Los fallos son visibles en la PR y no se silencian.
- E2E usa preview o entorno aislado, nunca producción.

### Pruebas verificables

- Crear una falla de prueba intencional en una rama/PR y verificar desde el entorno remoto que el chequeo falla.
- Ejecutar build y tipo sobre el código inicial sin servicios externos.
- Verificar que no se ejecutan migraciones ni se accede a datos reales desde CI.
- Registrar qué pruebas P0 cubre el conjunto inicial y cuáles siguen bloqueadas por backend/reglas.

## 7. Operación inicial

### Preparar ahora

- estructura de registro estructurado sin datos sensibles;
- identificación de un canal de revisión de errores;
- clasificación mínima de errores esperados y inesperados;
- documentación de responsables y contacto operativo;
- inventario de servicios y dependencias;
- procedimiento inicial de respuesta a errores del frontend;
- registro de despliegues y fallos de build;
- separación de logs por entorno;
- política inicial de retención y acceso pendiente de aprobación;
- documentación de cómo verificar una restauración en entorno aislado.

### Completar antes de publicar

- proveedor y configuración de monitorización;
- alertas sobre disponibilidad y fallos críticos acordados;
- backups y restauración de datos;
- objetivos de recuperación (RTO/RPO) aprobados;
- prueba representativa de restauración de aplicación y datos;
- responsables operativos y procedimiento de escalado;
- revisión de costes y límites del proveedor;
- revisión de datos personales y retención.

### Copias y recuperación

No presuponer proveedor, frecuencia, retención ni precios. El plan debe:

1. registrar quién configura y puede restaurar;
2. separar la restauración de aplicación de la restauración de datos;
3. usar entorno aislado para las pruebas;
4. verificar integridad e integraciones después de restaurar;
5. no ensayar una restauración destructiva sobre producción;
6. documentar el resultado y las limitaciones.

### Criterios de aceptación

- Los logs operativos no contienen secretos ni datos innecesarios.
- Errores relevantes son distinguibles de éxito vacío o cero.
- Existe un procedimiento de revisión y escalado.
- Las pruebas de restauración están planificadas pero no ejecutadas sin entorno aprobado.
- B-17 permanece abierto hasta completar y verificar lo requerido antes de producción.

### Pruebas verificables

- Simular un error representativo y comprobar que aparece con contexto operativo suficiente sin exponer datos privados.
- Verificar que logs y monitorización están separados por entorno.
- Ejecutar una restauración sintética en entorno aislado cuando el proveedor esté aprobado.
- Revisar que los permisos de lectura de logs siguen mínimo privilegio.

## 8. Accesibilidad y rendimiento

### Accesibilidad inicial

F2 debe preparar patrones y verificaciones, no declarar conformidad:

- etiquetas y nombres textuales de acciones y campos;
- foco visible y orden lógico;
- navegación con teclado;
- estados no comunicados solo por color;
- contraste verificable;
- texto alternativo para imágenes cuando tengan significado;
- notificaciones accesibles para cambios importantes;
- áreas táctiles y separación suficientes;
- revisión móvil, escritorio y ancho intermedio.

El objetivo propuesto es WCAG 2.2 nivel AA, sujeto a aprobación y evaluación del propietario.

### Rendimiento inicial

F2 establecerá un método, no cifras inventadas:

- medir carga inicial de build/preview representativo;
- registrar navegación y operación principal una vez exista backend;
- separar resultado de medición de objetivo de aceptación;
- evitar optimizaciones anticipadas sin datos;
- comprobar estados lentos, errores y reintentos sin degradar UX;
- no introducir PWA, cachés complejas, CDN adicional o indicadores globales sin necesidad.

### Criterios de aceptación

- Los componentes base tienen nombres, etiquetas y foco observables.
- Los estados de interfaz tienen alternativas no dependientes del color.
- Las medidas se documentan con entorno, método y resultado.
- No se afirma conformidad o cumplimiento de objetivo sin evaluación correspondiente.
- Las decisiones de umbral quedan pendientes y trazables.

### Pruebas verificables

- Revisión manual de teclado en navegación y formularios base.
- Revisión de foco al cambiar rutas o cerrar diálogos.
- Comprobación automatizada limitada a atributos/estructuras que el runner permita.
- Medición repetible de carga de la base en un entorno aislado.
- Revisión responsive en móvil, escritorio y ancho intermedio.

## 9. Trabajo por bloques y dependencias

| Orden | Bloque | Trabajo | Dependencia | Resultado |
|---|---|---|---|---|
| 1 | Aprobaciones de entrada | Confirmar estado de Fase 1, alcance y pendientes que bloquean B-04. | Ninguna. | Lista explícita de decisiones aprobadas y bloqueos. |
| 2 | Arquitectura frontend | Resolver el baseline Angular, estructura, organización y límites de funcionalidad. | Decisiones frontend aprobadas. | Baseline técnico sin implementación funcional. |
| 3 | Entornos de build y Preview | Mantener aprobada la estrategia de Vercel Hobby con presupuesto 0 €, definir aislamiento de previews/demo/producción y dejar Codespaces como opción personal no necesaria. | Arquitectura frontend. | Flujo Copilot/VS Code → GitHub → build y Preview en Vercel documentado; no se aprovisiona servicio en esta planificación. |
| 4 | Base Angular y rutas vacías | Preparar el esqueleto Angular, Router, Signals y estructuras de zona pública, privada y administrativa editando fuentes con Copilot desde VS Code en el Mac, y subir los cambios a GitHub. | Solo arquitectura frontend (F2-01); no depende de F2-03 ni del backend. | Fuente base en GitHub sin ejecutar herramientas locales; Vercel la compilará y desplegará cuando F2-08 esté preparada. Sin funcionalidades de Fase 3. |
| 5 | Decisión de backend | Comparar Supabase y alternativas con información vigente y resolver la elección. | B-03 cerrado; presupuesto, costes y operación disponibles. | Backend aprobado o bloqueo escrito. |
| 6 | Preview, pruebas de navegador y demo | Preparar en Vercel la build/Preview de la base y comprobar sus URLs; separar preview, demo y producción. Integración persistente solo tras F2-04. | Base Angular y estrategia de entornos F2-03; autorización específica antes de aprovisionar. | Vercel instala, compila y despliega Preview; revisión desde navegador/ordenador/móvil. No se requiere Codespaces. |
| 7 | Adaptador de datos inicial | Definir sustitutos controlados y, después de F2-04, la frontera real de acceso y errores. | Base Angular; integración real dependiente de F2-04. | Interfaz aislada de SDK y respuestas externas. |
| 8 | CI y calidad | Definir chequeos automatizados adicionales si se necesitan, diferenciándolos del build/Preview habitual en Vercel. | Versión Angular y estructura base. | Chequeos remotos reproducibles dentro de 0 €; no duplicar build de Vercel sin necesidad aprobada. |
| 9 | Seguridad inicial | Preparar fronteras técnicas de identidad y autorización. | Base Angular y backend aprobado o decisión escrita; matriz de permisos pendiente. | Guards y puntos de integración definidos sin desarrollar cuentas ni roles funcionales. |
| 10 | Registro y monitorización | Preparar logs, canal de errores y límites de datos. | Entornos acordados y proveedor seleccionado. | Primeras señales operativas sin datos sensibles. |
| 11 | Accesibilidad y rendimiento | Incorporar patrones, medición y revisión manual. | Base frontend; backend solo para mediciones representativas. | Línea base documentada sin umbrales inventados. |
| 12 | Cierre de fase | Ejecutar aceptación, documentar pendientes y preparar Issues de F3. | Bloques anteriores pertinentes. | F2 lista para revisión sin iniciar funciones de F3. |

**Ruta crítica:** F2-01 → F2-02 prepara con Copilot/VS Code los archivos fuente base y los sube a GitHub, sin instalar ni ejecutar el toolchain en el Mac. F2-03 define en paralelo las condiciones gratuitas y separación de entornos; no bloquea la edición de fuentes de F2-02. Con ambas bases, F2-08 prepara Vercel Hobby para instalar dependencias, compilar y desplegar Preview; el propietario revisa esa URL en ordenador y móvil. Codespaces es opcional, no es un prerequisito ni una condición de cierre de F2-02. En paralelo, F2-04 resuelve el backend → cualquier integración persistente espera esa decisión.

**Trabajo que no debe esperar al backend ni a F2-03:** edición de archivos fuente con Copilot desde VS Code, estructura Angular y rutas vacías públicas/privadas/administrativas, estados base y subida a GitHub. No se ejecutan localmente build, pruebas, lint ni tipos; Vercel valida la compilación al habilitarse la Preview y los chequeos automatizados adicionales se definen en F2-07.

**Trabajo que sí espera a F2-03/F2-08:** configurar Vercel Preview bajo las condiciones aprobadas y comprobar su URL. **Trabajo que sí espera a F2-04:** integración real con proveedor, pruebas de persistencia, configuración de un entorno de prueba proveedor-específico y preview con datos persistentes.

**Decisiones de aprovisionamiento pendientes:** configuración concreta de Vercel dentro de Hobby y 0 €, y servicios de pruebas/datos. Codespaces queda opcional bajo decisión del propietario; esta fase no lo crea ni configura. No crear servicios de pago ni habilitar facturación.

**Bloqueos reales:**

- backend no aprobado;
- reglas de producto pendientes;
- matriz de permisos sin aprobar;
- objetivos de operación y recuperación sin aprobar;
- umbral WCAG/rendimiento sin aprobar;
- proveedor o límites de coste no verificados.

## 10. Estrategia de pruebas de Fase 2

F2 debe aplicar la estrategia F1-04 de forma proporcional:

| Nivel | Uso en F2 | Ejemplo |
|---|---|---|
| Unitarias | Lógica pura y transformaciones deterministas. | Transformación de errores y derivación de rutas visibles una vez haya reglas. |
| Componentes | Estados, formularios base y navegación. | Ruta protegida sin sesión, carga, vacío, error y éxito. |
| Integración | Fronteras entre frontend, identidad, datos y permisos. | Después de aprobar backend y una integración representativa. |
| E2E | Solo recorridos críticos aislados. | Acceso/salida y navegación privada cuando B-05 existe; no es requisito completo en F2. |
| Manual | Responsive, teclado, foco y aspecto. | Base móvil/escritorio y estados de interfaz. |

No usar datos reales ni producción para probar F2. Vercel ejecuta la instalación, build y despliegue de Preview con la configuración que se prepare en F2-08; la revisión se hace mediante URL. Los chequeos automatizados adicionales se ejecutan remotamente si se aprueban en F2-07. Codespaces es opcional, no es requisito y no se crea ni configura como parte de esta planificación. No se crean proyectos, servicios ni despliegues en esta planificación.

## 11. Criterios de aceptación globales

F2 podrá proponerse para cierre cuando:

1. F2-01 haya fijado el baseline frontend y F2-04 haya aprobado el backend o registrado su bloqueo y condiciones.
2. La arquitectura Angular representa el baseline aprobado y distingue responsabilidades sin complejidad prematura.
3. El flujo distingue edición de fuentes con Copilot en VS Code del Mac (sin toolchain local), subida a GitHub, build/Preview en Vercel, diagnóstico con logs y revisión por URL; pruebas remotas, demo estable y producción tienen separación de datos, credenciales y servicios.
4. El proyecto base se compila y despliega mediante Vercel; las comprobaciones automatizadas adicionales se ejecutan remotamente si se definen en F2-07, sin herramientas locales.
5. Las fronteras de identidad y autorización están documentadas y no dependen de ocultar botones.
6. Los secretos no aparecen en el repositorio, bundle, logs o configuración preview.
7. Las herramientas de CI están evaluadas o seleccionadas con criterios documentados y una puerta mínima definida.
8. Existe una base inicial de registros y monitorización sin datos sensibles.
9. El plan distingue lo preparado en F2 de lo que debe completarse antes de producción.
10. Los patrones de accesibilidad y rendimiento están definidos con una metodología y pendientes explícitos.
11. No existe implementación funcional de Fase 3 ni posterior.
12. Las pruebas, bloqueos y riesgos tienen evidencias verificables.

## 12. Issues previstas posteriormente

Estas Issues se identifican para crear después de aprobar el plan. No se crean ahora.

### F2-01 · Aprobar y documentar arquitectura técnica final

- **Objetivo:** resolver el baseline técnico de frontend y fijar la estructura Angular, organización, límites y decisiones necesarias para preparar la aplicación.
- **Dependencias:** Fase 1 cerrada y documentos de alcance/arquitectura disponibles.
- **Criterios de aceptación:**
  - quedan registrados Angular moderno, standalone, Router, Signals y una SPA pública/privada/administrativa;
  - quedan definidos `core`, `shared`, funcionalidades, rutas y límites entre presentación, casos de uso y acceso a datos;
  - se fija la organización inicial y las decisiones técnicas que no dependen del backend;
  - el backend queda fuera de esta Issue y su elección se remite a F2-04;
  - no se considera aprobada ninguna opción pendiente sin decisión del propietario.

### F2-02 · Preparar la base Angular moderna

- **Objetivo:** preparar y subir a GitHub una SPA Angular inicial, standalone, con Router y Signals, incluyendo rutas y estructuras vacías de las zonas pública, privada y administrativa. Copilot modifica los archivos fuente desde VS Code en el Mac; no instalar ni ejecutar Angular, Node.js, npm, dependencias ni herramientas de compilación allí.
- **Dependencias:** F2-01 únicamente. F2-03 no bloquea la edición ni preparación de fuentes y no depende del backend.
- **Criterios de aceptación:**
  - Copilot se utiliza desde VS Code en el Mac solo para editar archivos fuente; ningún runtime, dependencia ni comando de build/test se instala o ejecuta allí;
  - los cambios de fuente se suben a GitHub;
  - cuando F2-08 haya preparado la Preview, Vercel instala dependencias, compila Angular y despliega la URL; los fallos se diagnostican mediante los logs de Vercel y se corrigen con Copilot;
  - el propietario puede abrir y probar la URL de Preview desde navegador en ordenador y móvil cuando F2-08 esté preparada; F2-02 no configura Vercel;
  - Codespaces no es requisito para desarrollar, compilar, probar ni cerrar esta Issue;
  - StackBlitz/WebContainers no forman parte del flujo previsto;
  - existen rutas públicas, privadas y administrativas base, vacías o con shells reversibles, sin funcionalidades de Fase 3;
  - hay estados base de carga, vacío, error y éxito;
  - no se implementan cuenta, perfil, catálogo, colección, compartir, comparar ni administración funcional;
  - no contiene secretos ni datos reales;
  - la estructura sigue las convenciones aprobadas.
- **Pruebas y verificación:**
  - comprobar que los cambios fuente están en GitHub sin ejecutar herramientas locales;
  - cuando F2-08 esté preparada, revisar el resultado y los logs de build de Vercel y verificar la Preview en navegador, ordenador y móvil;
  - documentar en la Issue cualquier bloqueo de Preview de F2-08; no sustituirlo por Codespaces, StackBlitz ni una ejecución local.
- **Límites:** no configurar ni desplegar Vercel desde F2-02; no crear ni configurar Codespaces; no configurar Actions; no decidir backend ni implementar persistencia, servicios o migraciones.

### F2-03 · Definir y preparar entornos de desarrollo, pruebas y preview

- **Objetivo:** definir la estrategia de edición de fuentes con Copilot en VS Code del Mac, subida a GitHub y construcción/Preview remota en Vercel, además de pruebas, demo estable y producción. No ejecutar herramientas de build en el Mac ni aprovisionar proyectos, servicios o despliegues como parte de esta definición.
- **Dependencias:** F2-01. Puede ejecutarse en paralelo con la preparación de fuentes de F2-02; no es requisito para comenzar ni cerrar F2-02.
- **Criterios de aceptación:**
  - queda definido el flujo Copilot/VS Code (edición de fuentes) → GitHub → Vercel (instalación, build y Preview) sin herramientas locales;
  - quedan diferenciadas las pruebas remotas, previews temporales por URL, demo estable y producción;
  - las pruebas, previews y demo usan credenciales, datos y servicios aislados de producción; los datos no productivos son sintéticos y reiniciables;
  - la demo estable usa la rama `demo` y la URL gratuita de Preview, diferenciada de previews temporales y producción; no se compra dominio;
  - el equipo del propietario no requiere instalar ni ejecutar herramientas de desarrollo;
  - las pruebas de persistencia y la preview integrada quedan explícitamente dependientes de F2-04;
  - Codespaces queda opcional, podrá configurarlo el propietario por su cuenta dentro de su cuota gratuita personal y no es requisito de F2-02;
  - StackBlitz/WebContainers quedan excluidos del flujo;
  - el presupuesto autorizado es 0 €; no se habilita facturación ni se contratan planes o servicios de pago sin autorización expresa;
  - preview no puede alcanzar producción;
  - las credenciales no están versionadas;
  - no se crean proyectos, servicios, entornos ni despliegues de Vercel como parte de esta definición; el aprovisionamiento requiere autorización posterior.

### F2-04 · Seleccionar el backend para V1 o mantener el bloqueo

- **Objetivo:** documentar la comparación de alternativas, registrar la elección del backend de V1 y definir las condiciones operativas y acciones pendientes.
- **Dependencias:** Fase 1 cerrada y datos actuales de costes/límites/operación disponibles.
- **Decisión del propietario (09-12-2026):** Supabase Free queda aprobado como backend de V1. La aprobación selecciona el proveedor, pero no equivale a provisionar ni configurar el servicio. Presupuesto máximo: 0 €; no activar facturación, contratar planes ni habilitar sobreconsumos. No crear todavía proyectos o servicios ni introducir datos reales.
- **Estado de la evaluación:** la comparación oficial de cuotas está fechada 04-12-2026. La autenticación concreta, el envío de correos a usuarios públicos y las copias/recuperación de base de datos y Storage siguen pendientes y deben resolverse antes de producción.

#### Comparación de alternativas

- **Supabase Free — backend aprobado para V1; integración y condiciones operativas pendientes.** Su cliente JavaScript/TypeScript encaja con Angular y su PostgreSQL relacional representa directamente álbumes, secciones, cromos, usuarios y colecciones. Auth y Storage integrados reducen piezas; PostgreSQL RLS permite autorización por fila, siempre que se definan correctamente grants y políticas y se prueben. El nivel Free publica 500 MB de base de datos, 50.000 MAU, 1 GB de archivos, 5 GB de transferencia y 5 GB de transferencia en caché, con límite de 50 MB por archivo y dos proyectos activos. Los proyectos Free pueden pausarse tras una semana de inactividad y no incluyen copias automáticas. La documentación oficial recomienda exportaciones manuales con CLI y mantener copias fuera del servicio; habría que aprobar y verificar ese procedimiento sin coste. Las copias de la base de datos no incluyen los objetos de Storage, cuya recuperación requiere un tratamiento separado. El SMTP predeterminado solo permite destinatarios del equipo y está limitado a 2 mensajes/hora; el envío público requiere un proveedor SMTP externo cuya gratuidad no está verificada ni presupuestada. Es la menor complejidad operativa entre las opciones relacionales integradas y PostgreSQL facilita migrar datos; SDK, Auth y Storage sí generan acoplamiento que conviene encapsular. Crecer más allá de los límites requeriría una decisión de coste que aquí no se autoriza. Los límites de correo, recuperación y cuota impiden garantizar disponibilidad o uso público a 0 €.
- **Firebase Spark — alternativa sencilla para una app centrada en documentos, menos adecuada al modelo y a archivos con presupuesto estricto.** El SDK web es compatible con TypeScript y Auth ofrece cuotas gratuitas, pero Firestore es NoSQL documental: relaciones y consultas cruzadas del catálogo y colecciones requieren modelado específico y pueden duplicar datos. Firebase Security Rules protegen el acceso desde cliente; el Admin SDK las omite y exige controles IAM separados. Spark no requiere método de pago y ofrece, entre otras cuotas, 1 GiB de Firestore, 50.000 lecturas/día, 20.000 escrituras y 20.000 eliminaciones/día, 10 GiB/mes de transferencia y 50.000 MAU en Auth. **Cloud Storage for Firebase requiere el plan Blaze**, aunque el uso pudiera quedar dentro de cuotas sin coste, por lo que no cumple la restricción de no habilitar facturación si V1 necesita almacenamiento de archivos gestionado. El servicio gestionado reduce operación de infraestructura, pero el esquema documental, las reglas y las consultas aumentan el trabajo específico; migrar a PostgreSQL exigiría transformar datos y reglas, con mayor acoplamiento que un modelo relacional.
- **Appwrite Cloud Free — alternativa integrada, con límites estructurales.** Tiene SDK web y documentación Angular, Auth, permisos de tabla/fila/archivo y almacenamiento; TablesDB ofrece columnas de relación, pero no sustituye las capacidades y portabilidad de PostgreSQL. La [página oficial de precios](https://appwrite.io/pricing) confirma Free a 0 USD/mes: una base de datos, un bucket, dos funciones por proyecto, un miembro, dos proyectos, 750.000 ejecuciones mensuales, 5 GB/mes de ancho de banda de API, 2 GB de almacenamiento, 75.000 MAU, 500.000 lecturas y 250.000 escrituras de base de datos al mes. Free no incluye copias de base de datos ni SMTP personalizado; los proyectos pueden pausarse tras una semana de inactividad. Incluye 1.000 mensajes mensuales y canal de email, pero no incluye la opción de quitar el branding de Appwrite en los correos. La suscripción Start parte de 10 USD/mes e incluye copias diarias y SMTP personalizado; el cómputo de bases de datos dedicadas, incluido PostgreSQL, se tarifa desde 10 USD/mes por base de datos. La plataforma integrada reduce el número de componentes que mantener, pero crecer hacia SQL dedicado excede el presupuesto y TablesDB/los permisos propios reducen portabilidad. Estas cuotas y precios son los publicados al consultar la fuente; no garantizan capacidad ni continuidad fuera de esos límites. Menor adecuación relacional y límites de colaboración/operación que deben aceptarse antes de elegirla.
- **Neon Free — PostgreSQL y servicios agrupados, pero no encaja actualmente con el despliegue Angular separado.** Ofrece PostgreSQL, Data API, Managed Better Auth y Object Storage; el Data API usa grants de PostgreSQL y RLS, sin una capa de permisos propia, por lo que la seguridad depende de configurar correctamente ambos. El nivel Free publica 100 CU-horas por proyecto, 1 GB de base de datos por proyecto, 5 GB de transferencia y 60.000 MAU, además de 5 GB de Object Storage; el cómputo escala a cero tras 5 minutos y la recuperación gratuita incluye una única instantánea manual e historial limitado. Las credenciales S3 de Storage deben mantenerse como secretos y requerirían una frontera de servidor para operaciones protegidas. Más importante: la guía oficial de Managed Better Auth no incluye Angular entre los frameworks soportados y declara que las arquitecturas con frontend y backend desplegados por separado aún no están soportadas. Para producción también exige SMTP propio y, si se utiliza OAuth, credenciales OAuth propias. PostgreSQL y sus ramificaciones facilitan portabilidad y entornos, pero los servicios adicionales y la integración no soportada incrementan el mantenimiento; superar el nivel Free requeriría revisar costes, no autorizados. No se recomienda para la arquitectura V1 actual sin cambios de soporte o una integración distinta aprobada.
- **API propia + proveedores separados / autogestión:** podría aumentar el control y la portabilidad, pero añade implementación, operación, copias, monitorización y al menos un proveedor más. La carga de mantenimiento sería mayor y no existe evidencia de que pueda sostenerse de forma fiable a 0 €; no se recomienda anticipar esta complejidad en V1.

#### Decisión aprobada y decisiones operativas pendientes

- **Decisión tomada:** Supabase Free es el backend aprobado para V1 por su PostgreSQL, RLS, Storage y cliente TypeScript integrados, y por reducir el número de componentes que mantener. La selección ya no está pendiente de aprobación; no implica que exista un proyecto ni autoriza a crearlo o configurarlo en esta tarea.
- **Condiciones de uso aprobadas:** presupuesto máximo 0 €; no activar facturación, contratar planes ni habilitar sobreconsumos. No introducir datos reales mientras no estén resueltas y aprobadas las medidas de operación y recuperación.
- **Pendiente antes de producción:** seleccionar el método concreto de autenticación; resolver el correo para usuarios públicos con una alternativa cuya gratuidad esté verificada; y definir/verificar copias y recuperación de la base de datos y de los objetos de Storage sin coste. La comparación no acredita todavía un proveedor SMTP externo adecuado ni una estrategia de copias con garantías a ese coste.
- Si no se puede sostener el servicio y la recuperación dentro de 0 €, la publicación en producción queda bloqueada y se solicita una nueva decisión al propietario; no se cambia de proveedor ni se incurre en cargos por iniciativa propia. Al alcanzar un límite gratuito, se detiene o degrada el uso antes de incurrir en coste, aceptando que el servicio podría dejar de estar disponible.
- Ninguna cuota gratuita garantiza capacidad para el tráfico futuro, disponibilidad, permanencia de las condiciones comerciales ni recuperación suficiente para producción. Revisar límites y términos antes de provisionar y antes de publicar; no introducir datos reales hasta aprobar controles y recuperación.

- **Fuentes oficiales consultadas:**
  - Supabase: [precios](https://supabase.com/pricing), [restricciones del plan Free](https://supabase.com/docs/guides/platform/going-into-prod#free-plan-restrictions), [copias de seguridad y exportación manual](https://supabase.com/docs/guides/platform/backups), [SMTP de Auth](https://supabase.com/docs/guides/auth/auth-smtp), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) y [seguridad de Storage](https://supabase.com/docs/guides/storage/security/access-control).
  - Firebase: [precios](https://firebase.google.com/pricing), [modelo de datos Firestore](https://firebase.google.com/docs/firestore/data-model), [cuotas de Firestore](https://firebase.google.com/docs/firestore/quotas) y [cambios/requisitos de Cloud Storage](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024).
  - Appwrite: [precios y cuotas](https://appwrite.io/pricing), [relaciones en Databases](https://appwrite.io/docs/products/databases/relationships), [permisos](https://appwrite.io/docs/advanced/security/permissions) y [Storage](https://appwrite.io/docs/products/storage/quick-start).
  - Neon: [precios y límites](https://neon.com/pricing), [roadmap/frameworks de Managed Better Auth](https://neon.com/docs/auth/roadmap), [lista de producción de Auth](https://neon.com/docs/auth/production-checklist), [control de acceso del Data API](https://neon.com/docs/data-api/access-control) y [credenciales de Object Storage](https://neon.com/docs/storage/authentication).

- **Criterios de aceptación:**
  - la comparación actualizada cubre compatibilidad Angular/TypeScript, ajuste al modelo relacional, identidad, autorización, archivos, límites/costes gratuitos, mantenimiento, escalabilidad, complejidad y portabilidad;
  - las cuotas y restricciones relevantes están respaldadas por fuentes oficiales vigentes, con fecha de consulta;
  - Supabase Free figura como backend aprobado por el propietario el 09-12-2026, sin mantener la selección del proveedor como decisión pendiente;
  - quedan documentados el presupuesto 0 €, la prohibición de facturación y sobreconsumos, y las limitaciones de SMTP, copias, cuotas y disponibilidad;
  - quedan identificadas la autenticación concreta, el correo público y la estrategia de copias/recuperación de base de datos y Storage como decisiones y tareas pendientes antes de producción, con su siguiente acción;
  - quedan delimitados para F2 la integración real, los entornos dependientes del proveedor y las pruebas de persistencia, sin bloquear la preparación frontend independiente;
  - la selección no se duplica en F2-01;
  - no se crean cuentas, proyectos, servicios, configuración, migraciones ni datos reales como parte de esta Issue.

### F2-05 · Preparar la frontera de acceso a datos y gestión de errores

- **Objetivo:** crear adaptadores y transformaciones iniciales sin implementar dominios funcionales.
- **Dependencias:** F2-01 y F2-02. F2-04 es necesaria solo para sustituir sustitutos por integración real.
- **Criterios de aceptación:**
  - los componentes no conocen detalles directos del SDK del backend;
  - los errores distinguen carga, vacío, rechazo y fallo;
  - fallos de servicio no aparecen como éxito o cero;
  - el adaptador puede probarse con sustitutos controlados antes de elegir backend;
  - la integración real queda bloqueada hasta resolver F2-04.

### F2-06 · Preparar controles mínimos de identidad y permisos

- **Objetivo:** preparar las fronteras técnicas de identidad y autorización, guards y puntos de integración, sin desarrollar cuentas, perfiles, roles funcionales ni administración.
- **Dependencias:** F2-01, F2-02 y F2-04 para integración real; la matriz de permisos debe estar aprobada antes de probar políticas concretas.
- **Criterios de aceptación:**
  - rutas privadas tienen un guard que mejora navegación sin ser autorización;
  - identidad y autorización tienen límites backend claros;
  - quedan definidos puntos de integración y estados base para sesión, denegación y redirección;
  - no se implementan registro, acceso, recuperación, perfil, asignación de roles ni administración funcional;
  - no se crean roles concretos ni políticas sin aprobación;
  - los casos positivos y negativos tienen evidencia o quedan definidos como bloqueados.

### F2-07 · Configurar calidad automática inicial y CI

- **Objetivo:** decidir y configurar, si se necesitan, chequeos automatizados remotos adicionales en GitHub Actions. El flujo habitual de F2-02 usa Vercel para instalación, build y Preview.
- **Dependencias:** F2-02 y herramientas compatibles aprobadas.
- **Criterios de aceptación:**
  - una PR ejecuta las comprobaciones acordadas;
  - fallos bloquean el chequeo correspondiente;
  - unitarias/componentes iniciales son deterministas;
  - no hay acceso a datos de producción;
  - no se exige una suite E2E completa ni umbral de cobertura inventado.

### F2-08 · Preparar preview aislada en Vercel

- **Objetivo:** preparar la integración Git con Vercel para que instale dependencias, compile Angular y despliegue una Preview accesible por URL de la base subida a GitHub.
- **Dependencias:** F2-02 y F2-03; F2-04 es necesaria para cualquier preview con integración real del proveedor.
- **Criterios de aceptación:**
  - una PR puede generar una preview aislada;
  - producción queda protegida;
  - preview usa datos sintéticos;
  - la integración real del proveedor no se añade hasta resolver F2-04;
  - el resultado de build y rutas se documenta.

### F2-09 · Preparar registros, monitorización y respuesta inicial

- **Objetivo:** iniciar B-17 sin asumir proveedor ni objetivos no aprobados.
- **Dependencias:** F2-03 y backend aprobado o alternativa operativa.
- **Criterios de aceptación:**
  - errores operativos pueden registrarse y revisarse;
  - logs excluyen secretos y datos personales innecesarios;
  - responsable y canal de revisión están definidos;
  - alertas y retención permanecen pendientes si no fueron aprobadas.

### F2-10 · Definir pruebas de recuperación y backups

- **Objetivo:** preparar el procedimiento verificable requerido antes de producción.
- **Dependencias:** F2-04 y F2-09.
- **Criterios de aceptación:**
  - proveedor, frecuencia y retención se aprueban o quedan bloqueados;
  - procedimientos separan aplicación y datos;
  - restauración representativa usa entorno aislado;
  - no se ejecuta una restauración destructiva sobre producción.

### F2-11 · Incorporar controles iniciales de accesibilidad y rendimiento

- **Objetivo:** iniciar B-16 con controles proporcionados a F2.
- **Dependencias:** F2-02 y criterios aprobados por el propietario.
- **Criterios de aceptación:**
  - componentes base pasan revisiones de nombre, foco, teclado y contraste acordadas;
  - responsive móvil/escritorio se revisa sin umbrales inventados;
  - cargas representativas tienen método y resultado registrado;
  - no se declara conformidad AA sin evaluación suficiente.

### F2-12 · Preparar el cierre verificable de Fase 2

- **Objetivo:** comprobar que los entregables cumplen este plan y documentar bloqueos.
- **Dependencias:** las Issues anteriores relevantes.
- **Criterios de aceptación:**
  - no quedan pruebas críticas silenciadas;
  - decisiones pendientes están registradas;
  - no se avanzó a B-05/B-07/B-08/B-10 sin autorización;
  - el propietario recibe un informe de aceptación y próximos pasos.

## 13. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Supabase se usa antes de aprobarlo. | Decide arquitectura, coste y operación por inferencia. | Mantenerlo como propuesta y requerir decisión explícita. |
| Se implementa demasiada infraestructura antes de validar necesidades. | Complejidad y coste prematuros. | Empezar con una SPA, un backend gestionado aprobable y CI mínimo. |
| Permisos diseñados solo en Angular. | Acceso no autorizado a datos privados. | Requerir autorización backend y pruebas negativas. |
| Entornos comparten datos o credenciales. | Filtrado, cambios accidentales y contaminación. | Aislar proyectos, credenciales y fixtures. |
| Automatización excesiva bloquea la base. | Retraso sin confianza adicional. | Implementar puertas mínimas y progresar por riesgo. |
| Objetivos cuantitativos inventados. | Métricas sin significado ni aprobación. | Medir primero y acordar objetivos con el propietario y datos. |
| Fase 2 se convierte en desarrollo funcional. | Adelanta B-05/B-07/B-08/B-10. | Revisar alcance de cada Issue y prohibir funciones funcionales en F2. |
| Restauración no probada antes de producción. | Falta de recuperación verificable. | Completar procedimientos y pruebas aisladas antes de publicar. |
| Logs incluyen datos sensibles. | Incumplimiento de privacidad y riesgo operativo. | Minimización, filtros y revisiones de permisos/retención. |
| Herramientas incompatibles con la versión Angular. | CI roto o deuda técnica. | Fijar versión Angular antes de elegir runners o plugins. |

## 14. Decisiones que requieren aprobación del propietario

1. Confirmar la arquitectura técnica definitiva y las herramientas o versiones concretas.
2. Aprobar Supabase como backend preferido bajo las condiciones documentadas, elegir otro proveedor o mantener el bloqueo.
3. Aprobar la separación de entornos y el nivel de aislamiento requerido.
4. Aprobar la matriz inicial de permisos y roles antes de implementar identidad o administración.
5. Aprobar métodos de acceso, perfil y recuperación que se incorporen en la fase funcional posterior.
6. Aprobar privacidad por colección, enlaces y comparación.
7. Aprobar los límites de almacenamiento de imágenes y datos del catálogo.
8. Aprobar herramientas iniciales de pruebas y CI después de fijar Angular.
9. Aprobar objetivos y metodología de accesibilidad y rendimiento.
10. Aprobar proveedor, retención, alertas y objetivos de recuperación.
11. Autorizar la creación posterior de Issues, Milestone, Labels y Project.
12. Autorizar separadamente el inicio de implementación después de cerrar estas decisiones necesarias.

## 15. Resultado esperado

Al finalizar F2 deberá existir una base técnica mantenible y una base operativa inicial que permitan desarrollar fases posteriores sin ocultar decisiones o asumir proveedores.

El resultado incluye:

- arquitectura Angular publicada y revisable;
- decisión backend documentada y aprobada o bloqueo explícito;
- entornos separados y configuración sin secretos;
- estructura inicial y convenciones;
- límite inicial de seguridad y errores;
- CI y pruebas mínimas reproducibles;
- preparación operativa y de recuperación diferenciada;
- criterios de accesibilidad y rendimiento medibles;
- lista de Issues concretas preparada, no creada todavía.

F2 no entrega cuenta, catálogo, colección, compartir ni comparación funcionales. Estas capacidades continúan en las fases correspondientes y deben cumplir sus propias aprobaciones y criterios.
