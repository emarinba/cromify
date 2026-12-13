# Kromly · Diseño de «Mis colecciones» (móvil y escritorio)

| | |
|---|---|
| **Estado** | **Aprobado** el 2026-12-13 con las decisiones finales de §14. Fase 1 implementada en Angular (§16). |
| **Fecha** | 2026-12-13 |
| **Ámbito** | Pantalla «Mis colecciones» y la base visual que compartirán Catálogo, Colección de un álbum y Álbum físico. |
| **Nombre del producto** | **Kromly** es el nombre visible en toda la interfaz y en `index.html`. Los nombres técnicos internos (paquete `cromify-frontend`, carpeta del repositorio, ruta de salida) se mantienen como `cromify`. |

---

## 0. Resumen

1. **Una sola tarea por pantalla:** encontrar un álbum y abrirlo. Cada álbum es una tarjeta con su portada en vertical (3:4), su título y una barra de progreso. Nada más.
2. **Identidad:** azul `#1D4FD7` como color de marca, fondos `#F5F7FB` y superficies blancas, azul también como color de la acción principal («Asociar álbum», texto blanco). El naranja queda reservado al estado «Cambiado» de los cromos. Tipografía Poppins para títulos e Inter para la interfaz.
3. **Navegación:** barra inferior de 4 destinos en móvil; carril lateral de 96 px en tableta; menú lateral de 256 px en escritorio. Mismos 4 destinos, mismo orden, mismos iconos en los tres casos. No hay barra superior de navegación en ningún tamaño.
4. **Responsive real:** 2 columnas de portadas en móvil (la portada manda), 3 en móvil grande y tableta vertical, 4 en tableta horizontal y escritorio, 5 en pantallas anchas. La cabecera, la navegación y el espaciado cambian con el tamaño; no se escala la versión de escritorio.
5. **Una proporción vertical 3:4** para portadas y para cromos en todo Kromly. Es la base que heredarán las otras tres pantallas.

---

## 1. Punto de partida: lo que hay hoy y qué se aprovecha

Inspección del repositorio (solo lectura):

| Hallazgo | Consecuencia para este diseño |
|---|---|
| Rutas: `/` es el catálogo (`DemoCatalogComponent`, bajo `PublicShellComponent`); `/private` es «Mi espacio» (`MySpaceComponent`) y `/private/profile` el perfil; `/albums/:albumId/collection \| matches \| missing` son las pantallas de un álbum. | Hoy no existe una pantalla «Mis colecciones»: su contenido vive dentro de «Mi espacio». Pasa a ser un destino propio y «Mi espacio» queda para perfil y cambios en marcha (§3). |
| Los dos *shells* (`public-shell`, `private-shell`) tienen un `<h1>` provisional («Zona pública» / «Zona privada») y una navegación de texto. `AppComponent` solo aporta el enlace «Saltar al contenido principal». | Se diseña un único marco de aplicación con navegación persistente. El enlace de salto y `#main-content` se conservan. |
| «Mi espacio» mezcla en una pantalla: perfil, «Cambios en marcha», enlaces «Asociar álbum · Ir al catálogo», buscador, ordenación, 4 filtros con contador y, **en cada álbum, cuatro cifras** (los tengo, me faltan, repetidos, conseguidos) más estado, porcentaje y barra. | Es justo el panel de estadísticas que no queremos. La tarjeta se reduce a portada, título y progreso; las cifras detalladas pasan a la pantalla del álbum. Buscador, orden y filtros solo aparecen cuando hay muchos álbumes (§10). |
| Modelo de demostración: `DemoAlbum { id, title, category, kind }`. No hay URL de portada ni fecha de actividad. Categorías: Deportes, Dibujos, Series, Películas, Otras. Tipos: Cromos, Pegatinas, Cartas. El progreso (`owned`, `total`, `percent`) se calcula en el cliente. | Las tarjetas pueden mostrar categoría · tipo y progreso hoy. Portada real y orden por «última actividad» necesitan datos nuevos (§14, dependencias). |
| Portada actual (`DemoCoverComponent`): degradado y una inicial, en proporción 3:4, con cuatro paletas (azul, verde, naranja, morado). | Se conserva la proporción 3:4. Se descarta el arcoíris: verde y naranja tendrán significado fijo en el sistema (completo y «Cambiado»). |
| No hay recursos gráficos: `angular.json` tiene `"assets": []`, no hay fuente web ni iconos. La app antigua usaba Lucide por CDN. | Se define un conjunto mínimo propio: fuente alojada en el proyecto, iconos SVG en línea e ilustración vacía hecha a medida. Sin servicios ni costes. |
| Estilos: `system-ui`, texto `#202124`, estilos dentro de cada componente, sin variables globales. `main` limitado a 72 rem. | No hay convención que respetar. Se propone un sistema de *design tokens* (variables CSS en `styles.css`) que usarán todos los componentes. |
| Arquitectura: Angular con componentes *standalone*, selectores `app-…`, señales, rutas con *shells*. | Los componentes de §6 siguen esa convención (`app-album-card`, `app-cover`, etc.). |
| `docs/definicion-producto/04-flujos-y-sistema-ux-ui.md` fija WCAG 2.2 AA como objetivo, 44 × 44 px táctiles, estados de carga/vacío/error, y una navegación móvil de **tres** destinos (Colecciones, Catálogo, Cuenta). | Este diseño lo respeta y lo amplía a **cuatro** destinos (se añade Favoritos). Ese documento deberá actualizarse al aprobarse. |

---

## 2. Propuesta visual y justificación

### 2.1 Principios

1. **La portada es la interfaz.** Un coleccionista reconoce su álbum por la imagen, no por el nombre. La portada ocupa casi todo el ancho de la tarjeta; el texto es el mínimo para confirmar «es este».
2. **Un solo color de acción.** El azul de marca es el color de la acción principal (una por pantalla), de los enlaces y de lo activo. El naranja no es un color de acción: significa «Cambiado» en los cromos. Si todo es destacado, nada lo es.
3. **Estados con forma y texto, no solo color.** «Completo» lleva texto y marca ✓; «Sin empezar» lleva texto; el elemento activo de la navegación lleva píldora y peso de letra.
4. **Pocos bordes, pocas cajas.** La separación se consigue con espacio y una sombra suave, no con marcos. Las tarjetas no tienen borde; la portada sí lleva un filete interior casi invisible para que una portada blanca no se pierda sobre fondo claro.
5. **Mismo sistema en móvil y escritorio.** Cambian la distribución y la navegación; no cambian colores, tipografía, radios ni componentes.

