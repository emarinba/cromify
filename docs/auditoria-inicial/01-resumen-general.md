# 01 · Resumen general de la aplicación

> **Fecha de la auditoría:** 2026-12-01 · **Commit de referencia:** `6081ab4` (rama `main`)
> **Alcance:** lectura del repositorio y del historial de git. Sin acceso a Supabase, a Vercel ni a la aplicación desplegada, y sin pruebas en navegador.
> **Leyenda:** **[COMPROBADO]** verificado en el código. **[DEDUCIDO]** inferido. **[NO VERIFICADO]** depende de configuración externa. **[SIN ACCESO]** no obtenible desde este entorno.

## 1. Qué es

Cromify es una aplicación web para gestionar **colecciones de cromos de álbumes** (por ejemplo, álbumes de fútbol). Permite que un administrador cree álbumes con sus categorías y cromos, y que los usuarios se unan a un álbum y marquen qué cromos tienen, les faltan o han intercambiado, con control de repetidos.

El objetivo declarado del proyecto es que cualquier persona pueda usarla; hoy no tiene gestión de usuarios por parte del administrador ni roles configurables. **[COMPROBADO]** (por el contenido de la interfaz y del código)

## 2. Cómo está construida

- **Front-end:** una página HTML (`index.html`) con 7 vistas y 10 modales, una hoja de estilos de 8.889 líneas y 16 scripts JavaScript que comparten un espacio global. **Sin framework, sin compilación y sin gestor de paquetes.** **[COMPROBADO]**
- **Back-end:** **Supabase** (PostgreSQL, Auth, Storage y Realtime), accedido directamente desde el navegador con la clave pública. No hay servidor propio. **[COMPROBADO]**
- **Hosting:** sitio estático en Vercel, según el enunciado. **[SIN ACCESO]** a la configuración. El repositorio no tiene configuración de despliegue.
- **Librerías:** `supabase-js` v2, Chart.js 4.4.0 y Lucide, todas por CDN. Dos de ellas sin versión fija. **[COMPROBADO]**

Detalle en `03-arquitectura.md`.

## 3. Estado del código

- **Tamaño:** 17.521 líneas de código de aplicación (sin backups), de las que 7.774 son JavaScript cargado. **[COMPROBADO]**
- **Historial:** 52 commits entre el 4 y el 27 de enero de 2026. Gran parte de los cambios son subidas de archivos completos desde la web de GitHub. **[COMPROBADO]**
- **Código muerto y copias:** el módulo `SupabaseDB` (de un modelo de datos anterior) no tiene consumidores, y hay tres archivos `*.backup` versionados. **[COMPROBADO]**
- **Doble modelo de datos:** conviven un modelo antiguo y el actual. La aplicación usa el actual (`API`). **[COMPROBADO]**
- **Sin pruebas, sin linter, sin CI, sin README, sin `.gitignore`.** **[COMPROBADO]**

## 4. Qué se puede hacer

### Usuario
- Registrarse, iniciar sesión (email o Google) y cerrar sesión.
- Ver su dashboard con sus colecciones y los álbumes disponibles.
- Unirse a un álbum y salir de él.
- En una colección: buscar cromos, filtrar por categoría y estado, marcar cada cromo como *falta*, *tengo* o *cambiado*, y llevar el contador de repetidos.
- Ver listas de cromos faltantes y repetidos, en tres vistas, y copiarlas al portapapeles.
- Editar su perfil: nombre, apodo, avatar; ver su progreso por colección.
- Cambiar entre modo claro y oscuro.

### Administrador (identificado por email en el código)
- Crear, editar y borrar álbumes.
- Gestionar categorías y cromos maestros de cada álbum.
- Importar cromos desde texto o CSV.
- Cambiar la categoría de un rango de números de cromo.
- Ver un panel de analítica. Solo las tarjetas de resumen funcionan, y con fallos; los gráficos, la tabla de álbumes y los tops no se muestran correctamente.

Detalle en `02-funcionalidades.md`.

## 5. Modelo de datos

El modelo actual tiene estas piezas: **albums**, **categories**, **master_cards** (catálogo), **user_collections** (relación usuario ↔ álbum), **user_cards** (estado de cada cromo por usuario), y **users** (perfil). Además hay una vista de estadísticas por colección, dos vistas de administración y dos funciones de cálculo para la analítica. Hay un bucket de avatares.

Las relaciones, restricciones, triggers y políticas están **confirmadas** por el esquema y las consultas de catálogo. No hay acceso directo a la base de datos. **[COMPROBADO]**

Detalle en `04-base-de-datos.md`. El estado de las salidas SQL y los límites para volver a verificar esas conclusiones se precisan en `11-verificacion-fase-0.md`.

## 6. Autenticación y permisos

- Supabase Auth con email y contraseña, y con Google. **[COMPROBADO]**
- El rol de administrador se asigna **en el cliente**, comparando el email con una constante en el código. La columna de rol de la base de datos se lee pero **no se usa**. **[COMPROBADO]**
- La sesión se restaura desde `localStorage` sin validarla contra Supabase. **[COMPROBADO]**
- La protección de los datos depende de las **políticas RLS**. Ya se han obtenido. **Están incompletas:** `users` no tiene RLS y las vistas de administración son legibles por `anon`. **[COMPROBADO]**

Detalle en `06-seguridad.md`.

## 7. Lo que funciona bien

