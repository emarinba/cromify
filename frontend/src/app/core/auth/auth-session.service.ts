import { Injectable, computed, signal } from '@angular/core';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../supabase/supabase.client';

/** Clave de `localStorage` donde se guarda la sesión simulada. */
export const SESSION_KEY = 'kromly_session';

export type AuthProvider = 'email' | 'google';

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly provider: AuthProvider;
}

export type AuthResult =
  | { readonly ok: true; readonly pendingConfirmation?: false }
  /** Registro correcto, pero Supabase exige confirmar el correo antes de iniciar sesión. */
  | { readonly ok: true; readonly pendingConfirmation: true; readonly message: string }
  | { readonly ok: false; readonly error: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Sesión de la aplicación.
 *
 * - Con Supabase configurado (URL y clave anónima), usa Supabase Auth y sincroniza la sesión con
 *   `getSession()` y `onAuthStateChange(...)`.
 * - Sin credenciales, conserva el modo local: sesión simulada en `localStorage`.
 */
@Injectable({ providedIn: 'root' })
export class AuthSessionService {
  private readonly client = supabase;
  private readonly user = signal<AuthUser | null>(this.client ? null : this.read());

  /** Se resuelve cuando se conoce el estado inicial de la sesión (los guards esperan a esto). */
  readonly ready: Promise<void>;

  private readonly listeners = new Set<(user: AuthUser | null) => void>();

  constructor() {
    this.ready = this.client ? this.initSupabase() : Promise.resolve();
  }

  /** Usuario con sesión, o `null` si es visitante. */
  readonly currentUser = this.user.asReadonly();
  readonly isAuthenticated = computed(() => this.user() !== null);

  async loginWithEmail(email: string, password: string): Promise<AuthResult> {
    const invalid = this.validate(email, password, false);
    if (invalid) return invalid;
    if (this.client) {
      try {
        const { data, error } = await this.client.auth.signInWithPassword({ email: email.trim(), password });
        if (error) return { ok: false, error: this.translateError(error.message) };
        this.setUser(this.mapUser(data.user));
        return { ok: true };
      } catch {
        return { ok: false, error: this.translateError('network') };
      }
    }
    this.start({ id: this.idFor(email), email: email.trim(), name: this.nameFrom(email), provider: 'email' });
    return { ok: true };
  }

  async registerWithEmail(email: string, password: string): Promise<AuthResult> {
    const invalid = this.validate(email, password, true);
    if (invalid) return invalid;
    if (this.client) {
      try {
        const { data, error } = await this.client.auth.signUp({ email: email.trim(), password });
        if (error) return { ok: false, error: this.translateError(error.message) };
        // Correo ya registrado: Supabase devuelve un usuario sin identidades en lugar de un error.
        if (data.user && (data.user.identities?.length ?? 1) === 0) {
          return { ok: false, error: this.translateError('User already registered') };
        }
        if (data.session && data.user) {
          this.setUser(this.mapUser(data.user));
          return { ok: true };
        }
        return {
          ok: true,
          pendingConfirmation: true,
          message: 'Te hemos enviado un correo para confirmar tu cuenta. Ábrelo y luego inicia sesión.'
        };
      } catch {
        return { ok: false, error: this.translateError('network') };
      }
    }
    this.start({ id: this.idFor(email), email: email.trim(), name: this.nameFrom(email), provider: 'email' });
    return { ok: true };
  }

  /** Con Supabase redirige a Google y vuelve a `/colecciones` con la sesión. */
  async loginWithGoogle(): Promise<AuthResult> {
    if (this.client) {
      try {
        const { error } = await this.client.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: window.location.origin + '/colecciones' }
        });
        if (error) return { ok: false, error: this.translateError(error.message) };
        return { ok: true };
      } catch {
        return { ok: false, error: this.translateError('network') };
      }
    }
    this.start({ id: 'google-demo', email: 'usuario@gmail.com', name: 'Usuario', provider: 'google' });
    return { ok: true };
  }

  logout(): void {
    this.setUser(null);
    if (this.client) {
      void this.client.auth.signOut().catch(() => undefined);
      return;
    }
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // Sin almacenamiento disponible: la sesión solo vive en memoria.
    }
  }

  /**
   * Avisa de los cambios de usuario (inicio de sesión, cierre o cambio de cuenta; no de simples renovaciones
   * de token). Las tiendas de datos personales lo usan para cargar o vaciar sus datos.
   */
  onUserChange(listener: (user: AuthUser | null) => void): void {
    this.listeners.add(listener);
  }

  private setUser(user: AuthUser | null): void {
    const previousId = this.user()?.id ?? null;
    this.user.set(user);
    if (previousId === (user?.id ?? null)) return;
    for (const listener of this.listeners) listener(user);
  }

  private async initSupabase(): Promise<void> {
    const client = this.client;
    if (!client) return;
    try {
      const { data } = await client.auth.getSession();
      this.setUser(data.session ? this.mapUser(data.session.user) : null);
    } catch {
      this.setUser(null);
    }
    // Sin `await` dentro del callback (recomendación de Supabase para evitar bloqueos).
    client.auth.onAuthStateChange((_event, session) => {
      this.setUser(session ? this.mapUser(session.user) : null);
    });
  }

  private mapUser(user: User): AuthUser {
    const email = user.email ?? '';
    const meta = user.user_metadata as Record<string, unknown> | undefined;
    const fullName = typeof meta?.['full_name'] === 'string' ? meta['full_name'] : meta?.['name'];
    return {
      id: user.id,
      email,
      name: typeof fullName === 'string' && fullName.trim() ? fullName.trim() : this.nameFrom(email),
      provider: user.app_metadata?.provider === 'google' ? 'google' : 'email'
    };
  }

  private translateError(message: string): string {
    const m = message.toLowerCase();
    if (m.includes('invalid login credentials')) return 'Correo o contraseña incorrectos.';
    if (m.includes('email not confirmed')) return 'Aún no has confirmado tu correo. Revisa tu bandeja de entrada.';
    if (m.includes('already registered') || m.includes('already been registered')) {
      return 'Ya existe una cuenta con ese correo. Inicia sesión.';
    }
    if (m.includes('password should be at least') || m.includes('weak password')) {
      return 'La contraseña es demasiado débil. Usa al menos 8 caracteres.';
    }
    if (m.includes('rate limit') || m.includes('too many')) return 'Demasiados intentos. Espera un momento e inténtalo de nuevo.';
    if (m.includes('invalid email') || m.includes('unable to validate email')) return 'Escribe un correo electrónico válido.';
    if (m.includes('provider is not enabled') || m.includes('unsupported provider')) {
      return 'El acceso con Google aún no está activado.';
    }
    if (m.includes('fetch') || m.includes('network')) return 'No hemos podido conectar. Revisa tu conexión e inténtalo de nuevo.';
    return 'No hemos podido completar la operación. Inténtalo de nuevo.';
  }

  private start(user: AuthUser): void {
    this.setUser(user);
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } catch {
      // Sin almacenamiento disponible: la sesión solo vive en memoria.
    }
  }

  /** Sin sesión guardada (o dañada) se arranca como visitante. */
  private read(): AuthUser | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const value: unknown = JSON.parse(raw);
      if (typeof value !== 'object' || value === null) return null;
      const { id, email, name, provider } = value as Record<string, unknown>;
      if (typeof id !== 'string' || typeof email !== 'string' || typeof name !== 'string') return null;
      return { id, email, name, provider: provider === 'google' ? 'google' : 'email' };
    } catch {
      return null;
    }
  }

  private validate(email: string, password: string, registering: boolean): AuthResult | null {
    if (!EMAIL_PATTERN.test(email.trim())) return { ok: false, error: 'Escribe un correo electrónico válido.' };
    if (!password) return { ok: false, error: 'Escribe tu contraseña.' };
    if (registering && password.length < 8) return { ok: false, error: 'La contraseña debe tener al menos 8 caracteres.' };
    return null;
  }

  private nameFrom(email: string): string {
    const local = email.trim().split('@')[0] ?? '';
    return local ? local.charAt(0).toUpperCase() + local.slice(1) : 'Usuario';
  }

  private idFor(email: string): string {
    return `demo-${email.trim().toLowerCase()}`;
  }
}
