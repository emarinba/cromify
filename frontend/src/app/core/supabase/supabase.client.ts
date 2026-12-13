import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

/** `true` cuando hay URL y clave anónima configuradas. */
export const isSupabaseConfigured: boolean =
  environment.supabaseUrl.trim() !== '' && environment.supabaseAnonKey.trim() !== '';

function create(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  try {
    return createClient(environment.supabaseUrl.trim(), environment.supabaseAnonKey.trim(), {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
  } catch {
    // URL inválida u otro fallo de inicialización: la app sigue en modo local.
    return null;
  }
}

/** Cliente singleton de Supabase, o `null` si aún no hay credenciales (modo local). */
export const supabase: SupabaseClient | null = create();
