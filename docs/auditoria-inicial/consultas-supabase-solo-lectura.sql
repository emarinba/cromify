-- ============================================================
-- CONSULTAS DE SOLO LECTURA PARA LA AUDITORÍA DE CROMIFY
-- Ejecutar en: Supabase > SQL Editor (una consulta cada vez).
-- Ninguna consulta modifica datos ni esquema.
-- No devuelven filas de usuarios: solo catálogos y recuentos.
-- Revisa cada resultado antes de pegarlo; si alguna definición
-- contiene algo que no quieras compartir, bórralo antes.
-- ============================================================

-- 1) RLS activado por tabla
SELECT n.nspname AS schema, c.relname AS table_name,
       c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname IN ('public', 'storage') AND c.relkind IN ('r', 'v', 'm')
ORDER BY 1, 2;

-- 2) Políticas RLS (todas)
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname IN ('public', 'storage')
ORDER BY tablename, policyname;

-- 3) Triggers en public, auth y storage
SELECT event_object_schema, event_object_table, trigger_name,
       action_timing, event_manipulation, action_statement
FROM information_schema.triggers
WHERE event_object_schema IN ('public', 'auth', 'storage')
ORDER BY 1, 2, 3;

-- 4) Funciones de public (con definición completa)
SELECT p.proname AS function_name,
       pg_get_function_identity_arguments(p.oid) AS arguments,
       pg_get_function_result(p.oid) AS returns,
       p.prosecdef AS security_definer,
       pg_get_functiondef(p.oid) AS definition
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
ORDER BY 1;

-- 5) Vistas de public (con definición)
SELECT viewname, definition
FROM pg_views
WHERE schemaname = 'public'
ORDER BY 1;

-- 6) Índices de public y storage
SELECT schemaname, tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname IN ('public', 'storage')
ORDER BY 1, 2, 3;

-- 7) Buckets de Storage
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
ORDER BY 1;

-- 8) Permisos directos de los roles anon y authenticated sobre public
SELECT table_name, grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated')
ORDER BY 1, 2, 3;

-- 9) Recuento aproximado de filas por tabla (sin datos)
SELECT relname AS table_name, n_live_tup AS approx_rows
FROM pg_stat_user_tables
WHERE schemaname = 'public'
ORDER BY 1;

-- ============================================================
-- CONSULTAS ADICIONALES (solo lectura)
-- ============================================================

-- 10) Permisos de ejecución de funciones de public (anon / authenticated / PUBLIC)
SELECT routine_name, grantee, privilege_type
FROM information_schema.routine_privileges
WHERE routine_schema = 'public' AND grantee IN ('anon', 'authenticated', 'PUBLIC')
ORDER BY 1, 2;

-- 11) Opciones de las vistas de public (security_invoker mostraría 'security_invoker=true')
SELECT c.relname AS view_name, c.reloptions
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'v'
ORDER BY 1;

-- 12) Tablas publicadas en Realtime
SELECT pubname, schemaname, tablename
FROM pg_publication_tables
ORDER BY 1, 3;

-- 13) Recuento exacto de filas (solo números)
SELECT 'users' AS table_name, count(*) AS rows FROM public.users
UNION ALL SELECT 'albums', count(*) FROM public.albums
UNION ALL SELECT 'categories', count(*) FROM public.categories
UNION ALL SELECT 'master_cards', count(*) FROM public.master_cards
UNION ALL SELECT 'user_collections', count(*) FROM public.user_collections
UNION ALL SELECT 'user_cards', count(*) FROM public.user_cards;
