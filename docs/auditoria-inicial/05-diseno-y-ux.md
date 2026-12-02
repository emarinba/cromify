# 05 · Diseño visual y experiencia de usuario

> **Alcance y método:** se contrastaron el HTML, CSS y JavaScript del snapshot. Los hallazgos de estructura y handlers son estáticos; no se ejecutó la aplicación ni se probó en navegador, dispositivos o tecnologías asistivas. Los flujos funcionales completos se documentan en `02-funcionalidades.md` (Issue #3); aquí se tratan solo desde la experiencia de uso.

## 1. Estructura general de pantallas

El HTML organiza una sola página en zonas de autenticación, administración/analítica, gestión, dashboard de usuario, colección y perfil (`index.html:74-520`). También define cabecera de aplicación, modales y un único loader/toast global (`index.html:20-27, 35-61, 524-830`). Esta descripción se limita a la estructura de interacción; el catálogo funcional está en `02-funcionalidades.md`.

**Navegación:** no hay URL por vista ni navegación de historial entre vistas; se usan controles internos de volver (`js/utils.js`, `showView`). El flujo real en navegador y el comportamiento del botón atrás no se probaron.

## 2. Sistema visual

### 2.1 Paleta (variables CSS en `styles.css:11-95`)

| Rol | Variable | Valor | Uso probable |
|---|---|---|---|
| Primario | `--primary` | `#2D3748` | Texto fuerte, cabeceras, botón primario |
| Primario oscuro | `--primary-dark` | `#1A202C` | Texto principal en claro |
| Acento | `--accent` | `#ED8936` | Botón de analítica, alertas |
| Éxito | `--success` | `#48BB78` | Estado "tengo" |
| Peligro | `--danger` | `#F56565` | Estado "falta" |
| Info | `--info` | `#4299E1` | Información |
| Estado tengo | `--tengo` | `#48BB78` | Cromo poseído |
| Estado falta | `--falta` | `#F56565` | Cromo que falta |
| Estado cambiado | `--cambiado` | `#ED8936` | Cromo intercambiado |
| Estado repetido | `--repetido` | `#F6AD55` | Repetido (no existe como estado en datos) |
| Fondo | `--bg` | `#F7FAFC` | Fondo de página |
| Tarjeta | `--bg-card` | `#FFFFFF` | Fondo de tarjetas |
| Texto secundario | `--text-secondary` | `#718096` | Metadatos |
| Borde | `--border` | `#E2E8F0` | Separadores |

**Observaciones:**
- Los valores (grises `#2D3748`, `#718096`, `#E2E8F0`; verdes `#48BB78`; naranjas `#ED8936`) forman una paleta gris-verde-naranja. No se usa ninguna librería de CSS. **[COMPROBADO]** (valores) / **[DEDUCIDO]** (que no hay librería en uso).
- El color por defecto de álbum y categoría es `#10B981` (verde esmeralda), que **no está en la paleta del CSS**. Aparece en `index.html:546` y `:572`, en `js/admin-ui.js:130` y `:175`, y en la paleta de colores aleatorios de `js/utils.js:211`. **[COMPROBADO]**
- Otros colores por defecto distintos entre archivos: `#ED8936`, `#6366F1`, `#718096` (ver `08-problemas-y-limitaciones.md`, F-22). **[COMPROBADO]**
- Hay un modo oscuro (`body.dark-mode`) con reglas propias para cada componente: **101 selectores** que empiezan por `body.dark-mode`. **[COMPROBADO]** (`styles.css:96` y siguientes)

### 2.2 Tipografía

- Pila del sistema: `-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Inter', 'Roboto', sans-serif`. **[COMPROBADO]** (`styles.css:63`)
- **No se carga ninguna fuente externa.** `Inter` solo funciona si está instalada en el equipo. **[COMPROBADO]** (no hay `@font-face` ni `@import`)
- `'Google Sans'` se referencia en `styles.css:3400` sin cargarse. Cae a Roboto o Arial. **[COMPROBADO]**
- `'Courier New'` aparece en cuatro sitios (`styles.css:1910`, `:2170`, `:5312`, `:5367`), probablemente para importes o números. **[DEDUCIDO]**
- No hay escala tipográfica definida en variables. **[COMPROBADO]**

### 2.3 Iconos

- **Lucide** (`lucide@latest`) desde CDN, usando `<i data-lucide="...">`. **[COMPROBADO]** (`index.html:55`)
- Como `lucide@latest` no tiene versión fija, un cambio en el paquete puede alterar iconos sin aviso. **[COMPROBADO]**
- Algunos botones usan **emojis** como icono de cabecera de modal (`📋 Cromos Faltantes`, `index.html:693`). **[COMPROBADO]**
- Mezcla de iconos Lucide, emojis y símbolos Unicode (`×` en botones de cierre, `index.html:528`). **[COMPROBADO]**

### 2.4 Espaciado, sombras y radios

- Escala de espaciado en variables `--space-1` a `--space-16` (4 px a 64 px). **[COMPROBADO]** (`styles.css:55-72`)
- Cinco niveles de sombra (`--shadow-xs` a `--shadow-xl`). **[COMPROBADO]**
- La escala de espaciado no parece aplicarse de forma sistemática: en el CSS conviven variables `var(--space-*)` con valores en píxeles fijos. **[DEDUCIDO]** (no se ha contado con precisión)

### 2.5 Componentes

| Componente | Clases observadas | Observaciones |
|---|---|---|
| Botón | `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-outline`, `.btn-accent`, `.btn-google`, `.btn-sm`, `.btn-block`, `.btn-icon-sm`, `.btn-close` | Variantes numerosas. |
| Tarjeta de álbum | `.albums-grid`, `.album-card`, `.albums-available-grid` | |
| Tarjeta de colección | `.collections-grid`, `.profile-collections-grid` | |
| Cromo (vista álbum) | `.card-album-item`, `.status-tengo`, `.status-falta`, `.status-cambiado` | Estados por color de fondo y borde. |
| Cromo (vista lista) | `.card-list-item-compact`, `.card-num`, `.card-name`, `.card-meta` | `.card-list-item-compact` tiene 18 reglas CSS, pero **ningún archivo JS ni HTML la usa**: CSS sin uso. **[COMPROBADO]** |
| Grupo colapsable | `.card-group`, `data-group-key` | Expandir/colapsar. |
| Filtros | `#collectionFilters`, `.filters-bar`, `.filter-input`, `.filter-select` | Clases generadas por `js/user-ui.js`. |
| Modal | `.modal`, `.modal-content`, `.modal-body`, `.btn-close` | Hay **dos convenciones** de cierre: `data-close` y `data-modal`. La clase `.modal-close` se usa en 3 modales de perfil, pero **no tiene regla CSS**. **[COMPROBADO]** |
| Toast | `#toast`, `.toast` | Un único contenedor. |
| Loader | `#loader.loader.hidden` | Pantalla completa. |
| Cabecera | `.app-header`, `.user-menu-trigger`, `.user-menu-dropdown-global` | |
| Botón volver arriba | `#scrollTopBtn.scroll-top-btn` | |
| Estadísticas | `.stat-value`, `.profile-stat-value`, `.analytics-summary-grid` | |

**Observación:** hay **dos sistemas de modal** en `index.html` (con `class="modal-content"` y con `class="modal-body"`) y dos convenciones de atributos de cierre. **[COMPROBADO]** (`index.html:524-827`)

## 3. Responsive

### 3.1 Puntos de corte observados

| Punto de corte | Apariciones aproximadas | Uso |
|---|---|---|
| 399 / 400 / 480 / 479 px | Alta | Móvil pequeño |
| 599 / 600 / 640 px | Media | Móvil grande |
| 768 px | Muy alta (27 bloques) | Tablet vertical |
| 900 / 968 / 1024 px | Media | Tablet horizontal |
| 1200 / 1399 / 1400 / 1440 / 1600 px | Media | Escritorio |
| 375 px | Una vez (`styles.css:6255`) | Caso concreto |

**[COMPROBADO]** (104 bloques `@media` en total, `styles.css`)

**Problemas detectados en el CSS:**
- **Puntos de corte solapados e inconsistentes** (399 y 400, 479 y 480, 599 y 600). **[COMPROBADO]**
- **Reglas repetidas** para el mismo selector en distintos bloques (por ejemplo, bloques de 640 px y de 479 px que se repiten cinco veces en la zona 7.4xx-7.6xx). **[COMPROBADO]**
- **499 `!important`** para forzar estilos responsive, lo que dificulta predecir el resultado. **[COMPROBADO]**
- Muy probable que la cuadrícula de cromos tenga un número distinto de columnas según el bloque que gane la cascada. **[DEDUCIDO]** (no visto en pantalla)

### 3.2 Comportamiento esperado por dispositivo [DEDUCIDO, sin verificar]

- **Escritorio:** cuadrícula de varias columnas para cromos y tarjetas, menú de usuario en cabecera.
- **Tablet:** columnas reducidas; los modales ocupan más ancho.
- **Móvil:** una columna para cromos; botones de estado de tamaño táctil no garantizado; el menú de usuario depende de la cabecera.

**[SIN ACCESO]** Ninguno de estos puntos se ha comprobado visualmente. Hace falta una revisión en navegador real en ordenador, tablet y móvil.

## 4. Usabilidad de los flujos principales

El recorrido funcional completo y sus defectos pertenecen a `02-funcionalidades.md` (Issue #3); no se repiten aquí. Los siguientes puntos se limitan a señales de interacción identificables en el código:

| Área | Evidencia estática | Implicación UX / límite |
|---|---|---|
| Acceso y registro | Formularios con etiquetas asociadas en los campos principales, validación nativa (`required`, `type=email`, `minlength`) y avisos toast; el error de login también marca los dos campos (`index.html:97-148`, `js/app.js:163-203, 217-267`). | Hay orientación al completar y respuesta de error, pero los avisos no son texto junto al campo. No se comprobó su claridad ni el retorno de foco en navegador. |
| Acciones en la colección | Los controles laterales de estado son `div` con iconos y `title`, mientras que el listener delegado escucha clics (`js/user-ui.js:507-569, 761-800`). | Los estados dependen de color/icono y esos controles no son elementos nativos enfocables; existe una barrera de teclado demostrable en el markup/handler. La presentación táctil no se verificó. |
| Gestión administrativa | El importador incluye un ejemplo de formato CSV (`index.html:629-642`); las operaciones combinan loader, toast, `confirm()` y, para borrar álbumes, un segundo `confirm()` más `prompt()` (`js/admin-ui.js:227-270, 695-748`). | El ejemplo reduce dudas de formato. La secuencia de diálogos nativos puede ser pesada y su texto/orden no se adapta visualmente al contexto; no se evaluó con usuarios. |
| Perfil | Los diálogos de edición muestran etiquetas separadas de sus inputs y varios controles de icono (`index.html:412-435, 765-817`). | Las etiquetas sin asociación explícita dificultan identificar campos con tecnología asistiva. El resultado funcional de cambio de contraseña está documentado en `02-funcionalidades.md`, no se vuelve a analizar aquí. |

No se ejecutaron los recorridos; las conclusiones de esta sección describen código y estructura, no éxito observado de usuario.

## 5. Accesibilidad: hallazgos estáticos y comprobaciones pendientes

| Criterio | Evidencia en el snapshot | Conclusión / límite |
|---|---|---|
| Idioma, título y viewport | `<html lang="es">`, título y meta viewport definidos (`index.html:2-6`). | Presencia comprobada; no demuestra que todos los contenidos dinámicos anuncien idioma o título apropiado. |
| Semántica y ARIA | El HTML inicial no contiene atributos ARIA ni elementos `<dialog>`; el JS añade `aria-label` al botón creado por `ScrollToTop` (`js/scroll-to-top.js:12-20`). | La ausencia no es absoluta en tiempo de ejecución: ese único control recibe etiqueta, pero no se encontraron `aria-live`, `role="status"` o `aria-busy` para toast/loader. |
| Imágenes y avatares | No hay `<img>` en el HTML base; los avatares se representan con `div` (`index.html:408-416`). | No se pudo confirmar si los avatares dinámicos tienen alternativa textual accesible por otra vía. Los SVG de marca tampoco incluyen título accesible explícito en el markup revisado. |
| Etiquetas de campos | Hay 27 etiquetas `<label>`. Los formularios de acceso y algunos formularios de administración usan `for`; labels de importación, cambio masivo y diálogos de perfil aparecen separados de sus campos (`index.html:629-635, 663-671, 775-819`). | Asociación incompleta demostrable en esos casos; no debe inferirse que todos los campos estén etiquetados por contar los elementos `<label>`. |
| Nombre accesible de controles | Botones de tema, avatar y edición contienen solo iconos y usan `title` (`index.html:54, 412, 424, 434`); controles de estado de cromo son `div` con `title` (`js/user-ui.js:507-569`). | `title` no sustituye una etiqueta persistente visible/programática, especialmente en táctil; hace falta comprobar el árbol accesible real. |
| Teclado y foco | Hay 13 apariciones de `:focus`, ninguna `:focus-visible`; algunos estilos de foco eliminan `outline` y sustituyen por borde/sombra (`styles.css:733, 1186-1187, 2083-2087`). Las acciones `div` de estado se procesan solo mediante `click` (`js/user-ui.js:761-800`). | Barrera de teclado confirmable para esos `div`; suficiencia del indicador de foco en otros controles requiere revisión en navegador/teclado. |
| Diálogos | Los modales son `div`; `openModal`/`closeModal` solo alternan la clase (`js/utils.js:55-68`). Se cierran por botón o clic fuera (`js/ui.js:81-97`); Escape se gestiona para el menú de usuario, no para modales (`js/ui.js:43-46`). | No se encontró rol/modal, trampa/restauración de foco ni cierre Escape de modales en el código revisado. No se evaluó el comportamiento con lector de pantalla. |
| Contraste | Cálculo estático de tokens CSS sobre blanco: `--text-secondary #718096` 4,02:1; `--accent #ED8936` 2,55:1; `--success #48BB78` 2,43:1; `--danger #F56565` 3,03:1; `--info #4299E1` 3,05:1 (`styles.css:11-35`). | Son pares de referencia, no una auditoría de cada componente/estado. Ninguno alcanza 4,5:1 cuando se usa como primer plano sobre blanco; hay que comprobar usos reales, fondos y texto grande. |
| Movimiento y tema | No se encontraron `prefers-reduced-motion` ni `prefers-color-scheme`; existe un tema oscuro manual. | Confirmado en CSS; no se comprobó animación percibida ni legibilidad en ambos temas. |

**Conclusión:** no hay evidencia suficiente para declarar conformidad o incumplimiento global de WCAG. Sí hay barreras estáticas concretas (controles no semánticos/de teclado, etiquetas sin asociación y falta de anuncios ARIA) y combinaciones de color que requieren revisión contextual. Se necesitan pruebas manuales de teclado, lector de pantalla y mediciones por componente, además de revisión en navegador.

## 6. Coherencia visual entre secciones

- **Cabeceras de sección** con dos clases distintas (`.section-header` y `.view-header`) usadas en distintas vistas. **[COMPROBADO]** (`index.html`; el efecto visual real no se ha visto)
- **Dos modales de estadísticas** con estructuras distintas para faltantes y repetidos (ver §2.5). **[COMPROBADO]**
- **Colores de categoría** por defecto distintos según la pantalla (ver §2.1). **[COMPROBADO]**
- **Mezcla de idiomas** en mensajes de consola (`'Error getting albums'`) y en la interfaz en español. La interfaz es homogénea en español. **[COMPROBADO]**
- **Texto de botones inconsistente**: "Guardar" / "Aplicar Cambios" / "Enviar Enlace" / "Importar", con mayúsculas variables ("Iniciar Sesión" con S mayúscula, "Cerrar Sesión" igual). **[COMPROBADO]**

## 7. Estados de carga, errores y confirmaciones

| Estado | Comportamiento encontrado | Límite/impacto UX |
|---|---|---|
| Carga | El loader global solo alterna `hidden`; el markup contiene un spinner sin texto ni estado accesible (`index.html:22-24`, `js/utils.js:10-20`). | El usuario ve una indicación visual, pero no se anuncia como estado a tecnología asistiva. Además, `showLoader()` no acepta texto: el mensaje que se le pasa desde la eliminación no se representa (`js/admin-ui.js:256`). |
| Éxito y avisos | `showToast()` inserta texto, aplica tipo y lo oculta a los 3 segundos (`js/utils.js:26-52`). Se usa para confirmaciones y validaciones. | No hay `aria-live`/rol de estado; los mensajes temporales pueden no anunciarse o desaparecer antes de ser percibidos. No se comprobó su duración efectiva visualmente. |
| Validación y errores | Formularios combinan validación HTML, toasts y, en login, borde de error; algunos `catch` muestran `error.message` directamente (`js/app.js:185-203, 256-267`; `js/admin-ui.js:266-270, 740-744`). | El feedback no es uniforme ni siempre está asociado al campo. Mensajes técnicos dependen del error recibido; no se probaron respuestas reales de servicios. |
| Confirmación | Se usan cuadros nativos `confirm()`/`prompt()` para acciones sensibles y ciertos abandonos (`js/utils.js`, `js/admin-ui.js:227-252`, `js/user-ui.js:324-325`). | El navegador controla la presentación; el flujo de eliminación requiere varias interacciones y puede resultar intrusivo. No se evaluó con usuarios ni dispositivos. |

El inventario de errores funcionales está en `02-funcionalidades.md` y `08-problemas-y-limitaciones.md`; esta sección registra únicamente cómo se comunican o confirman en la interfaz.

## 8. Rendimiento percibido [DEDUCIDO]

- **Unirse a un álbum** tarda al menos 1,7 s de esperas fijas más las consultas (C-11).
- **Cada cambio de estado** lanza una consulta extra de estadísticas (`js/user-ui.js:868`, `:1014`).
- **La analítica** descarga tablas completas varias veces (C-07). Con muchos usuarios, la pantalla tardará.
- **Re-renderizado completo** de listas al expandir un grupo (`js/user-ui.js:769-783`).
- **CSS de 8.889 líneas** en una sola petición, sin minificar. Tamaño de 184 KB en disco.
- **Chart.js y Lucide** se cargan siempre, aunque solo se usan en el panel de administración (Chart.js) y en iconos de toda la app.

## 9. Pruebas existentes y límites de verificación

### 9.1 Inventario de pruebas en el snapshot

- No se encontraron archivos de pruebas automatizadas (`*.test.js`, `*.spec.js` u otros nombres de test), manifiesto/lockfile con scripts, configuración de runner (Jest/Vitest/Playwright/Cypress) ni workflows de CI que ejecuten pruebas.
- No se identificó una suite unitaria, de integración, end-to-end, visual o de accesibilidad automatizada.
- Esta Issue se resolvió mediante lectura estática; no se ejecutaron pruebas, no se usaron cuentas reales y no se modificaron datos.

La ausencia de esos archivos en el snapshot inspeccionado no permite descartar pruebas manuales o pipelines configurados fuera del repositorio.

### 9.2 Comprobaciones pendientes

- Renderizar en navegador los modos claro/oscuro y tamaños de móvil, tablet y escritorio; observar desbordamientos, cascada responsive, estados vacíos y foco.
- Recorrer con teclado todos los controles, en especial colección, menús y modales; probar lector de pantalla y anuncios de loader/toast.
- Medir contraste de combinaciones reales (incluidos estados y tema oscuro) y tamaños de objetivos táctiles; los cálculos de §5 solo cubren tokens sobre blanco.
- Ejecutar pruebas de usabilidad, compatibilidad de navegadores y rendimiento (LCP, CLS, INP) cuando exista entorno de prueba autorizado.
- No se generaron capturas ni se validó el comportamiento visual en un navegador.
