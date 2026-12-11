# Cromify · Estrategia cloud-first de entornos remotos

## Estado y propósito

Propuesta de resultado de **F2-03 / Issue #15**, consultada el **2026-12-03**. Define cómo desarrollar, compilar y probar Cromify sin instalar ni ejecutar Angular, Node.js, npm ni herramientas de desarrollo en el Mac del propietario. El propietario ha fijado un presupuesto autorizado de **0 €** para la primera versión: no se permite contratar servicios ni habilitar costes recurrentes, por consumo o por exceder cuotas.

El repositorio de Cromify está actualmente en GitHub como repositorio público. La estrategia debe revisarse si cambia su visibilidad, el titular de la facturación, el uso previsto o las condiciones de los planes.

### Referencias del proyecto

- [Issue #15 · F2-03](https://github.com/emarinba/cromify/issues/15).
- [Plan de construcción de Fase 2](../plan-construccion/fase-2-plataforma-y-controles-fundamentales.md).
- [Arquitectura técnica frontend](07-arquitectura-tecnica-frontend.md).
- [Estrategia de pruebas y prevención de regresiones](06-estrategia-pruebas-y-regresiones.md).
- [Instrucciones permanentes del proyecto](../../.github/copilot-instructions.md).

### Decisiones de partida

- **Aprobado:** Angular moderno + TypeScript; Copilot edita archivos fuente desde VS Code en el Mac; los cambios se suben a GitHub; Vercel instala dependencias, compila Angular y despliega Previews. No se instala ni ejecuta Node.js, npm, Angular CLI ni herramientas de compilación en el Mac. El presupuesto autorizado para la primera versión es **0 €**.
- **Flujo habitual:** Vercel Hobby para las Previews y la demo estable en la rama `demo` con URL gratuita, solo mientras el uso cumpla sus condiciones personales y no comerciales. No se compra dominio ni se contratan planes o servicios de pago.
- **Codespaces opcional:** el propietario podrá configurarlo y utilizarlo puntualmente por su cuenta dentro de su cuota gratuita personal. No es requisito para desarrollar, compilar, probar ni cerrar F2-02; esta propuesta no lo crea ni configura.
- **Estado F2-08 (Vercel verificado 2026-12-04; decisión de backend actualizada 2026-12-09):** Vercel está conectado a GitHub; `main` genera Production y `develop` genera Preview. La Preview de `cromify-app` está `Ready` y el propietario ha comprobado `/`, `/private` y `/administration`, con acceso directo y recarga. La PR #25 de `develop` hacia `main` sigue abierta y sin mergear; el bot publicó deployments `Ready` y enlaces Preview de `cromify` y `cromify-app` correspondientes a `develop`, no deployments exclusivos de la PR. Supabase Free está aprobado como backend de V1, pero todavía no hay integración; quedan pendientes las condiciones operativas de F2-04 y la autorización para configurar el servicio.
- **Automatización adicional:** GitHub Actions puede evaluarse en F2-07 para chequeos automatizados, pero no sustituye el flujo habitual de build/Preview en Vercel ni es requisito para completar F2-02.
- **Backend:** Supabase Free está aprobado para V1. La elección de proveedor quedó resuelta en F2-04; siguen pendientes la autenticación concreta, el correo a usuarios públicos y las copias y recuperación de base de datos y Storage. La integración y persistencia esperan que se resuelvan esas condiciones y exista autorización para configurar el servicio.
- **Fuera de alcance:** crear otros proyectos, Codespaces, workflows, variables o servicios; implementar código o configurar CI. Tampoco se autoriza actualizar planes ni habilitar facturación.

Node.js 26 LTS es la recomendación de runtime del documento de arquitectura frontend, no una versión ya fijada. La versión concreta y sus parches se revisarán cuando corresponda, antes de actualizar la configuración del runtime. Node.js, npm, Angular CLI y el compilador se ejecutarán en el entorno remoto de construcción de Vercel; Codespaces es una opción separada y opcional, nunca un requisito del flujo acordado.

## Estado comprobado de F2-08

| Ajuste o comprobación | Estado |
|---|---|
| Proyecto Vercel | `cromify-app` |
| Repositorio conectado | `emarinba/cromify` |
| Integración Git | Vercel está conectado a GitHub. |
| Root Directory | `frontend` |
| Framework Preset | Angular |
| Build Command | `npm run build` |
| Output Directory | `dist/cromify-frontend/browser` |
| Rama de producción | `main` genera Production. |
| Rama de Preview | `develop` genera Preview automáticamente. |
| Estado y enlaces de Preview | La Preview de `cromify-app` está `Ready`. En la [PR #25](https://github.com/emarinba/cromify/pull/25), el bot publicó deployments `Ready` y enlaces de rama para [cromify](https://cromify-git-develop-emarinbas-projects.vercel.app) y [cromify-app](https://cromify-app-git-develop-emarinbas-projects.vercel.app); ambos corresponden a `develop`. |
| Rutas verificadas | En la Preview de `cromify-app`, `/`, `/private` y `/administration` se probaron con acceso directo y recarga. |
| PR de comprobación | La PR #25 va de `develop` hacia `main`, permanece abierta y no está mergeada. Sus enlaces Vercel apuntan a deployments de `develop`; no se afirma que sean deployments exclusivos de la PR. |
| Backend | Supabase Free está aprobado para V1, pero aún no está integrado. La autenticación concreta, el correo público y las copias y recuperación de base de datos y Storage siguen pendientes en F2-04. |
| Pendiente | No se ha comprobado ni se requiere un deployment exclusivo de PR. La integración con backend y la persistencia siguen fuera de alcance hasta resolver las condiciones operativas pendientes y obtener autorización para configurar el servicio. |

## Recomendación ejecutiva

El flujo habitual autorizado dentro del presupuesto de **0 €** es:

1. **Edición de fuentes:** Copilot modifica los archivos fuente desde VS Code en el Mac. No se instalan ni ejecutan Node.js, npm, Angular CLI, dependencias ni herramientas de compilación localmente.
2. **Sincronización:** se suben los cambios a GitHub mediante el flujo de revisión aprobado.
3. **Build y Preview:** el proyecto `cromify-app` está configurado para instalar dependencias y compilar Angular desde `frontend/`, con Angular Preset y `npm run build`. `main` genera Production y `develop` genera Preview. La Preview de `cromify-app` está `Ready`. Los deployments y enlaces que Vercel publicó en la PR #25 corresponden a `develop`, no a deployments exclusivos de la PR.
4. **Diagnóstico:** los fallos de build se identifican en los logs de Vercel y se corrigen con Copilot mediante cambios de fuente y una nueva subida a GitHub.
5. **Verificación manual:** el propietario ha probado en la Preview de `cromify-app` las rutas `/`, `/private` y `/administration`, incluidas la entrada directa y la recarga.
6. **Codespaces opcional:** el propietario puede configurarlo y usarlo puntualmente por su cuenta dentro de la cuota gratuita personal. No es requisito para el desarrollo habitual, build, pruebas ni cierre de F2-02. No crear ni configurar Codespaces como parte de esta planificación.

El **coste autorizado actualmente es 0 €**. Los planes gratuitos tienen límites de cuota, uso y elegibilidad; no se autoriza superar esos límites mediante facturación. Si una cuota gratuita resulta insuficiente, una función requiere un plan de pago o el uso deja de cumplir las condiciones del plan, se detiene esa parte y se solicita autorización. Nunca se actualiza un plan ni se habilita facturación por iniciativa propia. Cualquier posible inversión futura requiere una decisión expresa del propietario.

## 1. Desarrollo remoto

| Opción | Funcionamiento y experiencia | GitHub y Copilot | Coste y límites consultados | Instalación/configuración y valoración |
|---|---|---|---|---|
| **GitHub Codespaces (opcional)** | Máquina virtual remota con contenedor Linux, accesible desde navegador o VS Code Web. Puede servir para trabajo puntual si el propietario decide configurarlo. | Integración con GitHub; Copilot depende de una licencia/experiencia compatible y no es una dependencia de esta vía opcional. | En cuentas personales Free: 120 horas de cómputo y 15 GB-mes de almacenamiento incluidos; el cómputo se pondera por tamaño (120 core-hours equivalen a 60 horas en 2 cores). Son límites gratuitos, no presupuesto para excederlos. Las tarifas publicadas por uso adicional (por ejemplo, 2 cores $0.18/h y almacenamiento $0.07/GB-mes) son solo referencia de costes no autorizados. No aplica cuota gratuita personal a planes de organizaciones. | El propietario puede configurarlo y usar solo la cuota gratuita de una cuenta personal; si se agota, detener el uso hasta renovación o autorización. No crear ni configurar Codespaces en F2-02. No es necesario para editar fuentes, compilar, probar ni cerrar la Issue. |
| **Ona (antes Gitpod)** | Su oferta oficial actual describe equipos/VMs de desarrollo en la nube y despliegues en la VPC; está orientada a entornos empresariales y agentes. Puede encajar si Cromify necesitara controles de red, auditoría o gobierno avanzados. | El proveedor anuncia integraciones con repositorios y herramientas; habría que validar el flujo exacto con GitHub, Codespaces-equivalente en navegador y Copilot antes de elegirlo. | La página consultada dirige a contacto comercial; no publica un precio de autoservicio que permita estimar el coste de Cromify. | Herramientas y dependencias se ejecutarían remotamente. Añade proveedor, integración, evaluación de seguridad y negociación comercial. No se recomienda para una V1 sin un requisito de VPC o gobierno que lo justifique. |
| **StackBlitz / WebContainers (excluido)** | IDE en navegador con toolchain Node ejecutada en el equipo cliente. | No forma parte del flujo previsto. | No se evalúa como entorno de Cromify. | Excluido expresamente; no utilizar para desarrollar, compilar ni probar el proyecto. |

### Copilot y edición desde VS Code

Copilot modifica los archivos fuente desde VS Code en el Mac como parte del flujo habitual. El editor no ejecuta Angular ni el toolchain: no se instalan ni ejecutan localmente Node.js, npm, Angular CLI, dependencias o herramientas de compilación. No contratar planes adicionales ni habilitar consumo facturable para Copilot sin autorización expresa; si el flujo requiriera un coste adicional, detenerlo y pedir autorización.

Codespaces ofrece VS Code para navegador, pero es una opción independiente y opcional que el propietario puede configurar puntualmente por su cuenta. Su disponibilidad no es requisito para trabajar con Copilot en VS Code local.

## 2. Compilación y pruebas remotas

| Opción | Funcionamiento e integración | Coste y límites consultados | Valoración para Cromify |
|---|---|---|---|
| **GitHub Actions (posible CI de F2-07)** | Workflows versionados en `.github/workflows`; jobs pueden ejecutar análisis, tipos y pruebas en runners remotos y publicar checks junto a la PR. No es el flujo habitual de instalación/build/Preview de F2-02, que corresponde a Vercel. | Para repositorios públicos, los runners estándar hospedados son gratuitos e ilimitados según GitHub. Esta gratuidad es la única autorizada: no usar runners mayores o de pago. Si cambia la visibilidad o alguna función/almacenamiento implica cargos, detener esa parte y pedir autorización, sin habilitar facturación. | F2-07 decidirá si hacen falta chequeos adicionales en Actions y cuáles caben en 0 €. No configurarlo como parte de F2-02 ni duplicar el build de Vercel sin necesidad aprobada. |
| **CircleCI** | CI SaaS que puede conectarse a GitHub y ejecutar jobs remotos con estados/resultados asociados al repositorio. Requiere integrar una segunda plataforma, permisos y configuración de credenciales/contextos. | Página oficial consultada: plan Free de $0, hasta 5 usuarios activos, 30.000 créditos/mes, 1 GB de red y 2 GB de almacenamiento. El consumo depende de clase de recursos y duración; la página anuncia Performance desde $15/mes y uso por créditos. Verificar plan y precios antes de contratar. | Alternativa técnicamente viable, pero duplica administración y billing frente a Actions. No se justifica mientras GitHub Actions cubra las pruebas de Angular. |
| **Vercel como build y Preview habitual** | El proyecto `cromify-app` está conectado a `emarinba/cromify`; usa Root Directory `frontend`, `npm run build` y Output Directory `dist/cromify-frontend/browser`. `main` genera Production y `develop` Preview. | La Preview de `cromify-app` está `Ready`; el propietario verificó sus tres rutas base por acceso directo y recarga. El bot publicó en la PR #25 enlaces de deployments `Ready` de `cromify` y `cromify-app` correspondientes a `develop`, no exclusivos de la PR. | Usar Hobby solo mientras el uso cumpla sus condiciones y se mantenga en 0 €. Si se alcanza una cuota, se requiere una función de pago o el uso deja de ser elegible, detener el flujo y pedir autorización; no actualizar el plan ni habilitar facturación. |

### Secuencia sugerida de un cambio

1. Copilot modifica los archivos fuente desde VS Code en el Mac. No se ejecutan comandos de build ni herramientas Angular localmente.
2. Se suben los cambios a GitHub mediante el flujo de revisión aprobado.
3. Vercel está configurado para instalar dependencias y compilar desde `frontend/`. La Preview de `cromify-app` y los deployments de ambos proyectos publicados por el bot en la PR #25 aparecen `Ready`; esos enlaces corresponden a `develop`.
4. El propietario ha comprobado en la Preview de `cromify-app` las rutas `/`, `/private` y `/administration` por acceso directo y recarga. La PR #25 no está mergeada y no se presenta como origen de un deployment exclusivo de PR.
5. Si se aprueban chequeos automatizados adicionales, se ejecutan remotamente según F2-07 y solo con uso gratuito. Codespaces puede configurarse opcionalmente por el propietario; no es necesario para ninguna de estas etapas.
6. La rama `demo` puede actualizar su URL gratuita de Preview; no se compra dominio. Producción permanece separada. Si cualquier paso requiere gasto o deja de ser elegible para Hobby, detenerlo y pedir autorización.

Los fixtures y datos de pruebas son sintéticos. Aunque Supabase Free está aprobado, la integración con persistencia y las pruebas que necesiten un proveedor se condicionan a resolver las tareas operativas pendientes de F2-04 y obtener autorización para configurar el servicio. F2-02 no exige instalar ni ejecutar herramienta de pruebas o compilación en el Mac, ni requiere Codespaces para cerrar la Issue.

## 3. Previews, demo estable y producción en Vercel

Vercel ofrece tres ambientes base: Local, Preview y Production. La opción Local de Vercel requiere CLI/local tooling y queda expresamente **fuera** de Cromify. El propietario edita fuentes localmente con VS Code, pero instalación, build y despliegue ocurren en Vercel; las Previews se revisan desde el navegador.

| Destino | Propuesta | URL/duración | Datos y credenciales |
|---|---|---|---|
| **Preview temporal** | Preview generado desde cada PR/commit para revisión de ese cambio. | URL específica del deployment; se conservan según la política de retención. | Variables Preview propias y servicios no productivos. Las URLs generadas son públicas por defecto salvo que se configure Deployment Protection. No exponer datos personales ni secretos de producción. |
| **Demo estable** | Rama protegida `demo` asignada a una rama de Preview. Cada actualización reemplaza la versión servida en la URL estable. Mantener el despliegue separado de las URLs efímeras de PR y de la URL de producción. | URL gratuita de Preview asociada a la rama `demo`; no comprar dominio. | Variables específicas de la rama y dataset sintético reiniciable. Supabase Free está aprobado, pero cualquier persistencia para la demo espera resolver las condiciones operativas pendientes y obtener autorización; si no es posible sin cargos, no activarla. |
| **Producción** | Solo el deployment de la rama de producción, con una URL pública disponible sin coste. No usarlo para QA, demo o pruebas. | URL de Vercel disponible en Hobby; no comprar dominio. Publicación mediante proceso de release aprobado. | Credenciales y datos reales exclusivos. Nunca se comparten con previews, demo o tests. Si su uso no es elegible para Hobby sin cargos, no publicar. |

Vercel documenta que el URL de rama apunta al deployment más reciente de esa rama y permanece estable entre pushes. Se propone usar esa URL gratuita de Preview para `demo`, sin comprar dominio. Las Custom Environments con nombre propio son de Pro/Enterprise y quedan descartadas bajo el presupuesto actual. La rama `demo` no equivale a aislamiento completo por proyecto/entorno; no se conectará a servicios con cargos ni a producción.

**Riesgo de primer deployment:** Vercel considera el primer deployment de un proyecto como Production incluso si parte de otra rama o se invoca como preview. `cromify-app` ya está creado; para este proyecto se ha comprobado que `main` genera Production y `develop` genera Preview. La advertencia sigue aplicando a futuros proyectos.

### Coste y límites de Vercel consultados

- **Coste autorizado actualmente: 0 €.** Solo se permite Vercel Hobby, y únicamente mientras el uso de Cromify cumpla sus condiciones de uso personal y no comercial. Si esa compatibilidad no se cumple o deja de cumplirse, detener Vercel y pedir autorización.
- **Límites Hobby consultados:** $0/mes; entre otros, 100 deployments/día, 100 GB/mes de fast data transfer y 1 millón de CDN requests/mes. El build básico usa máquinas de 2 vCPU/8 GB. Hobby tiene límites, no es uso ilimitado. Si se alcanza una cuota o se requiere una capacidad de pago, detener el uso afectado; no habilitar cargos ni actualizar el plan.
- **Límites y planes no autorizados:** Pro se publica desde $20 USD/mes más posible consumo; Custom Environments y funciones de protección pueden requerir pago. Se incluyen solo como referencia de posibles inversiones futuras; no están autorizados.
- **Condiciones:** límites, precios y elegibilidad dependen del uso, plan y términos vigentes. No contratar Pro/equipos ni habilitar pagos por consumo, funciones o controles de pago. Si Vercel requiere un plan de pago o el uso deja de ser elegible para Hobby, parar y solicitar decisión expresa al propietario.
- **Posibles inversiones futuras:** dominio, Pro/equipos, protección de pago, builds/transferencia o servicios adicionales. Ninguna está aprobada; cada una requiere autorización expresa previa. Una SPA estática sin backend reduce componentes, pero no elimina los límites del plan.

## 4. Mapa recomendado de entornos

| Entorno | Dónde corre el trabajo | Propósito | Separación requerida |
|---|---|---|---|
| **Edición de fuentes (habitual)** | Copilot en VS Code en el Mac, limitado a editar archivos fuente. | Crear/modificar los shells y subir cambios a GitHub. | No instalar ni ejecutar Node.js, npm, Angular CLI, dependencias o build tools en el Mac. No usar StackBlitz/WebContainers. |
| **Construcción y Preview (habitual)** | `cromify-app` usa Root Directory `frontend`, Angular, `npm run build` y Output Directory `dist/cromify-frontend/browser`; `main` genera Production y `develop` Preview. | La Preview está `Ready`; el propietario verificó `/`, `/private` y `/administration` por acceso directo y recarga. Los enlaces publicados por Vercel en la PR #25 corresponden a `develop`, no a deployments exclusivos de la PR. | Solo si el uso cumple las condiciones personales y no comerciales de Hobby y permanece en 0 €. Si no, detener el flujo; no actualizar ni habilitar facturación. |
| **Codespaces (opcional)** | Entorno remoto de desarrollo que el propietario puede configurar y utilizar puntualmente por su cuenta. | No forma parte del ciclo habitual ni bloquea F2-02. | Solo dentro de la cuota gratuita personal; no es requisito para editar, compilar, probar o cerrar F2-02. |
| **Pruebas automatizadas adicionales** | Acciones remotas que se decidan posteriormente en F2-07; GitHub Actions es una opción si mantiene coste cero. | Chequeos separados de la instalación/build/Preview de Vercel; no duplicarlos sin necesidad aprobada. | Runners estándar gratuitos para repositorio público únicamente; detener si genera o puede generar cargos. |
| **Demo estable** | Vercel Hobby Preview asociada a rama persistente `demo`. | URL gratuita y duradera para mostrar una versión controlada, no ligada a una PR efímera. | No comprar dominio. URL/variables y dataset separados de PR Preview y producción; no usar backend productivo ni servicios que generen cargos. |
| **Producción** | Vercel Production, solo con autorización de publicación y dentro de Hobby elegible. | Servicio público real, con URL de Vercel sin coste; no comprar dominio. | Entorno, datos y credenciales exclusivos. Si requiere pagos o el uso no es elegible para Hobby, detener publicación/servicio y pedir autorización; no actualizar plan. |

Los términos “aislamiento de servicios” no obligan a elegir un proveedor de backend en esta Issue. Supabase Free ya está aprobado en F2-04; siguen pendientes sus condiciones operativas y la autorización para configurar el servicio. No activar servicios facturables ni habilitar facturación. Si la integración y la persistencia no pueden mantenerse a coste cero, aplazarlas hasta una decisión expresa del propietario.

## 5. Ventajas, inconvenientes y riesgos de la combinación propuesta

### Ventajas

- Copilot puede editar fuentes desde VS Code en el Mac sin instalar ni ejecutar runtimes o comandos de desarrollo localmente.
- GitHub mantiene el repositorio y recibe los cambios; Vercel centraliza la instalación de dependencias, compilación y Preview.
- Los logs de Vercel y la URL de Preview dan un ciclo directo de diagnóstico y revisión desde navegador.
- La revisión manual en ordenador y móvil no requiere Codespaces ni herramientas locales.
- Codespaces queda disponible como opción puntual a cargo del propietario, sin ser requisito ni introducir dependencia al plan de F2-02.
- GitHub Actions puede añadir comprobaciones remotas en F2-07 si se aprueban y caben en el uso gratuito; no se duplica automáticamente el build de Vercel.
- La rama estable `demo` y las previews por commit tienen propósitos distintos; producción conserva su rama, URL de Vercel y credenciales separadas, sin comprar un dominio.
- Se empieza con servicios ya alineados con Cromify (GitHub y Vercel están en el flujo actual), sin autorizar consumo de pago ni añadir un proveedor de CI/IDE sin necesidad.

### Inconvenientes y dependencias

- Si el propietario decide usar Codespaces opcionalmente, consumirá su cuota gratuita de cómputo y almacenamiento; una sesión olvidada puede agotarla. Deberá detenerlo al agotarse la cuota y no habilitar cargos.
- Acceso a Codespaces puede facturarse a la persona propietaria o a una organización; las cuotas personales no se aplican de igual forma a una cuenta organizativa.
- El flujo previsto utiliza Copilot desde VS Code en el Mac, sin instalar ni ejecutar el toolchain. No ampliar la licencia ni habilitar cargos adicionales sin autorización expresa.
- La automatización de Actions, si se aprueba en F2-07, puede duplicar trabajos que Vercel ya realiza y consumir cuota; no es necesaria para el flujo habitual de F2-02.
- Vercel Preview es públicamente accesible por defecto si no se activa protección. Los datos deben ser sintéticos incluso si la URL parece difícil de adivinar.
- Una rama de demo bajo Preview comparte proyecto y categoría de entorno con previews temporales; las variables por rama permiten separación de configuración, pero no aislamiento total. Un Custom Environment o proyecto separado puede requerir pago y queda excluido bajo el presupuesto actual.
- Aunque Supabase Free está aprobado, las pruebas de persistencia y la demo con datos compartidos quedan pendientes hasta resolver las condiciones operativas de F2-04 y recibir autorización para configurar el servicio; no activar servicios que puedan generar cargos.

### Riesgos y controles a decidir

| Riesgo | Control propuesto |
|---|---|
| Agotar la cuota gratuita de Codespaces opcional o generar cargos por máquinas/almacenamiento. | Codespaces no es requisito ni parte del flujo habitual. Si el propietario decide usarlo, limitarse a su cuota personal gratuita; detenerlo al agotarse, sin activar facturación. |
| GitHub Actions empieza a requerir pagos por cambio de visibilidad, runner o función. | Mantener el repositorio público y usar solo runners estándar gratuitos. Detener CI si esas condiciones cambian; no elegir runners de pago ni habilitar facturación. |
| Vercel Hobby alcanza límites o el uso no cumple sus términos. | Usar Hobby solo si sigue siendo compatible con uso personal y no comercial. Detener previews/servicio afectado y consultar al propietario; nunca actualizar a Pro ni activar cargos. |
| Acceso a datos productivos desde PR o Preview. | Variables separadas por ambiente/rama, mínimo privilegio y datasets sintéticos. No copiar tokens ni valores de Production a Preview. |
| URL de Preview compartida fuera del equipo. | No poner datos sensibles; elegir Vercel Deployment Protection si el acceso debe restringirse, comprobando plan y experiencia de autenticación. |
| Pull request no confiable intentando acceder a secretos del workflow. | Proteger eventos/permisos de Actions; no exponer secrets de entorno a workflows de forks o PR no confiables; configurar los checks y permisos tras revisión de seguridad. |
| Primer deployment de Vercel se crea como Production. | Planificar cuidadosamente las ramas y verificar el ambiente antes de publicar; no comprar ni asociar un dominio. |
| Dependencia accidental de una integración de backend todavía no autorizada. | Empezar con fixtures/mocks; bloquear persistencia e integración real hasta resolver las condiciones operativas pendientes de F2-04 y recibir autorización para configurar el servicio. |

## 6. Flujo aprobado y aspectos operativos por concretar

El propietario ya ha aprobado el **presupuesto de 0 €** y las restricciones de consumo descritas en esta propuesta. No están pendientes de aprobación planes de pago: están prohibidos salvo autorización expresa posterior.

1. **Edición habitual:** Copilot trabaja sobre archivos fuente desde VS Code en el Mac; no se instalan ni ejecutan runtimes, dependencias o herramientas de compilación en ese equipo.
2. **Build y Preview:** Vercel está conectado a GitHub; `main` genera Production y `develop` Preview. La Preview de `cromify-app` está `Ready` y sus tres rutas base se probaron con acceso directo y recarga. La PR #25 sigue abierta y sin mergear; el bot publicó enlaces de deployments `Ready` para ambos proyectos, correspondientes a `develop`, no exclusivos de la PR.
3. **Codespaces:** herramienta opcional que el propietario podrá configurar y utilizar puntualmente por su cuenta, dentro de la cuota gratuita personal. No se crea ni configura para F2-02 y no es requisito para cerrar la Issue.
4. **StackBlitz:** excluido del flujo previsto.
5. **Runtime remoto:** Node.js 26 LTS es la línea recomendada; revalidar versión y parches cuando corresponda, antes de actualizar la configuración del runtime. La ejecución de Node y Angular CLI ocurre en Vercel, no en el Mac.
6. **CI:** F2-07 puede decidir chequeos adicionales en GitHub Actions, solo con runners estándar gratuitos para el repositorio público y sin consumo facturable. No es el flujo habitual de build/Preview de F2-02.
7. **Vercel:** usar Hobby solo mientras el uso cumpla las condiciones personales y no comerciales del plan. No Pro, equipos de pago ni protecciones de pago. Si no es elegible o se requiere pagar, detener el uso afectado.
8. **Datos/servicios:** Supabase Free está aprobado como backend de V1. Resolver las condiciones operativas pendientes de F2-04 y mantener separación de pruebas, demo y producción; no activar servicios que puedan generar cargos ni configurar el proveedor sin autorización.
9. **Inversiones futuras:** cualquier plan, dominio, servicio, capacidad o consumo de pago requerirá decisión expresa del propietario antes de contratarlo o habilitar facturación.

## 7. Criterios verificables para cerrar F2-03

- El flujo habitual distingue edición de fuentes con Copilot en VS Code del Mac (sin toolchain local), subida a GitHub, instalación/build/Preview en Vercel, diagnóstico con logs y revisión en navegador en ordenador y móvil.
- El presupuesto autorizado para la primera versión es 0 €; no se contratan servicios ni se permite consumo facturable.
- Codespaces es opcional, lo puede configurar el propietario por su cuenta y no es requisito para desarrollar, compilar, probar ni cerrar F2-02.
- StackBlitz/WebContainers no forman parte del flujo previsto.
- No se instalan ni ejecutan Node.js, npm, Angular CLI, dependencias ni herramientas de build en el Mac.
- Vercel está conectado a GitHub; `main` genera Production y `develop` genera Preview.
- La Preview de `cromify-app` está `Ready`; el propietario comprobó `/`, `/private` y `/administration` mediante acceso directo y recarga.
- La PR #25 va de `develop` hacia `main`, sigue abierta y sin mergear. Vercel publicó deployments `Ready` y enlaces Preview para `cromify` y `cromify-app`; corresponden a `develop`, no a deployments exclusivos de la PR.
- Supabase Free está aprobado, pero no hay backend integrado; la integración real y la persistencia esperan a que se resuelvan las condiciones operativas pendientes de F2-04 y exista autorización para configurar el servicio.
- GitHub Actions usa únicamente runners estándar gratuitos mientras el repositorio sea público; si deja de aplicar la gratuidad, CI se detiene antes de generar cargos.
- Vercel usa Hobby solo si Cromify cumple las condiciones personales y no comerciales; no se contrata Pro, no se usan servicios de pago y no se compra dominio para la demo.
- La demo estable usa la rama `demo` y su URL gratuita de Preview.
- F2-04 registra Supabase Free como backend aprobado para V1; siguen pendientes sus condiciones operativas y la autorización para configurar el servicio, sin activar servicios que puedan generar cargos.
- Si una cuota gratuita es insuficiente, una función requiere pago o el uso deja de cumplir los términos del plan gratuito, se detiene esa parte y se solicita autorización al propietario. No se actualizan planes ni se habilita facturación por iniciativa propia.
- Queda diferenciada la ejecución de edición/desarrollo, CI de compilación/pruebas, URL de Preview por cambio, demo estable y Production.
- Previews y demo tienen política explícita de URL, datos sintéticos, credenciales y separación de Production.
- Se identifican los escenarios bloqueados por backend/F2-04 y los que pueden ejecutarse sin servicios externos.
- Los planes, límites y riesgos se enlazan a documentación oficial vigente; Supabase Free figura como aprobado para V1 y las alternativas no aprobadas no se presentan como proveedores elegidos.
- La propuesta original de F2-03 no creó cuentas, repositorios de configuración, Codespaces, workflows, proyectos, servicios ni deployments. La configuración y el despliegue actuales de `cromify-app` corresponden al trabajo posterior de F2-08; no se crean recursos adicionales como parte de esta definición.

## Fuentes oficiales consultadas

Consulta: **2026-12-03**. Las cifras de cuotas y límites gratuitos son referencias consultadas, no permiso para excederlas. Revalidarlas antes de activar un plan o servicio. Cualquier gasto futuro requiere autorización expresa del propietario.

### GitHub Codespaces y Copilot

- [Qué es GitHub Codespaces](https://docs.github.com/en/codespaces/about-codespaces/what-are-codespaces).
- [Quickstart de Codespaces y VS Code para navegador](https://docs.github.com/en/codespaces/quickstart).
- [Dev containers](https://docs.github.com/en/codespaces/setting-up-your-project-for-codespaces/adding-a-dev-container-configuration/introduction-to-dev-containers).
- [Facturación, cuotas y precios de Codespaces](https://docs.github.com/en/billing/concepts/product-billing/github-codespaces).
- [Dónde utilizar GitHub Copilot](https://docs.github.com/en/copilot/get-started/where-to-use-github-copilot), [prerrequisitos de Copilot en IDE](https://docs.github.com/en/copilot/get-started/quickstart-for-using-github-copilot-in-your-ide), [matriz de funciones](https://docs.github.com/en/copilot/reference/copilot-feature-matrix) y [planes de Copilot](https://github.com/features/copilot/plans).

### CI

- [Workflows de GitHub Actions](https://docs.github.com/en/actions/concepts/workflows-and-actions/workflows).
- [Selección de runners hospedados](https://docs.github.com/en/actions/how-tos/write-workflows/choose-where-workflows-run/choose-the-runner-for-a-job).
- [Facturación de GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions).
- [Precios de CircleCI](https://circleci.com/pricing/).

### Previews, demo y despliegue

- [Integración Git de Vercel](https://vercel.com/docs/git).
- [Angular y frameworks compatibles](https://vercel.com/docs/frameworks/more-frameworks).
- [Ambientes, ramas de preview y primer despliegue](https://vercel.com/docs/deployments/environments).
- [URLs únicas y URLs estables por rama](https://vercel.com/docs/deployments/generated-urls).
- [Variables por ambiente](https://vercel.com/docs/environment-variables).
- [Protección de deployments](https://vercel.com/docs/deployment-protection).
- [Precios y recursos de Vercel](https://vercel.com/docs/pricing), [Hobby](https://vercel.com/docs/plans/hobby) y [Pro](https://vercel.com/docs/plans/pro-plan).
- [WebContainers: runtime Node dentro del navegador](https://webcontainers.io/guides/introduction).
- [Ona: entornos cloud](https://ona.com/cases/ona-environments) y [contacto comercial](https://ona.com/contact/sales).