### 2.2 Color

| Decisión | Justificación |
|---|---|
| **Azul `#1D4FD7`** (marca, **acción principal**, enlaces, activo, barras) | Azul saturado, de aspecto fiable y «de producto». Contraste con blanco **6,7 : 1** (AA para texto normal), así que el botón principal lleva texto blanco y el mismo azul sirve para texto, enlaces y barras. Un azul más claro (p. ej. `#3B82F6`, ~3,7 : 1) obligaría a usar otro tono para el texto. |
| **Naranja `#FF7A1A` / `#EA580C`** (solo estado «Cambiado» de los cromos) | Aprobado (alternativa de §14, decisión 9): el naranja deja de ser el color de la acción principal y conserva el significado que ya tenía en los cromos. Con texto blanco no alcanza contraste (2,6 : 1 con `#FF7A1A`); si lleva texto, ese texto es azul marino `#0B1F4D` (6,1 : 1). |
| **Fondo `#F5F7FB`** y superficies `#FFFFFF` | Un gris azulado muy claro separa las tarjetas del fondo sin necesidad de bordes y entona con el azul. |
| **Verde `#17744A`** (completo) | Único uso: «Completo». Contraste 5,8 : 1 con blanco. |
| **Sin arcoíris en portadas** | Las portadas reales aportarán el color; el marcador de posición es tonal (azul claro), no un degradado aleatorio. |

### 2.3 Tipografía

**Poppins** para títulos y **Inter** para la interfaz y las cifras (pila del sistema como respaldo), con `font-variant-numeric: tabular-nums`. Decisión final: reparto de §14, decisión 3.

- **A favor:** geométrica, redondeada y muy legible en tamaños grandes; da el carácter «limpio y cercano» pedido; cubre el español (á é í ó ú ñ ü ¿ ¡) con sus subconjuntos Latin y Latin Extended; licencia SIL OFL, sin coste.
- **En contra:** es ancha (menos caracteres por línea que Inter o la fuente del sistema) y sus cifras no son tabulares. Consecuencia en este diseño: los títulos de tarjeta admiten 2 líneas y las cifras de progreso no se alinean en columna, así que se muestran siempre dentro de una frase («75 de 120»).
- **Alternativa razonada:** *Inter* (más compacta, cifras tabulares) si en pantallas densas (listas de cromos) Poppins resultara incómoda. Se decide en la pantalla de Colección, no aquí.
- **Carga:** objetivo, archivos WOFF2 alojados en el propio proyecto (subconjuntos latin y latin-ext, `font-display: swap`). No se usa el CDN de Google: evita enviar la IP del visitante a un tercero y un punto de fallo externo. **Estado actual:** los WOFF2 aún no están en el repositorio; `angular.json` publica `src/assets` (con `src/assets/fonts` preparado) y las pilas `--kr-font-display` y `--kr-font-ui` caen a la fuente del sistema sin bloquear la compilación. Al añadir los archivos solo hay que declarar sus `@font-face` en `styles.css`.

### 2.4 Proporción única 3:4

Portadas y cromos usan **3:4 vertical** en todo Kromly. Es la proporción que ya usa la portada actual, se parece a un álbum real y a un cromo real, y evita que Colección y Álbum físico tengan que inventar una segunda proporción. Nunca cuadrado, nunca horizontal.

### 2.5 Qué se quita respecto a «Mi espacio» actual

| Se quita de la tarjeta | Dónde vive ahora |
|---|---|
| Cuatro cifras (los tengo / me faltan / repetidos / conseguidos) | Cabecera de la pantalla de Colección del álbum |
| Porcentaje y etiqueta de estado («En progreso») | La barra lo comunica; «Completo» y «Sin empezar» son los únicos textos de estado |
| Perfil y «Cambios en marcha» | Destino «Mi espacio» |
| Ordenación y 4 filtros siempre visibles | Solo con 8 o más álbumes |
| Estrella de favorito | Destino «Favoritos» y pantalla del álbum |

---

## 3. Navegación

### 3.1 Destinos

| Orden | Etiqueta en navegación | Título de la pantalla | Icono (estilo línea, 24 px) | Contenido |
|---|---|---|---|---|
| 1 | **Colecciones** | Mis colecciones | libro/biblioteca | Álbumes asociados (esta pantalla) |
| 2 | **Catálogo** | Catálogo | brújula o rejilla | Todos los álbumes; desde aquí se asocian |
| 3 | **Favoritos** | Favoritos | estrella | Álbumes marcados como favoritos (hoy `DemoFavoritesStore`) |
| 4 | **Mi espacio** | Mi espacio | persona en círculo | Perfil, ajustes y «Cambios en marcha» |

La etiqueta de navegación es **«Colecciones»** (no «Mis colecciones»): con Poppins a 12 px, «Mis colecciones» mide unos 100 px (estimado) y en un móvil de 360 px cada destino dispone de 90 px. El título de la pantalla sí es «Mis colecciones». Medición real pendiente al montar la fuente.

Rutas aprobadas: `/colecciones` (entrada principal), `/catalogo`, `/favoritos`, `/mi-espacio` y `/mi-espacio/perfil`. Las rutas de álbum (`/albums/:albumId/collection`, `matches`, `missing`) se mantienen. Redirecciones: `/` → `/colecciones`, `/private` → `/mi-espacio`, `/private/profile` → `/mi-espacio/perfil`.

### 3.2 Presentación por tamaño

| Tamaño | Navegación | Medidas |
|---|---|---|
| Menos de 768 px | **Barra inferior fija** | Alto 64 px + `env(safe-area-inset-bottom)`. 4 destinos de igual ancho. Icono 24 px sobre etiqueta de 12 px. Fondo blanco, filete superior `#E3E8F2` y sombra hacia arriba. |
| 768 – 1199 px | **Carril lateral** | Ancho 96 px, fijo a la izquierda, alto completo. Marca arriba (monograma «K»), destinos en vertical: icono sobre etiqueta, 72 px de alto por destino. |
| 1200 px o más | **Menú lateral** | Ancho 256 px. Marca con nombre arriba; destinos en fila (icono + etiqueta completa), 48 px de alto, radio 12. |

Siempre: sin barra de navegación horizontal arriba. La cabecera de la pantalla (título y acción) va dentro del contenido.

### 3.3 Estados y comportamiento