Lo que sigue el código de forma coherente, sin fallos evidentes en la lectura. Requiere confirmación en navegador.

- El flujo de autenticación básico (login, registro, Google, cierre de sesión) está completo en la interfaz. **[COMPROBADO]**
- Cambiar el estado de un cromo se hace con actualización optimista y reversión si falla. **[COMPROBADO]** (`js/user-ui.js:838`)
- El filtrado de cromos (número, nombre, categoría, estado) está implementado. **[COMPROBADO]**
- Los modales de faltantes y repetidos con copiar al portapapeles existen y son coherentes con la lista de datos. **[COMPROBADO]** (con las excepciones de F-13 y F-14)
- El modo oscuro está completo en los componentes principales (101 reglas). **[COMPROBADO]**
- La cabecera, el menú de usuario, el botón de volver arriba y los toasts funcionan según el código. **[COMPROBADO]**
- No hay secretos ni claves privadas en el repositorio ni en su historial (búsqueda por patrones). **[COMPROBADO]**
- No hay usos de `eval`, `new Function` ni `document.write`. **[COMPROBADO]**
- El uso de la API de Supabase es consistente en su forma (`from().select().eq()`), y la mayoría de funciones propagan los errores hacia la interfaz. Hay excepciones que los silencian (ver C-10 y la limpieza de cromos en `api.js`). **[COMPROBADO]**

## 8. Problemas principales

Detalle en `08-problemas-y-limitaciones.md`. Hay **69 problemas activos**: 2 críticos, 15 altos, 33 medios y 19 bajos. Además, **5 hallazgos de la versión anterior quedan anulados** tras ver el esquema completo.

**Los más relevantes:**
1. **Acceso anónimo a `users`** (DB-01, crítico): sin RLS, con la clave pública del repositorio se puede leer y modificar la tabla de usuarios, incluido `role`. Y las **vistas `admin_*` son legibles por `anon`** (DB-02, crítico).
2. **Políticas y funciones con fallos de autorización** (DB-03, DB-04): cualquier autenticado puede insertar cromos de otro usuario; funciones que borran cromos de otro sin comprobar identidad.
3. **Rol de administrador por email**, en el código y en RLS, y sesión restaurada sin validar. (S-01, S-02, DB-06)
4. **Borrado de álbum** que, por RLS, puede eliminar catálogo y progreso ajeno y dejar el álbum a medias (F-34). Pendiente de prueba.
5. **Estadísticas del dashboard de usuario siempre a 0.** (F-01)
6. **Panel de analítica en gran parte inoperante:** los gráficos no se dibujan y los campos no coinciden. (F-02, F-07)
7. **Recuperación de contraseña rota:** el enlace no lleva a ninguna pantalla. (F-04)
8. **Error de ejecución al unirse a un álbum** en la rama de colisión. (F-03)
9. **XSS potencial** por interpolación sin escapar en `innerHTML`, con un caso que afecta al panel de administración. (S-05)
10. **Dos modelos de datos en el código** y código muerto. (C-01, C-02)
11. **Sin CSP y con CDN sin integridad ni versión fija.** (S-06)

## 9. Lo que no se ha podido obtener

Detalle en `08-problemas-y-limitaciones.md` §G y en cada documento. Principalmente:
- La documentación previa resume resultados de catálogo para las consultas 1–9, pero sus salidas originales no están guardadas en el snapshot actual y no se han vuelto a verificar. Faltan las salidas de las consultas 10–13: permisos EXECUTE, opciones de vistas, tablas publicadas en Realtime y recuentos exactos. Ver `11-verificacion-fase-0.md`.
- Configuración de Auth en Supabase (confirmación de email, proveedores, URL permitidas, límites). **[SIN ACCESO]**
- Configuración real de Vercel: dominio, cabeceras, variables de entorno (solo nombres), historial de despliegues. **[SIN ACCESO]**
- Dominios, variables de entorno (solo nombres) e historial de despliegues de Vercel. **[SIN ACCESO]** (solo se ha visto la respuesta pública de `cromify.vercel.app`)
- Comportamiento visual real en navegador, en ordenador, tablet y móvil. **[SIN ACCESO]**
- Métricas de rendimiento, contraste y compatibilidad entre navegadores. **[SIN ACCESO]**
- Volumen de datos reales. **[SIN ACCESO]**

## 10. Documentos generados

Todos en `docs/auditoria-inicial/`:

| Archivo | Contenido |
|---|---|
| `01-resumen-general.md` | Este documento |
| `02-funcionalidades.md` | Inventario de funcionalidades con su estado |
| `03-arquitectura.md` | Tecnologías, orden de carga, capas y flujos |
| `04-base-de-datos.md` | Modelo de datos deducido, relaciones y riesgos de integridad |
| `05-diseno-y-ux.md` | Interfaz, paleta, tipografía, responsive y accesibilidad |
| `06-seguridad.md` | Auditoría de seguridad con niveles de riesgo |
| `07-infraestructura.md` | Repositorio, despliegue, servicios externos y lo necesario para completarlo |
| `08-problemas-y-limitaciones.md` | Problemas con identificador, severidad y referencia; anulaciones explicadas |
| `09-inventario-tecnico.md` | Archivos, dependencias, objetos globales y llamadas a datos |
| `10-estado-inicial.md` | Fotografía de referencia para comparar fases futuras |
