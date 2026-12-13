/**
 * Entorno de producción (sustituye a environment.ts en `ng build` mediante fileReplacements).
 *
 * Las credenciales se leen de `window.__env` si se inyectan antes de arrancar la app
 * (p. ej. con un `env.js`); si no, se usan los valores de aquí. Si ambos valores quedan vacíos, la app funciona en modo local (sin Supabase).
 * La clave anónima es pública por diseño: la seguridad real la dan las políticas RLS.
 */
interface RuntimeEnv {
  readonly supabaseUrl?: string;
  readonly supabaseAnonKey?: string;
}

const runtime: RuntimeEnv = (typeof window !== 'undefined' && (window as unknown as { __env?: RuntimeEnv }).__env) || {};

export const environment = {
  production: true,
  supabaseUrl: runtime.supabaseUrl ?? 'https://iydxdmgohkwhylqwxclx.supabase.co',
  supabaseAnonKey: runtime.supabaseAnonKey ?? 'sb_publishable_1YUqN5CM1ye6vmC6DiHTNQ_JGyXRyBm'
};