- **Activo:** píldora azul clara `#E7EEFD` de 56 × 32 px detrás del icono (en barra inferior y carril) o fila completa con ese fondo (menú lateral); icono y etiqueta en azul `#1740B8` (7,3 : 1 sobre la píldora); etiqueta en peso 600. Se comunica con forma y peso, no solo con color. `aria-current="page"`.
- **Inactivo:** icono y etiqueta en `#51607D` (6,3 : 1).
- **Foco:** anillo azul de 3 px con separación de 2 px.
- **Sin insignias ni contadores** en la navegación.
- **La barra inferior no se oculta al desplazar.** El contenido lleva relleno inferior de 64 px + área segura + 24 px.
- **Marcado:** un único `<nav aria-label="Principal">` que precede a `<main id="main-content">` en el DOM; el enlace «Saltar al contenido principal» existente sigue funcionando.
- **Móvil horizontal bajo (alto < 480 px):** la barra baja a 56 px y los iconos a 20 px; las etiquetas se mantienen.

---

## 4. Pantalla móvil (320 – 767 px)

### 4.1 Estructura, de arriba abajo

1. **Cabecera de página.** `h1` «Mis colecciones» (22/28, 600) a la izquierda; debajo, «4 álbumes» (13/18, gris). A la derecha, botón azul **«+ Asociar»** (44 px de alto, ancho ≈ 112 px; desde 480 px el texto es «+ Asociar álbum»). El nombre accesible es siempre «Asociar álbum» (contiene el texto visible, WCAG 2.5.3). Por debajo de 360 px el botón pasa a su propia línea, alineado a la derecha.
2. **(Solo con 8 o más álbumes)** campo de búsqueda a todo el ancho y una fila de tres chips «Todos · En curso · Completos» (caben sin desplazamiento horizontal).
3. **Rejilla de tarjetas**, 2 columnas, separación de 16 px, margen lateral de 16 px.
4. **(Solo con 3 álbumes o menos)** una línea al final: «¿Buscas otro álbum? Explora el catálogo».
5. **Barra de navegación inferior.**

### 4.2 Tarjeta en móvil

Portada (136 – 215 px de ancho, 3:4), título (máx. 2 líneas) y progreso («75 de 120» + barra). **No** se muestra el subtítulo categoría · tipo: en 158 px de ancho compite con el título y no ayuda a abrir el álbum.

### 4.3 Wireframe: con álbumes (360 px)

El dibujo no está a escala.

```
┌──────────────────────────────────────────────┐
│  (barra de estado del sistema)               │
│                                              │
│ Mis colecciones       [ + Asociar ]          │
│ 4 álbumes             azul   · 44 px         │
│                                              │
│ ┌───────────────────┐  ┌───────────────────┐ │
│ │                   │  │                   │ │
│ │                   │  │                   │ │
│ │      PORTADA      │  │      PORTADA      │ │
│ │       3 : 4       │  │       3 : 4       │ │
│ │                   │  │                   │ │
│ └───────────────────┘  └───────────────────┘ │
│ Liga 2024-25           Dragones y magia      │
│ 75 de 120              Sin empezar           │
│ █████████████░░░░░░░░  ░░░░░░░░░░░░░░░░░░░░░ │
│                                              │
│ ┌───────────────────┐  ┌───────────────────┐ │
│ │                   │  │                   │ │
│ │                   │  │                   │ │
│ │      PORTADA      │  │      PORTADA      │ │
│ │       3 : 4       │  │       3 : 4       │ │
│ │                   │  │                   │ │
│ └───────────────────┘  └───────────────────┘ │
│ Mundial 2022           Animales del mundo    │
│ 120 de 120 · Completo  18 de 90              │
│ █████████████████████  ████░░░░░░░░░░░░░░░░░ │
│          ⋮  (el contenido se desplaza)       │
├──────────────────────────────────────────────┤
│     [▣]        [◇]        [☆]        [○]     │
│ Colecciones  Catálogo  Favoritos  Mi espacio │
│    ▔▔▔▔▔                                     │
└──────────────────────────────────────────────┘
```

### 4.4 Wireframe: sin álbumes (360 px)

```
┌──────────────────────────────────────────────┐
│  (barra de estado del sistema)               │
│                                              │
│ Mis colecciones                              │
│ Tus álbumes aparecerán aquí                  │
│                                              │
│                                              │
│              ┌──┐ ┌──┐                       │
│            ┌─┤  │ │  ├─┐                     │
│            │ │  │ │  │ │   ilustración       │
│            └─┤  │ │  ├─┘   propia (SVG)      │
│              └──┘ └──┘                       │
│                                              │
│       Aún no tienes colecciones              │
│                                              │
│   Elige un álbum del catálogo y empieza      │
│   a marcar los cromos que ya tienes.         │
│                                              │
│     ┌─────────────────────────────┐          │
│     │    Asociar mi primer álbum  │  azul    │
│     └─────────────────────────────┘          │
│          Explorar el catálogo        enlace  │
│                                              │
├──────────────────────────────────────────────┤
│     [▣]        [◇]        [☆]        [○]     │
│ Colecciones  Catálogo  Favoritos  Mi espacio │
│    ▔▔▔▔▔                                     │
└──────────────────────────────────────────────┘
```

---

## 5. Pantalla de escritorio (768 px en adelante)

### 5.1 Estructura

1. **Navegación lateral** (§3.2) fija a la izquierda.
2. **Área de contenido** a la derecha, fondo `#F5F7FB`, con ancho útil máximo de 1160 px centrado cuando sobra espacio.
3. **Cabecera de página** en una fila: a la izquierda `h1` «Mis colecciones» (28/36, 600) y «5 álbumes»; a la derecha, con 8 o más álbumes, el campo de búsqueda (280 px) y el selector «Ordenar», y siempre el botón azul **«+ Asociar álbum»**.
4. **Chips de estado** («Todos · En curso · Completos») bajo la cabecera, solo con 8 o más álbumes.
5. **Rejilla de tarjetas** de 3, 4 o 5 columnas según el ancho (§11), separación de 24 px.

### 5.2 Tarjeta en escritorio

La misma que en móvil, con el **subtítulo «Deportes · Cromos»** encima del título. Al pasar el puntero: la tarjeta sube 2 px y la sombra se hace algo mayor (160 ms). El conjunto es un solo enlace: un solo punto de tabulación por álbum.

