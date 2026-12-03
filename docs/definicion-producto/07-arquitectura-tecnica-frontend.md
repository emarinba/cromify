# Cromify · Arquitectura técnica frontend propuesta

## Estado y propósito

Documento de resultado de **F2-01 / Issue #13**. Concreta una propuesta de arquitectura frontend práctica para preparar F2-02. No inicia la implementación ni aprueba por sí mismo las decisiones que siguen pendientes del propietario.

El baseline aprobado se conserva: Angular moderno, TypeScript, componentes standalone, Angular Router, Signals, una SPA con zonas pública, privada y de administración, y Vercel como plataforma inicial. Esta propuesta no elige backend: su evaluación corresponde exclusivamente a F2-04.

Las versiones y decisiones nuevas que aparecen aquí son **recomendaciones pendientes de aprobación**. Se verificaron compatibilidad y versiones disponibles el **2026-12-03**; deberán revalidarse al comenzar F2-02.

## Referencias

- [Issue #13 · F2-01](https://github.com/emarinba/cromify/issues/13).
- [Plan de Fase 2](../plan-construccion/fase-2-plataforma-y-controles-fundamentales.md).
- [Alcance V1 candidato](03-alcance-v1-candidata.md).
- [Flujos y sistema UX/UI](04-flujos-y-sistema-ux-ui.md).
- [Arquitectura y modelo conceptual base](05-arquitectura-y-modelo-conceptual.md).
- [Estrategia de pruebas y prevención de regresiones](06-estrategia-pruebas-y-regresiones.md).
- [Instrucciones permanentes del proyecto](../../.github/copilot-instructions.md).
- Referencias oficiales consultadas: [compatibilidad de versiones Angular](https://angular.dev/reference/versions), [versionado y ciclos Angular](https://angular.dev/reference/releases), [aplicaciones zoneless](https://angular.dev/guide/zoneless), [builder de Angular CLI](https://angular.dev/tools/cli/build), [ciclo de versiones de Node.js](https://github.com/nodejs/Release/blob/main/schedule.json) y [versiones Node.js de Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).

## Resumen de decisiones

| Tema | Estado | Propuesta |
|---|---|---|
| Framework y modelo de aplicación | **Aprobado** | Angular moderno + TypeScript; standalone; Router; Signals; una SPA pública/privada/administrativa. |
| Plataforma de despliegue | **Aprobado** | Vercel; no se configura en F2-01. |
| Backend | **Pendiente / fuera de F2-01** | No elegir proveedor ni acoplar la arquitectura a Supabase; remitir la decisión a F2-04. |
| Versiones | **Recomendación** | Angular 22.3.x, TypeScript 6.0.x, Node.js 26 LTS y RxJS 7.8.x; revalidar la versión concreta y los parches al comenzar F2-02. |
| Organización | **Recomendación** | Una estructura por funcionalidades, con `core`, `shared`, `features` y composición central de rutas. |
| Renderizado | **Recomendación pendiente** | SPA client-side como punto de partida; posponer SSR/SSG mientras no exista un requisito aprobado que lo justifique. |
| Detección de cambios | **Recomendación pendiente** | Mantener el modo zoneless predeterminado en Angular actual; usar Signals para estado de presentación y RxJS en fronteras asíncronas que lo necesiten. |
| Herramientas de calidad y CI | **Pendiente de F2-07** | No elegir aquí runner, linter, formato ni pipeline. |
| Métodos de acceso, roles y autorización | **Pendiente** | Preparar fronteras técnicas; no definir proveedor de identidad, roles funcionales ni políticas. |

## 1. Versiones recomendadas

La matriz de compatibilidad oficial señala Angular 22 con Node `^22.22.3`, `^24.15.0` o `^26.0.0`, TypeScript `>=6.0.0 <6.1.0` y RxJS `^6.5.3` o `^7.4.0`. A fecha de consulta, Node 26 está en Active LTS y Node 24 en Maintenance LTS; Vercel admite Node 26.x y lo usa por defecto en proyectos nuevos. Se recomienda Node 26 LTS; revalidar la versión concreta y sus parches al comenzar F2-02.

| Tecnología | Propuesta verificada el 2026-12-03 | Motivo y condición |
|---|---|---|
| Angular framework (`@angular/*`) | **22.3.2** para los paquetes del framework comprobados; mantenerlos alineados en un mismo parche. | Major activo según la matriz consultada; contiene el baseline standalone, Router y Signals. Revalidar y actualizar al último parche compatible antes de F2-02. |
| Angular CLI | **22.3.0**. | Misma major/minor que el framework y CLI oficial para generar, servir, probar y compilar la SPA. La CLI y el framework deben mantenerse en la misma major. |
| TypeScript | **6.0.3**. | Está dentro del rango admitido por `@angular/compiler-cli` 22.x (`>=6.0 <6.1`). No avanzar a TypeScript 7 hasta que Angular declare compatibilidad. |
| Node.js | **26 LTS** (Node `^26.0.0`); revalidar y fijar la versión concreta y sus parches al comenzar F2-02. | Active LTS, compatible con Angular 22 y disponible en Vercel; Vercel usa Node 26.x por defecto en proyectos nuevos. |
| RxJS | **7.8.2**. | Satisface el rango `^7.4.0` de Angular 22. Usarlo cuando una integración asíncrona, cancelación o composición de flujos lo requiera; no convertir todos los estados de UI en streams. |
| Builder | `@angular/build:application`, el builder predeterminado de Angular CLI para aplicaciones nuevas. | Aprovechar el flujo soportado por Angular y su empaquetado con esbuild; evitar builders o bundlers personalizados sin necesidad demostrada. |
| Detección de cambios / Zone.js | **Zoneless**, predeterminado en Angular 21 y posteriores; no añadir Zone.js por defecto. | Reduce una dependencia transversal y concuerda con Signals. Revalidar si una biblioteca imprescindible exige Zone.js antes de incorporarla. |

Las versiones son una **propuesta de arranque**, no una decisión aprobada ni una lista para instalar ahora. Al iniciar F2-02 se deben revisar compatibilidad y parches, fijar versiones reproducibles en el gestor de paquetes elegido y conservar el lockfile. Copilot puede editar los archivos fuente desde VS Code en el Mac, pero Node.js, npm, Angular CLI y las herramientas de compilación no se instalarán ni ejecutarán allí. Vercel realizará remotamente la instalación de dependencias, compilación Angular y despliegue de Preview una vez configurado en la tarea correspondiente. No usar rangos flotantes para el framework en la configuración final.

### Ejecución cloud-first y previews

- El flujo habitual permite editar archivos fuente con Copilot desde VS Code en el Mac y subir los cambios a GitHub. Esa edición no incluye instalar ni ejecutar runtimes, dependencias, Angular CLI o herramientas de compilación localmente.
- Vercel será el entorno remoto habitual de integración: instalará dependencias, compilará Angular y desplegará Previews accesibles por URL una vez preparado en F2-08. Los errores se diagnosticarán con sus logs y se corregirán mediante nuevos cambios de fuente con Copilot.
- El propietario revisará la aplicación desde las URLs de Preview en navegador, en ordenador y móvil. La verificación por URL depende de que F2-08 haya preparado la Preview; F2-02 no configura Vercel.
- Node.js se utilizará únicamente dentro del proceso remoto de construcción y compilación de Vercel. Codespaces queda como herramienta opcional que el propietario puede configurar y utilizar puntualmente por su cuenta; no es requisito para desarrollar, compilar, probar ni cerrar F2-02.
- Una demo estable, si se aprueba en F2-03, tendrá URL y datos sintéticos diferenciados de las previews efímeras y de producción.
- Las previews y demo no usarán credenciales ni datos de producción. El aislamiento concreto de proyectos y servicios queda pendiente de F2-03 y de las decisiones del propietario.

## 2. Estructura de aplicación

Propuesta inicial bajo `src/app/`:

```text
src/
  app/
    app.config.ts
    app.routes.ts
    core/
      config/
      errors/
      identity/              contratos y estado de sesión, sin proveedor elegido
      shells/
        public/
        private/
        administration/
    shared/
      ui/                     piezas visuales reutilizables y neutrales
      utils/                  utilidades pequeñas sin reglas de dominio
    features/
      access/
      catalog/
      collections/
      sharing/
      comparison/
      catalog-admin/
```

La estructura orienta la ubicación del código; no exige crear módulos, carpetas vacías o capas por adelantado. F2-02 puede crear los shells y puntos de entrada necesarios para las tres zonas. Cada feature funcional se completa en su fase e Issue aprobadas; no se implementan aquí cuenta, catálogo, colecciones, compartir, comparar ni administración.

Cuando una feature se implemente, puede agrupar lo que tenga una razón de cambio común:

```text
feature/
  pages/              componentes de entrada asociados a rutas
  components/         componentes de presentación propios de la feature
  application/        coordinación de casos de uso
  models/             tipos propios de la feature
  data-access/        contratos y adaptación de datos de esa feature
```

No se deben crear todas estas carpetas si la feature aún no existe. Mantener juntos los tipos y componentes de una funcionalidad, y promover algo a `shared/` solo cuando haya reutilización real entre dominios.

## 3. Responsabilidades y límites

| Elemento | Responsabilidad propuesta | Límite |
|---|---|---|
| `app.routes.ts` y Router | Componer rutas, shells, carga diferida y transiciones entre zonas. | No ser una fuente de autorización ni contener reglas de dominio. |
| Shells/layouts | Proveer estructura de navegación pública, privada o administrativa y el punto de montaje de cada zona. | No ejecutar operaciones de catálogo o colección ni asumir roles aún no aprobados. |
| Páginas | Leer el contexto de ruta, coordinar componentes de presentación y caso de uso y mostrar estados. | No consultar directamente SDKs, persistencia o APIs de proveedor. |
| Componentes | Presentar contenido accesible y emitir acciones mediante inputs/outputs tipados; usar Signals para estado local derivado cuando simplifique la vista. | No contener persistencia, permisos, secretos ni reglas de dominio. |
| Servicios de aplicación | Coordinar una operación concreta de una feature y exponer resultados/errores tipados a la UI. | No convertirse en un servicio global genérico que mezcle dominios o en autoridad de permisos. |
| Modelos | Expresar los datos y estados que necesita la feature con tipos explícitos. | No copiar sin control modelos del proveedor ni convertir incógnitas de producto en reglas aprobadas. |
| Contrato/adaptador de datos | Definir el límite de una feature hacia datos externos; traducir entradas/salidas del proveedor y normalizar errores. | No implementarlo con un backend real hasta que F2-04 lo apruebe; no definir tablas, endpoints o políticas en F2-01. |
| `core/` | Configuración transversal, captura final de errores, contratos de identidad y shells comunes. | No albergar lógica específica de catálogo o colección. |
| `shared/` | Controles de presentación neutrales y utilidades pequeñas. | No acumular estado global, modelos de dominio o lógica de permisos. |

La aplicación presenta y coordina. La autoridad de identidad, integridad y autorización corresponde al backend que se decida. Los guards del cliente mejoran navegación y feedback, pero no protegen datos por sí mismos.

## 4. Navegación y separación de zonas

### Grupos de rutas propuestos

```text
PublicShell
  acceso / recuperación (flujos concretos pendientes de B-05)
  lectura de enlace compartido (alcance y referencia pendientes de B-10)

PrivateShell
  colecciones
  consulta/selección de catálogo
  cuenta

AdministrationShell
  administración de catálogo
```

Los nombres son grupos conceptuales y pueden traducirse a segmentos de URL al aprobarlos. No se fija ahora el formato de enlaces, tokens o identificadores compartidos. Las rutas privadas y de administración pueden tener shells/placeholder en F2-02; sus pantallas y operaciones corresponden a sus Issues funcionales.

### Reglas de navegación

- El Router es la única fuente de navegación; usar rutas hijas para mantener el shell y el contexto de la zona.
- La zona pública no debe cargar la navegación privada como si el visitante tuviera sesión.
- Las áreas funcionales podrán cargarse de forma diferida por feature cuando su separación reduzca el trabajo inicial o mantenga límites claros.
- Un guard privado puede redirigir a una ruta pública de acceso si la sesión no está disponible; no debe fingir una sesión ni conceder permisos.
- El punto de guard para administración queda preparado como frontera técnica. Qué rol/capacidad lo habilita y cómo se asigna siguen pendientes de aprobación y de Fase 3.
- Una denegación, ruta inexistente, carga, vacío y error deben tener estados diferenciados; error de consulta nunca se representa como colección vacía.
- No guardar colecciones, credenciales ni datos personales en almacenamiento persistente del navegador como sustituto del backend. La persistencia offline/PWA está fuera de V1 candidata.

### Renderizado

Se recomienda empezar como SPA client-side con el builder de aplicación de Angular, sin añadir SSR/SSG ni renderizado híbrido en F2-02. La zona de enlaces públicos requiere lectura anónima según el alcance candidato, pero no se ha aprobado un requisito de indexación SEO que obligue a SSR. Si el propietario identifica ese requisito, compararlo antes de añadir la complejidad de servidor o prerender.

## 5. Estado, tipado y configuración

### Estado

- Signals para estado de presentación local y valores derivados que necesite una vista.
- No introducir una tienda global ni caché persistente en la base.
- RxJS para operaciones que realmente se expresen mejor como streams (por ejemplo, cancelación o composición de eventos); convertir a Signals en el límite de presentación solo cuando facilite el consumo.
- El estado persistente de catálogo, identidad y colecciones pertenece al backend elegido y no se simula como dato persistente local.

### Tipado estricto

Recomendación para `tsconfig` y configuración Angular:

- habilitar `strict: true` y `strictTemplates: true`;
- conservar la comprobación estricta de inyección de dependencias de Angular;
- tipar inputs/outputs, parámetros de ruta, resultados de servicios y errores;
- tratar como `unknown` los datos externos sin validar y transformarlos en el adaptador;
- evitar `any`, aserciones de tipo que oculten incompatibilidades y conversiones de error a valores válidos aparentes;
- revisar el tipado de plantillas como parte de la comprobación de build.

La configuración concreta la genera y valida Angular CLI en el entorno remoto al iniciar F2-02; el documento no modifica ni crea archivos de configuración.

### Configuración

- El código fuente no contiene secretos ni claves privilegiadas.
- La configuración incluida en el bundle se considera pública; solo debe contener valores públicos requeridos por el cliente.
- Las configuraciones del entorno remoto de desarrollo/construcción, pruebas, preview, demo estable y producción se separan conforme a F2-03; F2-01 no elige cuentas, credenciales, proveedores del entorno remoto ni servicios adicionales.
- Fijar runtime y dependencias con versiones reproducibles una vez aprobadas.
- Evitar configuración dinámica o abstracciones para proveedores todavía no elegidos.

## 6. Gestión de errores y mantenibilidad

- Distinguir carga, vacío válido, éxito confirmado, rechazo esperado y error recuperable/inesperado.
- Los adaptadores convierten errores externos a una forma tipada que la feature pueda presentar; no registran tokens, secretos ni datos personales innecesarios.
- Los servicios no ocultan errores ni devuelven `[]`, `0` o éxito aparente ante una falla.
- Los componentes conservan el contexto útil y muestran una acción de reintento solo cuando sea segura.
- Un manejador global de errores puede registrar fallos inesperados como último recurso; los errores esperables se manejan en el flujo que puede ofrecer una respuesta comprensible.
- Las pruebas unitarias/componentes cubren estados controlados; integración real espera a la decisión de backend de F2-04. Los E2E se limitan a recorridos críticos según F1-04.

Para mantener la base proporcionada:

1. Preferir APIs de Angular y Angular CLI antes de incorporar otra dependencia.
2. No añadir framework visual, gestor global, cliente de datos o abstracción genérica sin decisión y necesidad verificable.
3. Mantener separados los imports por feature y evitar ciclos entre features.
4. Colocar pruebas cerca de la unidad o comportamiento que validan, de acuerdo con las herramientas que se decidan en F2-07.
5. Hacer cambios de versiones y configuración en una PR revisable, comprobando tipos, análisis, pruebas y build según F2-07.

## 7. Decisiones para iniciar F2-02

### Aprobado y no reabrir

- Angular moderno con TypeScript.
- Componentes standalone, Angular Router y Signals.
- Una SPA con zonas pública, privada y administrativa.
- Vercel como plataforma inicial de aplicación y preview.
- Copilot puede editar fuentes desde VS Code en el Mac; no instalar ni ejecutar Angular, Node.js, npm, dependencias ni herramientas de build en ese equipo.
- Vercel realiza la instalación de dependencias, compilación Angular y despliegue de Preview; la comprobación por URL se efectúa desde el navegador cuando F2-08 esté preparado.
- Codespaces es opcional, no es requisito para desarrollar, compilar, probar ni cerrar F2-02.
- Backend pendiente de F2-04; no seleccionar Supabase desde este documento.

### Propuestas que requieren aprobación del propietario

1. Angular 22.3.x y Angular CLI 22.3.x, revisando sus últimos parches compatibles al arrancar.
2. TypeScript 6.0.x, Node.js 26 LTS (versión concreta y parches a revalidar al comenzar F2-02) y RxJS 7.8.x.
3. Builder oficial de Angular CLI `@angular/build:application` y base zoneless.
4. Estructura `core/shared/features`, ubicación de shells y límites descritos.
5. Renderizado inicial SPA client-side, dejando SSR/SSG para un requisito demostrado.
6. Reglas de tipado estricto y gestión de errores descritas.
7. Grupos de rutas conceptuales; los segmentos concretos y las URLs de enlaces quedan pendientes.

### Pendientes que no bloquean la estructura frontend inicial

- Proveedor de backend: decisión exclusiva de F2-04.
- Método de acceso, recuperación y campos de perfil: definir antes de la implementación funcional de cuenta en Fase 3.
- Roles, matriz de permisos y asignación administrativa: definir antes de implementar administración en Fase 3.
- Política de enlaces públicos y comparación: definir antes de B-10.
- Herramientas de lint, pruebas y CI: seleccionar en F2-07.
- Renderizado SSR/SSG: reconsiderar solo si se aprueba una necesidad de SEO o entrega pública que la SPA no cubra.

F2-02 puede comenzar con Copilot editando los archivos fuente desde VS Code en el Mac, shells vacíos y cambios subidos a GitHub, una vez aprobados el baseline y las versiones; no se ejecutan herramientas de build localmente. Vercel instalará dependencias, compilará y publicará la Preview cuando F2-08 esté preparada; sus logs permitirán diagnosticar y corregir fallos antes de probar la URL en navegador. Codespaces es opcional y no bloquea la tarea. La integración con backend, persistencia real y políticas de autorización no son requisitos para ese inicio.

## 8. Criterios de aceptación de F2-01

1. Quedan registrados sin ambigüedad el baseline Angular aprobado y la diferencia entre decisiones aprobadas, recomendaciones y pendientes.
2. Se recomienda una combinación concreta de versiones y se muestra su compatibilidad oficial, con fecha de consulta y necesidad de revalidar antes de construir.
3. La estructura `core`, `shared`, `features`, shells y rutas distingue responsabilidades sin crear capas o funciones prematuras.
4. Componentes, servicios, modelos y adaptadores tienen límites explícitos y no dependen de detalles de un backend seleccionado.
5. La navegación explica separación pública, privada y administrativa y deja claro que los guards no autorizan acceso a datos.
6. Se describen criterios de tipado, configuración, errores y mantenibilidad que F2-02 puede aplicar.
7. Se identifican aprobaciones necesarias para iniciar F2-02 y decisiones posteriores, sin bloquear el frontend por la elección del backend.
8. No se vuelve a comparar Angular con React, no se elige backend y no se definen tablas, políticas, endpoints o migraciones.
9. El documento sirve como referencia práctica para F2-02 y no altera los documentos aprobados anteriores.
