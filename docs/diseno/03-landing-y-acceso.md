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

- Paleta cálida: fondo `#F6F5F0`, texto `#0F1B33`, azul `#1D4FD7` (acciones), naranja `#EA580C` (acentos y «Cambiado») y verde `#16A34A` (progreso).
- Cabecera con marca, `Entrar` y `Crear cuenta gratis`.
- Hero: titular, subtítulo, `Empezar gratis` y `Explorar catálogo`. A la derecha (debajo en móvil), una demo con 3 cromos 3:4 que reutilizan el cromo compartido: `✓`, `✕`, `Cambiar` naranja y `− N +` azul, con barra de progreso y `Copiar faltantes`.
- «Cómo funciona» en 3 pasos, beneficios (en el móvil, listas para WhatsApp, gratis) y cierre con CTA.
- Responsive desde 360 px: la demo apila bajo el texto hasta 1024 px.

## 4. Acceso

Tarjeta centrada con `← Volver a Kromly`, pestañas `Crear cuenta | Iniciar sesión` (el modo vive en la URL), `Continuar con Google`, separador «o con tu correo» y formulario de correo y contraseña con botón Mostrar/Ocultar y mensajes de validación en español. Al completar, se guarda la sesión y se navega a `/colecciones`.