### 5.3 Anatomía de la tarjeta

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│ ┌───────────────────────┐                                                          │
│ │                       │ ◄─ portada · ratio 3:4 · radio 16                        │
│ │        PORTADA        │    sombra suave · borde interior 1 px                    │
│ │                       │    (✓ circular verde arriba-dcha. si está completo)      │
│ └───────────────────────┘                                                          │
│   ▲ 12 px                                                                          │
│ Deportes · Cromos          ◄─ subtítulo (solo ≥ 768): 12/16 · 500 · gris azulado   │
│ Liga Santander 2024-25     ◄─ título: 15/20 · 600 · máx. 2 líneas                  │
│   ▼ 8 px                                                                           │
│ 75 de 120                  ◄─ progreso: 13/18 · 500 (+ «· Completo» en verde)      │
│   ▼ 6 px                                                                           │
│ ██████████████░░░░░░░░░    ◄─ barra: 6 px · radio 3 · azul (verde si completo)     │
└────────────────────────────────────────────────────────────────────────────────────┘
```

### 5.4 Wireframe: tableta vertical (820 px, carril de 96 px, 3 columnas)

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│            │                                                                       │
│    ┌──┐    │ Mis colecciones            [ + Asociar álbum ]                        │
│    │K │    │ 4 álbumes                                                             │
│    └──┘    │                                                                       │
│            │ ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐         │
│   ▣▣▣▣▣    │ │                 │  │                 │  │                 │         │
│Colecciones │ │                 │  │                 │  │                 │         │
│            │ │   PORTADA 3:4   │  │   PORTADA 3:4   │  │   PORTADA 3:4   │         │
│    ◇       │ │                 │  │                 │  │                 │         │
│ Catálogo   │ │                 │  │                 │  │                 │         │
│            │ └─────────────────┘  └─────────────────┘  └─────────────────┘         │
│    ☆       │ Deportes · Cromos    Fantasía · Cartas    Deportes · Cromos           │
│ Favoritos  │ Liga 2024-25         Dragones y magia     Mundial 2022                │
│            │ 75 de 120            Sin empezar          120 de 120 ✓                │
│    ○       │ ████████████░░░░░░░  ░░░░░░░░░░░░░░░░░░░  ███████████████████         │
│Mi espacio  │                                                                       │
│            │       ⋮                                                               │
└────────────────────────────────────────────────────────────────────────────────────┘
```

### 5.5 Wireframe: escritorio con álbumes (1440 px, menú lateral, 5 columnas)

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                          │                                                                                                 │
│  ┌──┐                    │  Mis colecciones                                         [ + Asociar álbum ]                    │
│  │K │ Kromly             │  5 álbumes                                                                                      │
│  └──┘                    │                                                                                                 │
│                          │  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐  │
│ ┌────────────────────┐   │  │               │  │               │  │               │  │               │  │               │  │
│ │ ▣  Mis colecciones │   │  │               │  │               │  │               │  │               │  │               │  │
│ └────────────────────┘   │  │               │  │               │  │               │  │               │  │               │  │
│   ◇  Catálogo            │  │  PORTADA 3:4  │  │  PORTADA 3:4  │  │  PORTADA 3:4  │  │  PORTADA 3:4  │  │  PORTADA 3:4  │  │
│                          │  │               │  │               │  │               │  │               │  │               │  │
│   ☆  Favoritos           │  │               │  │               │  │               │  │               │  │               │  │
│                          │  └───────────────┘  └───────────────┘  └───────────────┘  └───────────────┘  └───────────────┘  │
│   ○  Mi espacio          │  Deportes · Cromos  Fantasía · Cartas  Deportes · Cromos  Fauna · Cromos     Series · Cartas    │
│                          │  Liga 2024-25       Dragones y magia   Mundial 2022       Aves del mundo     Cartas Aventura    │
│                          │  75 de 120          Sin empezar        120 de 120 ✓       18 de 90           40 de 60           │
│                          │  ███████████░░░░░░  ░░░░░░░░░░░░░░░░░  █████████████████  ███░░░░░░░░░░░░░░  ███████████░░░░░░  │
│                          │                                                                                                 │
│                          │  Con 8 o más álbumes aparecen a la derecha del título:                                          │
│                          │  [ Buscar en mis colecciones ]  y la fila  (Todos) (En curso) (Completos)                       │
└────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 5.6 Wireframe: escritorio sin álbumes (1440 px)

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                          │                                                                                                 │
│  ┌──┐                    │  Mis colecciones                                                                                │
│  │K │ Kromly             │  Tus álbumes aparecerán aquí                                                                    │
│  └──┘                    │                                                                                                 │
│                          │                                                                                                 │
│ ┌────────────────────┐   │                                                                                                 │
│ │ ▣  Mis colecciones │   │                          ┌──┐ ┌──┐                                                              │
│ └────────────────────┘   │                        ┌─┤  │ │  ├─┐                                                            │
│   ◇  Catálogo            │                        └─┤  │ │  ├─┘      ilustración propia (SVG)                              │
│                          │                          └──┘ └──┘                                                              │
│   ☆  Favoritos           │                                                                                                 │
│                          │                      Aún no tienes colecciones                                                  │
│   ○  Mi espacio          │        Elige un álbum del catálogo y empieza a marcar los cromos                                │
│                          │                         que ya tienes.                                                          │
│                          │                                                                                                 │
│                          │                    [ Asociar mi primer álbum ]   azul                                           │
│                          │                         Explorar el catálogo                                                    │
│                          │                                                                                                 │
│                          │                                                                                                 │
└────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 6. Componentes visuales y jerarquía

### 6.1 Jerarquía visual de la pantalla

1. **Portadas** (lo más grande y con más color).
2. **Título de la pantalla** (`h1`).
3. **Botón azul «Asociar álbum»** (la acción principal; en relleno sólido destaca sobre las tarjetas).
4. Títulos de tarjeta.
5. Progreso (texto y barra).
6. Navegación (presente pero neutra: blanco y gris azulado, azul solo en lo activo).
7. Subtítulos, recuento, ayudas.

### 6.2 Inventario de componentes

Nombres propuestos para Angular (prefijo `app-`, *standalone*). Ninguno se crea ahora.

| Componente | Responsabilidad | Reutilización en otras pantallas |
|---|---|---|
| `app-shell` | Marco con navegación (barra inferior, carril o menú lateral) y `<main>`. | Todas |
| `app-nav` | Los 4 destinos; cambia de presentación según el ancho. | Todas |
| `app-page-header` | `h1`, recuento y *slot* de acciones. | Catálogo, Favoritos, Colección |
| `app-cover` | Portada 3:4 con imagen, marcador de posición tonal y filete interior. | Catálogo, Favoritos, Colección (cabecera), Álbum físico (tapa) |
| `app-album-card` | Portada + título + (subtítulo) + (progreso). Un único enlace. | Catálogo y Favoritos (con o sin progreso) |
| `app-progress` | Barra de 6 px y texto asociado. `role="progressbar"`. | Colección |
| `app-button` | Variantes: primaria (azul), secundaria (blanca con borde), enlace. Implementado como clases globales `kr-btn`, `kr-btn--primary`, `kr-btn--secondary`, `kr-link`. | Todas |
| `app-chip-group` | Filtros excluyentes con `aria-pressed`. | Catálogo, Colección |
| `app-empty-state` | Ilustración, título, texto y acciones. | Todas |
| `app-skeleton` | Marcador de carga con las medidas reales. | Todas |

