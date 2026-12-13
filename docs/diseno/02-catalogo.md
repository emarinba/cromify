# Kromly · Diseño de «Catálogo»

| | |
|---|---|
| **Estado** | Implementado (`/catalogo`, `demo-catalog.component.ts`). Hereda tokens y componentes de [01-mis-colecciones.md](01-mis-colecciones.md). |
| **Fecha** | 2026-12-13 |

## 1. Decisiones

1. **Misma tarjeta que «Mis colecciones»** (`app-album-card`): portada 3:4 (imagen o marcador tonal `#E7EEFD`), subtítulo `Categoría · Tipo`, título a 2 líneas y total de cromos («120 cromos»). Sin barra de progreso ni botones.
2. **Asociado y no asociado se ven igual.** Solo cambia una insignia `✓ En mi colección` en la esquina superior derecha de la portada (`associated`).
3. **Toda la tarjeta es un enlace** a `/albums/:albumId/collection`. Si el álbum no está asociado, allí se ve en modo consulta y se asocia desde su cabecera. El catálogo no ofrece «Asociar».
4. **Rejilla:** 2 columnas (< 480 px), 3 (480–899), 4 (900–1359), 5 (≥ 1360), con el ancho útil de 1160 px del marco.
5. **Filtros dinámicos.** Las opciones de Categoría (`Todas` + únicas) y Tipo (`Todos` + únicos) se calculan desde los álbumes presentes; las listas de `demo-albums.ts` solo aportan las etiquetas. Un filtro con una única opción no se muestra. Búsqueda por título sin distinguir mayúsculas ni acentos, con botón «Borrar búsqueda».
6. **Móvil (< 768 px):** `h1` y recuento, buscador a todo el ancho, selector de Tipo y fila de chips de Categoría con desplazamiento horizontal (`aria-pressed`). **Escritorio (≥ 768 px):** `h1` y recuento a la izquierda, buscador (280 px) y selector de Tipo a la derecha, chips debajo.
7. **Recuento** `role="status"`: «3 álbumes» o «Mostrando 1 de 3 álbumes».
8. **Se retira** lo que no pertenece a esta pantalla: filtro «Coincidencias», favoritos, descripción, etiquetas y acciones por tarjeta.

## 2. Estados

| Estado | Comportamiento |
|---|---|
| Cargando | `app-skeleton` con las medidas de la tarjeta y aviso para lector de pantalla. Revisable con `?estado=cargando`. |
| Sin resultados | «Ningún álbum coincide con «…».» y el enlace «Limpiar filtros» (borra búsqueda, categoría y tipo). |
| Catálogo vacío | `app-empty-state`: «Aún no hay álbumes en el catálogo». |

## 3. Componentes

`app-album-card` gana tres entradas opcionales: `associated`, `detail` y `alwaysCaption` (subtítulo visible también en móvil). «Mis colecciones» no cambia.
