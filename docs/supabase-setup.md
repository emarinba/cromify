# Configurar Supabase en Kromly

1. Crea un proyecto en <https://supabase.com> (proyecto **nuevo**: el esquema no es compatible con las migraciones con marca de tiempo de `supabase/migrations/`).
2. En **SQL Editor**, pega todo `supabase/migrations/001_initial_schema.sql` y pulsa **Run** (se puede repetir sin problema; incluye 2 álbumes de ejemplo).
3. En **Project Settings → API**, copia la **Project URL** y la clave **anon public** (nunca la `service_role`).
4. Las credenciales de este proyecto ya están en `frontend/src/environments/environment.ts` y `environment.prod.ts` (la clave anónima es pública; la protegen las políticas RLS). Para otro proyecto, cambia `supabaseUrl` y `supabaseAnonKey` ahí, o inyecta `window.__env = { supabaseUrl, supabaseAnonKey }` antes de arrancar la app.
5. En **Authentication → URL Configuration**, añade tu dominio de Vercel (y `http://localhost:4200`) como *Site URL* / *Redirect URLs* con la ruta `/colecciones`.
6. Opcional: activa **Google** en Authentication → Providers. Si dejas activa la confirmación por correo, el registro pedirá confirmar el email.
7. Para crear un administrador: `update public.profiles set role = 'admin' where id = '<uuid del usuario>';`.
8. Mientras `supabaseUrl`/`supabaseAnonKey` estén vacíos, la app funciona en modo local (sesión simulada en `localStorage`).
