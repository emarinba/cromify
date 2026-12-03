# Instrucciones permanentes del proyecto Cromify

## 1. Objetivo

Construir una nueva versión de Cromify desde cero. La aplicación histórica del repositorio es una primera versión básica y una referencia funcional para comprender flujos y funcionalidades; no es el modelo definitivo que deba reproducirse.

La nueva Cromify aspira a ser una plataforma completa, moderna y utilizada por muchos coleccionistas. La visión contempla evaluar qué funcionalidades actuales conservar y migrar, rediseñar integralmente la UX/UI y los flujos, permitir nuevas funcionalidades y evolución del producto, y preparar una arquitectura que pueda crecer en usuarios y capacidades sin complejidad prematura.

No asumir que todas las funcionalidades actuales se migrarán ni decidir funcionalidades, arquitectura pendiente o prioridades sin la revisión y aprobación correspondientes.

Vercel es la plataforma de despliegue inicial. La aplicación nueva será independiente a nivel de implementación y podrá desplegarse públicamente.

El código antiguo se conserva en un tag histórico de GitHub. No eliminar ni modificar ese tag.

## 2. GitHub como centro de gestión

GitHub es la fuente de verdad del proyecto.

Utilizar:
- Repositorio para código y documentación.
- Issues para todas las tareas.
- Milestones para las fases.
- Projects para el seguimiento global.
- Labels para clasificar y priorizar.
- Pull Requests para revisar los cambios.
- GitHub Actions para comprobaciones y automatizaciones.

No mantener tareas de desarrollo únicamente en conversaciones o documentos privados. Deben estar reflejadas en GitHub.

## 3. Planificación obligatoria de cada fase

Antes de desarrollar una fase:

1. Analizar el estado actual del proyecto.
2. Definir los objetivos y el alcance de la fase.
3. Identificar requisitos y dependencias.
4. Preparar un plan de construcción en `docs/`.
5. Descomponer el plan en tareas pequeñas.
6. Crear los Issues correspondientes en GitHub.
7. Vincular los Issues a su Milestone.
8. Clasificarlos mediante Labels.
9. Establecer criterios de aceptación y pruebas.

Una fase no estará lista para desarrollarse hasta que su planificación esté documentada y sus Issues creados.

## 4. Estructura de los planes

Cada fase tendrá un documento propio en `docs/plan-construccion/`.

Cada documento deberá incluir:
- Identificador y nombre de la fase.
- Objetivos.
- Alcance y exclusiones.
- Funcionalidades implicadas.
- Decisiones técnicas y justificación.
- Tareas necesarias.
- Dependencias.
- Riesgos.
- Criterios de aceptación.
- Estrategia de pruebas.
- Relación de Issues de GitHub.
- Resultado esperado.

Actualizar los documentos cuando cambien las decisiones o el alcance.

No borrar el historial de decisiones: registrar los cambios relevantes.

## 5. Estructura obligatoria de los Issues

Cada Issue deberá incluir:
- Título claro.
- Descripción del problema o necesidad.
- Historia de usuario cuando corresponda.
- Alcance concreto.
- Criterios de aceptación verificables.
- Requisitos técnicos.
- Dependencias y relaciones con otros Issues.
- Pruebas necesarias.
- Milestone.
- Prioridad y Labels.

Los Issues deben ser pequeños y abordables. Evitar tareas excesivamente grandes o ambiguas.

Utilizar referencias cruzadas entre Issues relacionados.

## 6. Desarrollo por Issues

Trabajar progresivamente, un Issue cada vez, salvo que varias tareas independientes estén expresamente autorizadas.

Para cada Issue:

1. Comprobar su estado y dependencias.
2. Crear una rama específica cuando corresponda.
3. Implementar únicamente el alcance aprobado.
4. Ejecutar las pruebas.
5. Corregir los errores encontrados.
6. Revisar posibles regresiones.
7. Actualizar la documentación.
8. Preparar un Pull Request vinculado al Issue.
9. Informar del resultado y esperar aprobación.

No cerrar un Issue simplemente porque se haya escrito código. Debe cumplir sus criterios de aceptación.

## 7. Refinamiento y resolución de problemas

Durante el análisis y desarrollo:

- Detectar tareas incompletas, errores y dependencias.
- Refinar Issues ambiguos.
- Crear Issues nuevos cuando aparezcan necesidades no previstas.
- Relacionar los nuevos Issues con su fase.
- Actualizar los planes afectados.
- Documentar las decisiones y motivos de los cambios.
- Evitar duplicados.
- No ocultar problemas ni marcar tareas como completadas sin verificarlas.

Las operaciones rutinarias de planificación y gestión de Issues están permitidas cuando el propietario ha autorizado la fase correspondiente.

## 8. Seguimiento del proyecto

Mantener actualizado el estado global:

- Fases planificadas.
- Fases aprobadas.
- Fases en desarrollo.
- Issues pendientes.
- Issues completados.
- Bloqueos.
- Decisiones pendientes.
- Riesgos.
- Próximos pasos.

Actualizar GitHub Project, Milestones, Issues y documentación cuando cambie el estado real.

## 9. Arquitectura e infraestructura

- Angular moderno con TypeScript es la tecnología principal aprobada para el frontend.
- Vercel es la plataforma de despliegue inicial.
- GitHub gestiona el código y el trabajo.
- Supabase (PostgreSQL, Auth, Storage y Realtime) es la propuesta de backend inicial; no tratarla como decisión definitiva hasta que se apruebe.
- Mantener separados los entornos de desarrollo y producción.
- Versionar las migraciones.
- No modificar la infraestructura ni la base de datos de la aplicación histórica.
- No incluir secretos ni credenciales en el código.

La arquitectura definitiva debe aprobarse antes de implementarse.

## 10. Seguridad y calidad

- Aplicar el principio de mínimo privilegio.
- Revisar RLS y permisos.
- Proteger credenciales y datos.
- Evitar migraciones destructivas.
- Comprobar criterios de aceptación.
- Ejecutar pruebas funcionales y automatizadas disponibles.
- Revisar diseño responsive y errores de consola.
- Comprobar regresiones y funcionalidades existentes.

No considerar una tarea terminada únicamente porque compile.

## 11. Autorizaciones

El propietario dirige el proyecto y conserva el control.

Se permite, dentro de una fase autorizada:
- Analizar y documentar.
- Preparar planes.
- Crear y actualizar Issues.
- Crear y actualizar Milestones y Projects.
- Clasificar y relacionar tareas.
- Refinar el backlog.

Requiere autorización expresa:
- Aprobar la arquitectura definitiva.
- Comenzar la implementación de una fase.
- Modificar el modelo de datos o ejecutar migraciones.
- Cambiar funcionalidades o seguridad.
- Crear o modificar infraestructura de producción.
- Hacer merges.
- Publicar en producción.
- Eliminar datos, repositorios, ramas o tags históricos.

La autorización para planificar no implica autorización para programar.

La autorización para desarrollar una fase no implica autorización para hacer merges ni publicar en producción.

## 12. Continuidad

Mantener documentación actualizada para retomar el trabajo en cualquier conversación.

Registrar la fase actual, estado de los Issues, decisiones, bloqueos y próximos pasos.

Consultar GitHub y la documentación antes de repetir trabajos.

## 13. Regla fundamental

Trabajar de forma progresiva, documentada y verificable.

Todo el desarrollo debe poder seguirse desde GitHub.

No inventar decisiones ni asumir autorizaciones.

El propietario debe poder conocer en todo momento qué se está haciendo, por qué, qué falta y qué se ha completado.