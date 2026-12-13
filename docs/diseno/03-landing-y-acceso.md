# Kromly · Landing y acceso

| | |
|---|---|
| **Estado** | Implementado con sesión simulada en `localStorage`. Pendiente de conectar con Supabase Auth. |
| **Fecha** | 2026-12-13 |
| **Rutas** | `/` (landing), `/entrar` (`?modo=registro` \| `?modo=login`) |

## 1. Flujo: visitante frente a usuario registrado

| Ruta | Visitante (sin sesión) | Usuario con sesión |
|---|---|---|
| `/` | Landing a pantalla completa (sin navegación privada). | Redirige a `/colecciones`. |
| `/entrar` | Acceso y registro. | Redirige a `/colecciones`. |
| `/catalogo` | Consulta pública. Ningún álbum aparece como asociado. | Igual, con la insignia «✓ En mi colección». |
| `/albums/:id/collection` | Modo consulta; «+ Asociar álbum» lleva a `/entrar?modo=registro`. | Gestión completa si el álbum está asociado. |
| `/colecciones`, `/favoritos`, `/mi-espacio` | Redirigen a `/entrar?modo=login`. | Zona personal. |

Con visitante, el marco de la aplicación muestra una barra pública (marca, `Entrar`, `Crear cuenta`) en lugar de la navegación privada. «Cerrar sesión» (en `/mi-espacio`) cierra la sesión y vuelve a `/`.

## 2. Sesión

`core/auth/auth-session.service.ts` expone `currentUser`, `isAuthenticated`, `loginWithEmail`, `registerWithEmail`, `loginWithGoogle` y `logout`. La sesión se guarda en `localStorage` (`kromly_session`); sin sesión guardada se arranca como visitante. Los comentarios `SUPABASE` indican qué llamada de `supabase.auth` sustituye a cada método; la API pública no cambia. `core/auth/auth.guards.ts` contiene `visitorOnlyGuard` y `requireAuthGuard`.

La simulación acepta cualquier correo válido; en el registro exige contraseña de 8 o más caracteres.

## 3. Landing

Estética de álbum de coleccionismo con la paleta cálida de Kromly: fondo `#F6F5F0`, tinta `#0F1B33`, azul `#1D4FD7` (acciones), verde `#16A34A` (tengo), naranja `#EA580C` (cambiado) y proporción 3:4 en todo. Sin menciones a aplicaciones de mensajería externas: las listas se «comparten con otros coleccionistas».

1. **Cabecera sticky** con emblema 3:4 + «Kromly», enlaces internos suaves (`Cómo funciona`, `Vistas`, `Estados`, solo desde 768 px), `Entrar` y `Crear cuenta gratis`.
2. **Hero** en 2 columnas (apilado en móvil).
   - Izquierda: etiqueta «Para coleccionistas de cromos y cartas», titular «Tu álbum completo, bajo control en cada sobre.», subtítulo, `Crear cuenta gratis` + `Explorar catálogo` y micro-datos («Sin hojas de cálculo · Listo en móvil y ordenador · Acceso instantáneo»).
   - Derecha: «álbum» con lomo y papel claro que contiene 4 cromos 3:4 reales (`app-demo-sticker-face`, variante `dense`): `✓`, `✕`, `Cambiar` naranja y `− N +` azul. Debajo, barra de progreso en vivo, píldoras (Tengo, Faltan, Repes, Cambiados) y `Copiar lista de faltantes`, con la vista previa del texto agrupado por sección y la confirmación `✓ Copiado`.
3. **«Dos formas de vivir tu colección»:** Modo Colección (cuadrícula, filtros) y Modo Álbum físico (doble página), con miniaturas dibujadas.
4. **«Cada cromo en su sitio»:** los 4 estados (Lo tengo, Repetidos, Me falta, Cambiado) con su color.
5. **«Cómo empezar en 3 pasos»** (elige, actualiza, exporta por bloque, tipo o rango) y **cierre** en `#0F1B33` con `Empezar mi colección gratis`.

La demo respeta las reglas de la app: «Lo tengo» no suma repetidos, «Me falta» conserva los repetidos y estos solo cambian en «Lo tengo». La lista copiada excluye los cambiados.

## 4. Acceso

Tarjeta centrada con `← Volver a Kromly`, pestañas `Crear cuenta | Iniciar sesión` (el modo vive en la URL), `Continuar con Google`, separador «o con tu correo» y formulario de correo y contraseña con botón Mostrar/Ocultar y mensajes de validación en español. Al completar, se guarda la sesión y se navega a `/colecciones`.