### 6.3 `app-album-card`

| Estado | Comportamiento |
|---|---|
| Reposo | Sin borde. Sombra de portada. Título en `#0F1B33`. |
| Hover (puntero) | Sube 2 px, sombra media. Sin cambio de color de texto. |
| Foco de teclado | Anillo de 3 px, separación de 3 px, siguiendo el radio de la portada. |
| Pulsado | Vuelve a 0 px y escala 0,99. |
| Completo | Insignia circular blanca de 28 px con ✓ verde en la esquina superior derecha de la portada; el texto de progreso termina en «· Completo» (verde, 600); barra verde. |
| Sin empezar | Texto «Sin empezar» y barra vacía (sin relleno). |
| Sin portada | Marcador tonal: fondo `#E7EEFD`, título del álbum en Poppins 700, azul marino, centrado, hasta 4 líneas. |
| Portada con error | Igual que «Sin portada». |
| Cargando | `app-skeleton`: mismo tamaño que la tarjeta real. |

Nombre accesible del enlace: «Liga 2024-25, 75 de 120 cromos». El título visible se recorta a 2 líneas; el nombre completo va en el nombre accesible.

### 6.4 Botones

| Variante | Medidas y colores |
|---|---|
| **Primaria (azul)** | Alto 44 px, radio 12, padding horizontal 16, fondo `#1D4FD7`, texto blanco 15/20 · 600 (6,7 : 1). Hover `#1740B8`. Una por pantalla. |
| **Secundaria** | Alto 44 px, radio 12, fondo blanco, borde 1 px `#7C8AA6` (3,5 : 1), texto `#1740B8`. |
| **Enlace** | Texto `#1D4FD7` 15/20 · 500, subrayado al pasar el puntero y con foco. Área táctil 44 px de alto. |

### 6.5 Campo de búsqueda y ordenación (solo con 8 o más álbumes)

Alto 44 px, radio 12, borde 1 px `#7C8AA6`, icono de lupa a la izquierda, botón «Borrar búsqueda» a la derecha cuando hay texto. Etiqueta visible oculta pero presente para lectores de pantalla: «Buscar en mis colecciones». La búsqueda ignora mayúsculas y acentos. Orden: «A – Z» (por defecto), «Más completos», «Menos completos»; «Recientes» cuando exista el dato.

---

## 7. Paleta

### 7.1 Colores

| Token | HEX | Uso |
|---|---|---|
| `--kr-blue-900` | `#0B1F4D` | Texto sobre naranja; marca; título del marcador de portada |
| `--kr-blue-700` | `#1740B8` | Hover del botón principal; texto activo; texto de botón secundario |
| `--kr-blue-600` | `#1D4FD7` | **Azul de marca y de acción principal**: botón primario, enlaces, barras, foco, iconos activos |
| `--kr-blue-100` | `#E7EEFD` | Píldora activa, marcador de portada |
| `--kr-orange-500` | `#FF7A1A` | Estado «Cambiado» de los cromos (relleno e insignia) |
| `--kr-orange-600` | `#EA580C` | Estado «Cambiado»: borde y variante más intensa |
| `--kr-ink` | `#0F1B33` | Texto principal |
| `--kr-muted` | `#51607D` | Texto secundario e iconos inactivos |
| `--kr-line` | `#E3E8F2` | Filetes y separadores |
| `--kr-line-strong` | `#7C8AA6` | Borde de campos y botón secundario |
| `--kr-track` | `#E1E7F2` | Pista de la barra de progreso |
| `--kr-bg` | `#F5F7FB` | Fondo de página |
| `--kr-surface` | `#FFFFFF` | Tarjetas, navegación, campos |
| `--kr-green-700` | `#17744A` | «Completo» (texto, barra, ✓) |
| `--kr-green-100` | `#E3F4EA` | Fondo de insignias de éxito |
| `--kr-red-700` | `#C02626` | Errores |

### 7.2 Contrastes calculados (fórmula WCAG 2.x)

| Combinación | Ratio | Mínimo | Resultado |
|---|---|---|---|
| Texto `#0F1B33` sobre blanco | 17,1 | 4,5 | Cumple |
| Texto `#0F1B33` sobre fondo `#F5F7FB` | 16,0 | 4,5 | Cumple |
| Gris `#51607D` sobre blanco | 6,3 | 4,5 | Cumple |
| Gris `#51607D` sobre fondo `#F5F7FB` | 5,9 | 4,5 | Cumple |
| Blanco sobre azul `#1D4FD7` | 6,7 | 4,5 | Cumple |
| Azul `#1D4FD7` sobre blanco (enlace) | 6,7 | 4,5 | Cumple |
| Azul `#1740B8` sobre `#E7EEFD` (activo) | 7,3 | 4,5 | Cumple |
| Marino `#0B1F4D` sobre naranja `#FF7A1A` (texto de «Cambiado») | 6,1 | 4,5 | Cumple |
| Marino `#0B1F4D` sobre naranja `#F26A07` (variante intermedia) | 5,2 | 4,5 | Cumple |
| **Blanco sobre naranja `#FF7A1A`** | **2,6** | 4,5 | **No usar** |
| Verde `#17744A` sobre blanco | 5,8 | 4,5 | Cumple |
| Verde `#17744A` sobre `#E3F4EA` | 5,1 | 4,5 | Cumple |
| Rojo `#C02626` sobre blanco | 5,9 | 4,5 | Cumple |
| Borde `#7C8AA6` sobre blanco (componentes UI) | 3,5 | 3 | Cumple |
| Barra azul sobre pista `#E1E7F2` (gráfico) | 5,4 | 3 | Cumple |
| Barra verde sobre pista (gráfico) | 4,7 | 3 | Cumple |
| Anillo de foco azul sobre fondo | 6,2 | 3 | Cumple |

Calculado con la fórmula de luminancia relativa de WCAG 2.x. Es una comprobación de diseño, no una declaración de conformidad: la evaluación con la interfaz real sigue pendiente (como indica `04-flujos-y-sistema-ux-ui.md`).

### 7.3 Reglas de uso

