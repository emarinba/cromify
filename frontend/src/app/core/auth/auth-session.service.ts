import { Injectable, computed, signal } from '@angular/core';

/** Clave de `localStorage` donde se guarda la sesión simulada. */
export const SESSION_KEY = 'kromly_session';

export type AuthProvider = 'email' | 'google';

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly provider: AuthProvider;
}

export type AuthResult = { readonly ok: true } | { readonly ok: false; readonly error: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Sesión de la aplicación.
 *
 * Hoy es una simulación persistida en `localStorage` para poder probar los flujos de visitante y de usuario
 * registrado sin backend. Cuando se conecte Supabase Auth, solo hay que sustituir el cuerpo de los métodos
 * marcados con «SUPABASE» y la lectura inicial; la API pública (señales y métodos) no cambia:
 *  - inicio: `supabase.auth.getSession()` + `supabase.auth.onAuthStateChange(...)` alimentan `user`.
 *  - `loginWithEmail`    → `supabase.auth.signInWithPassword({ email, password })`
 *  - `registerWithEmail` → `supabase.auth.signUp({ email, password })`
 *  - `loginWithGoogle`   → `supabase.auth.signInWithOAuth({ provider: 'google' })`
 *  - `logout`            → `supabase.auth.signOut()`
 */
@Injectable({ providedIn: 'root' })
export class AuthSessionService {
  private readonly user = signal<AuthUser | null>(this.read());

  /** Usuario con sesión, o `null` si es visitante. */
  readonly currentUser = this.user.asReadonly();
  readonly isAuthenticated = computed(() => this.user() !== null);

  /** SUPABASE: `signInWithPassword`. */
  async loginWithEmail(email: string, password: string): Promise<AuthResult> {
    const invalid = this.validate(email, password, false);
    if (invalid) return invalid;
    this.start({ id: this.idFor(email), email: email.trim(), name: this.nameFrom(email), provider: 'email' });
    return { ok: true };
  }

  /** SUPABASE: `signUp`. */
  async registerWithEmail(email: string, password: string): Promise<AuthResult> {
    const invalid = this.validate(email, password, true);
    if (invalid) return invalid;
    this.start({ id: this.idFor(email), email: email.trim(), name: this.nameFrom(email), provider: 'email' });
    return { ok: true };
  }

  /** SUPABASE: `signInWithOAuth({ provider: 'google' })` (redirige y vuelve con la sesión). */
  async loginWithGoogle(): Promise<AuthResult> {
    this.start({ id: 'google-demo', email: 'usuario@gmail.com', name: 'Usuario', provider: 'google' });
    return { ok: true };
  }

  /** SUPABASE: `signOut()`. */
  logout(): void {
    this.user.set(null);
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // Sin almacenamiento disponible: la sesión solo vive en memoria.
    }
  }

  private start(user: AuthUser): void {
    this.user.set(user);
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