- **Naranja:** solo el estado «Cambiado» de los cromos. Nunca en botones, enlaces ni decoración.
- **Verde:** solo «completo» y confirmaciones.
- **Rojo:** solo errores.
- **Azul:** marca, acción principal (botón primario), enlaces y elemento activo.
- **Modo oscuro:** fuera de esta propuesta (§14, decisión 11). Los tokens están nombrados por función para poder añadirlo después.

---

## 8. Tipografía y escalas

Familia: Poppins. Tamaños en `rem` sobre base 16 px: **el usuario puede agrandar el texto** y el diseño debe resistirlo (§11.4).

| Estilo | Móvil | Escritorio | Peso | Uso |
|---|---|---|---|---|
| `h1` de página | 22/28 (1,375 rem) | 28/36 (1,75 rem) | 600 | «Mis colecciones» |
| Título de estado vacío | 20/28 | 22/30 | 600 | «Aún no tienes colecciones» |
| Título de tarjeta | 15/20 | 15/20 | 600 | Nombre del álbum |
| Cuerpo | 15/22 | 15/22 | 400 | Textos de ayuda, estado vacío |
| Botón y enlace | 15/20 | 15/20 | 600 / 500 | Acciones |
| Progreso | 13/18 | 13/18 | 500 | «75 de 120» |
| Subtítulo | 12/16 | 12/16 | 500 | «Deportes · Cromos» |
| Etiqueta de navegación | 12/16 | 14/20 (menú lateral) | 500 (activo 600) | Destinos |
| Marca / marcador de portada | 17/24 | 17/24 | 700 | Solo logo y portada sin imagen |

- Espaciado entre letras: −0,01 em en `h1`; 0 en el resto.
- Mínimo absoluto: 12 px (solo subtítulo y etiqueta de navegación). Nada por debajo.
- Números con `Intl.NumberFormat('es')`; el texto de progreso siempre es una frase («75 de 120»), nunca una cifra suelta.
- Longitud máxima de línea en textos de ayuda: 36 – 60 caracteres.

---

## 9. Espaciados, tamaños y proporciones

### 9.1 Escala de espacio (base 4 px)

`--kr-space-1` 4 · `-2` 8 · `-3` 12 · `-4` 16 · `-5` 20 · `-6` 24 · `-8` 32 · `-10` 40 · `-12` 48 · `-16` 64

### 9.2 Radios y sombras

| Token | Valor | Uso |
|---|---|---|
| `--kr-radius-sm` | 8 px | Chips pequeños, insignias |
| `--kr-radius-md` | 12 px | Botones, campos, filas del menú lateral |
| `--kr-radius-lg` | 16 px | Portadas y tarjetas |
| `--kr-radius-xl` | 24 px | Hojas y paneles (pantallas futuras) |
| `--kr-radius-full` | 999 px | Píldora activa, chips |
| `--kr-shadow-cover` | `0 8px 20px -6px rgba(15,27,51,.25)` | Portadas |
| `--kr-shadow-hover` | `0 12px 24px -8px rgba(15,27,51,.32)` | Hover de tarjeta |
| `--kr-shadow-nav` | `0 -2px 12px rgba(15,27,51,.08)` | Barra inferior |

### 9.3 Medidas fijas

| Elemento | Medida |
|---|---|
| Objetivo táctil mínimo | 44 × 44 px (botones, chips, campos, destinos de navegación) |
| Icono de navegación | 24 px (20 px en móvil horizontal bajo) |
| Barra inferior | 64 px + área segura |
| Carril lateral | 96 px |
| Menú lateral | 256 px |
| Píldora activa | 56 × 32 px |
| Barra de progreso | 6 px de alto, radio 3 |
| Insignia «completo» | 28 px, a 8 px de los bordes de la portada |
| Ancho útil máximo del contenido | 1160 px (más margen) |
| Proporción de portada y cromo | **3 : 4**, `aspect-ratio: 3 / 4` |

### 9.4 Distancias dentro de la tarjeta

Portada → subtítulo 12 px · subtítulo → título 2 px · título → progreso 8 px · texto de progreso → barra 6 px. Entre tarjetas, vertical: 24 px (móvil) / 32 px (escritorio).

### 9.5 Márgenes de página y separación de rejilla

| Tramo | Margen lateral | Separación horizontal |
|---|---|---|
| < 480 px | 16 px | 16 px |
| 480 – 767 px | 20 px | 16 px |
| 768 – 1199 px | 32 px | 24 px |
| ≥ 1200 px | 40 px | 24 px |

---

## 10. Estados de la pantalla

### 10.1 Con álbumes

Es la pantalla descrita en §4 y §5. Casos:

| Nº de álbumes | Comportamiento |
|---|---|
| 1 – 3 | Rejilla normal, sin búsqueda ni filtros. Al final: «¿Buscas otro álbum? Explora el catálogo». |
| 4 – 7 | Rejilla normal, sin búsqueda ni filtros. |
| 8 o más | Aparecen búsqueda, ordenación y chips de estado. El recuento pasa a «Mostrando 5 de 12 álbumes» (`role="status"`, `aria-live="polite"`). |

Orden por defecto: **A – Z**, sin distinguir acentos. «Recientes» (último álbum en el que se ha marcado algo) queda pendiente de que exista una fecha de actividad por álbum; hasta entonces las opciones son «A – Z», «Más completos» y «Menos completos». Los chips «En curso» incluyen solo álbumes empezados y sin completar; «Sin empezar» se ve con «Todos».

### 10.2 Vacío (sin álbumes asociados)

- Ilustración propia en SVG (≈ 160 × 120 px): tres cromos verticales 3:4 en abanico, azul claro y blanco con borde azul, uno con una estrella; sin naranja. Decorativa (`aria-hidden`).
- Título «Aún no tienes colecciones».
- Texto «Elige un álbum del catálogo y empieza a marcar los cromos que ya tienes.»
- Botón azul «Asociar mi primer álbum» (lleva al catálogo).
- Enlace «Explorar el catálogo» (consulta sin asociar).
- La navegación sigue visible; no hay cabecera de acciones duplicada (el botón de cabecera se oculta en este estado).

### 10.3 Cargando

6 `app-skeleton` con las medidas exactas de una tarjeta (portada gris `#E7ECF5` 3:4, dos barras de texto, barra de progreso). Brillo lento (1,4 s) y estático con `prefers-reduced-motion`. El encabezado y la navegación ya están visibles. Un `role="status"` oculto anuncia «Cargando tus colecciones».

### 10.4 Error de carga

Panel blanco con icono de aviso y texto «No hemos podido cargar tus colecciones.» + botón secundario «Reintentar». `role="alert"`. **Nunca** se sustituye por el estado vacío.

### 10.5 Sin resultados (búsqueda o filtro)

«Ningún álbum coincide con «dragón».» + enlace «Quitar búsqueda». Si es por el chip: «No tienes álbumes completos todavía.» + enlace «Ver todos».

---

## 11. Comportamiento responsive

### 11.1 Tramos

| Tramo | Ancho | Navegación | Columnas | Ancho de portada (aprox.) | Margen / separación |
|---|---|---|---|---|---|
| XS | 320 – 479 | Barra inferior | 2 | 136 – 215 px | 16 / 16 |
| S | 480 – 767 | Barra inferior | 3 | 136 – 231 px | 20 / 16 |
| M | 768 – 899 | Carril 96 px | 3 | 187 – 230 px | 32 / 24 |
| M+ | 900 – 1199 | Carril 96 px | 4 | 167 – 242 px | 32 / 24 |
| L | 1200 – 1359 | Menú lateral 256 px | 4 | 198 – 238 px | 40 / 24 |
| XL | ≥ 1360 | Menú lateral 256 px | 5 | 186 – 213 px (tope por ancho útil de 1160 px) | 40 / 24 |

Las anchuras de portada resultan de (ancho disponible − márgenes − separaciones) / columnas. Nunca hay 6 columnas: por encima de 1160 px de ancho útil, el contenido se centra.

### 11.2 Qué cambia en cada paso

| Elemento | XS / S | M – XL |
|---|---|---|
| Navegación | Barra inferior | Carril / menú lateral |
| Botón principal | «+ Asociar» (< 480) o «+ Asociar álbum» | «+ Asociar álbum» |
| Cabecera | Título y botón en una fila; recuento debajo | Título y recuento a la izquierda; búsqueda y botón a la derecha |
| Subtítulo de tarjeta | Oculto | Visible |
| Búsqueda y chips (≥ 8 álbumes) | En líneas propias a todo el ancho | En la cabecera y bajo ella |
| Hover | No aplica | Elevación de 2 px |

### 11.3 Tabletas y anchos intermedios

- **Tableta vertical (768 – 899):** carril de 96 px y 3 columnas. Ya hay sitio para etiquetas completas en el botón principal, y el subtítulo aparece.
- **Tableta horizontal (900 – 1199):** carril y 4 columnas. No se pasa al menú lateral hasta 1200 px porque los 256 px de menú restarían una columna entera de portadas.
- **Móvil en horizontal (por ejemplo 844 × 390):** ancho ≥ 768 → carril. Cabe: marca + 4 destinos de 72 px = 352 px < 390 px. Si el alto es inferior a 360 px, el carril se desplaza.
- **Ventana de escritorio estrechada:** se comporta como la tableta; no existe un tramo «roto» entre 768 y 1200.

### 11.4 Texto ampliado y zoom

- Las medidas de texto, botones y navegación están en `rem`: crecen con la preferencia del usuario.
- La rejilla se define con un mínimo por tarjeta de 8,5 rem: con texto muy ampliado el número de columnas baja solo (p. ej. de 2 a 1 en un móvil estrecho) en lugar de comprimir las portadas. Indicación de implementación: `grid-template-columns: repeat(auto-fill, minmax(max(8.5rem, calc((100% - (N - 1) * gap) / N)), 1fr))`, con N = columnas del tramo.
- Con 200 % de ampliación del texto, el título de la tarjeta sigue en 2 líneas y, si se recorta, el nombre completo está en el nombre accesible. No hay desplazamiento horizontal de página.
- `prefers-reduced-motion`: sin elevación en hover ni brillo en el marcador de carga.

### 11.5 Imágenes

Portadas con `aspect-ratio: 3 / 4` reservado desde el principio (sin saltos al cargar). Se sirven en dos anchuras (≈ 360 y 720 px, `srcset`) y formato moderno (WebP). Las dos primeras tarjetas cargan de inmediato; el resto, en diferido.

---

## 12. Textos de interfaz (español)

| Elemento | Texto |
|---|---|
| Título de pantalla | Mis colecciones |
| Recuento | 1 álbum · 4 álbumes |
| Recuento filtrado | Mostrando 5 de 12 álbumes |
| Botón principal (móvil estrecho / resto) | + Asociar / + Asociar álbum |
| Nombre accesible del botón | Asociar álbum |
| Navegación | Colecciones · Catálogo · Favoritos · Mi espacio |
| Nombre accesible de la navegación | Principal |
| Subtítulo de tarjeta | Deportes · Cromos |
| Progreso | 75 de 120 · 120 de 120 · Completo · Sin empezar |
| Nombre accesible de la tarjeta | Liga 2024-25, 75 de 120 cromos |
| Nombre accesible de la barra | Progreso de Liga 2024-25: 75 de 120 cromos |
| Pista al final con pocos álbumes | ¿Buscas otro álbum? Explora el catálogo |
| Campo de búsqueda (etiqueta / marcador) | Buscar en mis colecciones |
| Borrar búsqueda | Borrar búsqueda |
| Ordenación | Ordenar: A – Z · Más completos · Menos completos (Recientes cuando haya datos) |
| Chips | Todos · En curso · Completos |
| Vacío: título | Aún no tienes colecciones |
| Vacío: texto | Elige un álbum del catálogo y empieza a marcar los cromos que ya tienes. |
| Vacío: acción principal | Asociar mi primer álbum |
| Vacío: acción secundaria | Explorar el catálogo |
| Cargando (solo lector de pantalla) | Cargando tus colecciones |
| Error | No hemos podido cargar tus colecciones. |
| Reintentar | Reintentar |
| Sin resultados (búsqueda) | Ningún álbum coincide con «dragón». |
| Sin resultados (chip «Completos») | Todavía no has completado ningún álbum. |
| Quitar filtros | Quitar búsqueda · Ver todos |

Tono: tuteo, frases cortas, sin exclamaciones ni jerga.

---

## 13. Decisiones que deben mantenerse en las siguientes pantallas

1. **Proporción 3:4** en portadas y cromos; nunca cuadrados ni horizontales. Un cromo sin foto muestra su número o texto sobre el mismo rectángulo 3:4.
2. **Tokens de §7 – §9.** No se introducen colores, radios ni sombras fuera de la lista.
3. **Naranja solo para «Cambiado».** La acción principal es azul. El estado «Cambiado» de los cromos mantiene su naranja (`--obtained: #e65100` hoy) y no hay que cambiarlo en la pantalla de Colección.
4. **Navegación:** los mismos 4 destinos, orden e iconos en las tres presentaciones; sin barra horizontal superior.
5. **Cabecera de página:** `h1` + recuento a la izquierda, acciones a la derecha (escritorio) o junto al título (móvil). La acción principal es siempre el único botón azul relleno.
6. **`app-album-card` es la tarjeta de álbum de Mis colecciones, Favoritos y Catálogo.** En Catálogo se añade «✓ Asociado» como etiqueta de texto; no se cambia el diseño.
7. **Álbum asociado y no asociado: misma presentación y contenido.** El modo no asociado es de solo consulta: sin franjas, botones ni controles personales sobre los cromos; solo foto o, si no hay, número o texto. Lo único que cambia es el botón «Asociar álbum» de la cabecera.
8. **Álbum físico:** conserva el aspecto de un álbum real dentro de la hoja (papel claro, lomo, folio). El resto de la pantalla usa este sistema; el papel crema es una excepción local de esa hoja.
9. **Estados de cromo (Colección):** la paleta de estado (me falta / lo tengo / cambiado) se definirá en esa pantalla; «Cambiado» usa el naranja de §7 y ningún estado se comunica solo con color.
10. **Foco y teclado:** anillo azul de 3 px, 44 px de objetivo táctil, `aria-pressed` en filtros, `aria-current` en navegación. Se conserva la restauración del foco al actualizar un cromo.
11. **Estados de interfaz:** carga con *skeleton* de medidas reales, error con «Reintentar», y vacío distinto del error (`04-flujos-y-sistema-ux-ui.md`).
12. **Iconos:** estilo línea, trazo 1,75 px, 24 px, SVG en línea. Si se toman de Lucide (licencia ISC) se copian los SVG necesarios, sin instalar el paquete.
13. **Marcador de portada tonal** (nada de degradados de colores aleatorios).

---

## 14. Decisiones (resueltas el 2026-12-13)

| Nº | Decisión | Resolución |
|---|---|---|
| 1 | Nombre del producto | **Kromly** como nombre visible (interfaz e `index.html`). Los nombres técnicos internos se mantienen como `cromify`. |
| 2 | Azul y naranja | Azul `#1D4FD7` como color de acción principal con texto blanco. El naranja (`#EA580C` / `#FF7A1A`) queda reservado al estado «Cambiado». |
| 3 | Tipografía | Poppins para títulos e Inter (o fuente del sistema) con cifras tabulares para la interfaz. Sin WOFF2 locales todavía; `angular.json` preparado para `src/assets`. |
| 4 | Proporción única 3:4 | Aprobada. |
| 5 | Navegación de 4 destinos, etiqueta «Colecciones», carril de 96 px | Aprobada. `04-flujos-y-sistema-ux-ui.md` (3 destinos) queda por actualizar. |
| 6 | Móvil en 2 columnas | Aprobada. |
| 7 | Tarjeta mínima | Aprobada: sin cifras desglosadas, favorito ni menú de acciones. |
| 8 | Búsqueda, orden y filtros con 8 o más álbumes | Aprobada. |
| 9 | Naranja reservado | Aprobada la alternativa: el naranja se reserva a «Cambiado» y la acción principal es azul. |
| 10 | Marca provisional | Monograma «K» azul y rótulo «Kromly» en Poppins 700. Provisional. |
| 11 | Modo oscuro | Fuera de esta fase. |
| 12 | Marcador de portada tonal | Aprobado: fondo `#E7EEFD` cuando no hay `coverUrl`. |
| 13 | Rutas | `/colecciones`, `/catalogo`, `/favoritos`, `/mi-espacio`; redirecciones desde `/` y `/private`. |
| 14 | Visitante sin sesión | Pendiente; se diseñará aparte (acceso/registro). |

### Dependencias técnicas para implementar (no son decisiones de diseño)

| Necesidad | Estado actual |
|---|---|
| URL de portada por álbum (`coverUrl`) y su subida en administración (UX-08) | No existe en `DemoAlbum`. Almacenamiento previsto en Supabase (sin servicio nuevo). |
| Fecha de última actividad por álbum, para el orden «Recientes» | No existe. Hasta entonces, orden alfabético. |
| Progreso por álbum (`owned`, `total`) | Ya se calcula en el cliente en `MySpaceComponent`. |
| Archivos de Poppins (WOFF2) | Hay que descargarlos y añadirlos a `assets` (hoy vacío). |
| Iconos SVG | Hay que dibujarlos o copiarlos. |
| Variables CSS globales | Hay que crearlas en `styles.css`. |

**Coste:** ninguno. Fuente con licencia SIL OFL, iconos propios o ISC, ilustración propia, portadas en el almacenamiento ya previsto.

---

## 15. Fuera de alcance

- Pantallas de Catálogo, Colección de un álbum y Álbum físico (solo se fijan las reglas de §13).
- «Mi espacio» (perfil, cambios en marcha) y «Favoritos» más allá de su lugar en la navegación.
- Acceso, registro y vista de visitante.
- Administración del catálogo.
- Modo oscuro, internacionalización distinta del español, animaciones de transición entre pantallas.
- Cualquier cambio en componentes, lógica, almacenes, modelos o rutas existentes.

---

## 16. Implementación de la Fase 1

Implementado en `frontend/src`:

| Pieza | Ubicación |
|---|---|
| Tokens, tipografía, botones y cabecera de página | `styles.css` |
| `app-shell`, `app-nav` | `app/core/shells/` (sustituyen a los *shells* público y privado) |
| `app-cover`, `app-progress`, `app-album-card`, `app-empty-state`, `app-skeleton` | `app/shared/ui/` |
| «Mis colecciones» (`/colecciones`) | `app/features/collections/` |
| «Favoritos» (`/favoritos`), con el almacén `DemoFavoritesStore` | `app/features/favorites/` |
| «Mi espacio» (`/mi-espacio`): solo perfil y cambios en marcha | `app/features/my-space/` |

Notas:

- Los estados de carga y error de «Mis colecciones» están construidos, pero los datos de demostración son síncronos. Para revisarlos se usa `?estado=cargando` y `?estado=error`.
- «Recientes» como orden no existe todavía (§10.1).
- Los títulos de página de las pantallas existentes pasan de `h2` a `h1`, porque el marco nuevo no incluye el `h1` provisional de los *shells* anteriores.
- Las pantallas de Catálogo, Colección, Coincidencias y Faltantes conservan su diseño actual; solo se ajustan sus enlaces de retorno a `/catalogo`.
