import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../supabase/supabase.client';
import { takeReturnUrl } from './return-url';

/** Clave de `localStorage` donde se guarda la sesión simulada. */
export const SESSION_KEY = 'kromly_session';

export type AuthProvider = 'email' | 'google';

/** Rol de una cuenta (`public.profiles.role`). */
export type UserRole = 'user' | 'admin' | 'superadmin';

export function parseUserRole(value: unknown): UserRole {
  return value === 'admin' || value === 'superadmin' ? value : 'user';
}

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly provider: AuthProvider;
  /** Foto de Google (`user_metadata.avatar_url` o `picture`) si la cuenta entró con Google. */
  readonly googleAvatarUrl?: string | null;
  /** Nombre real aportado por el proveedor (Google); `null` si el registro fue solo con email. */
  readonly providerName?: string | null;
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
  private readonly router = inject(Router);
  /** > 0 mientras el formulario de acceso gestiona su propio destino de retorno (correo y contraseña). */
  private interactiveAccess = 0;

  /** `true` si el acceso con Google sale del sitio (Supabase) y la sesión se recupera al volver. */
  readonly redirectsToProvider = this.client !== null;
  private readonly user = signal<AuthUser | null>(this.client ? null : this.read());

  /** Se resuelve cuando se conoce el estado inicial de la sesión (los guards esperan a esto). */
  readonly ready: Promise<void>;

  private readonly listeners = new Set<(user: AuthUser | null) => void>();

  private readonly roleState = signal<UserRole>('user');
  private rolePromise: Promise<void> = Promise.resolve();
  private roleRequest = 0;

  constructor() {
    this.ready = this.client ? this.initSupabase() : Promise.resolve();
  }

  /** Usuario con sesión, o `null` si es visitante. */
  readonly currentUser = this.user.asReadonly();
  readonly isAuthenticated = computed(() => this.user() !== null);

  /** Rol del usuario actual; `'user'` si no hay sesión, no hay fila en `profiles` o aún se está cargando. */
  readonly role = this.roleState.asReadonly();
  readonly isAdmin = computed(() => this.roleState() === 'admin' || this.roleState() === 'superadmin');
  readonly isSuperAdmin = computed(() => this.roleState() === 'superadmin');

  /** Se resuelve (nunca rechaza) cuando el rol de la sesión actual ya está cargado. Los guards de admin lo esperan. */
  roleResolved(): Promise<void> {
    return this.rolePromise;
  }

  async loginWithEmail(email: string, password: string): Promise<AuthResult> {
    const invalid = this.validate(email, password, false);
    if (invalid) return invalid;
    if (this.client) {
      this.interactiveAccess++;
      try {
        const { data, error } = await this.client.auth.signInWithPassword({ email: email.trim(), password });
        if (error) return { ok: false, error: this.translateError(error.message) };
        this.setUser(this.mapUser(data.user));
        await this.rolePromise;
        return { ok: true };
      } catch {
        return { ok: false, error: this.translateError('network') };
      } finally {
        this.interactiveAccess--;
      }
    }
    this.start({ id: this.idFor(email), email: email.trim(), name: this.nameFrom(email), provider: 'email' });
    return { ok: true };
  }

  async registerWithEmail(email: string, password: string): Promise<AuthResult> {
    const invalid = this.validate(email, password, true);
    if (invalid) return invalid;
    if (this.client) {
      this.interactiveAccess++;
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
      } finally {
        this.interactiveAccess--;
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
    this.start({ id: 'google-demo', email: 'usuario@gmail.com', name: 'Usuario', provider: 'google', providerName: 'Usuario', googleAvatarUrl: null });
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
   * Elimina la cuenta del usuario y todos sus datos (RPC `delete_own_account`), cierra la sesión local y borra
   * el almacenamiento del navegador asociado a esa cuenta.
   */
  async deleteAccount(): Promise<{ error: string | null }> {
    const current = this.user();
    if (!current) return { error: 'Debes iniciar sesión para eliminar tu cuenta.' };
    if (this.client) {
      try {
        const { error } = await this.client.rpc('delete_own_account');
        if (error) return { error: 'No hemos podido eliminar tu cuenta. Inténtalo de nuevo o escríbenos a marinbalaguer@gmail.com.' };
      } catch {
        return { error: 'No hemos podido conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.' };
      }
      await this.client.auth.signOut({ scope: 'local' }).catch(() => undefined);
    }
    this.setUser(null);
    this.clearLocalData(current.id);
    return { error: null };
  }

  /** Borra del navegador lo guardado de esa cuenta (sesión simulada, perfil, cambios y enlaces compartidos). */
  private clearLocalData(userId: string): void {
    try {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem('kromly_profile_' + userId);
      localStorage.removeItem('kromly.trades.v1.' + userId);
      localStorage.removeItem('kromly.share-codes.v1');
    } catch {
      // Sin almacenamiento disponible: no hay nada que limpiar.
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
    this.rolePromise = this.client ? this.loadRole(user?.id ?? null) : Promise.resolve();
    for (const listener of this.listeners) listener(user);
  }

  private async initSupabase(): Promise<void> {
    const client = this.client;
    if (!client) return;
    let signedIn = false;
    try {
      const { data } = await client.auth.getSession();
      signedIn = !!data.session;
      this.setUser(data.session ? this.mapUser(data.session.user) : null);
    } catch {
      this.setUser(null);
    }
    // El estado inicial incluye el rol: los guards no se liberan hasta conocerlo.
    await this.rolePromise;
    // Vuelta de Google (o de un enlace de confirmación) con sesión: se regresa al destino guardado.
    if (signedIn) this.redirectToReturnUrl();
    // Sin `await` dentro del callback (recomendación de Supabase para evitar bloqueos).
    client.auth.onAuthStateChange((event, session) => {
      this.setUser(session ? this.mapUser(session.user) : null);
      // El formulario de correo y contraseña navega por sí mismo; aquí solo se cubren los accesos externos.
      if (event === 'SIGNED_IN' && session && this.interactiveAccess === 0) this.redirectToReturnUrl();
    });
  }

  /** Consume el destino de retorno guardado (si es válido y no ha caducado) y navega a él una sola vez. */
  private redirectToReturnUrl(): void {
    const url = takeReturnUrl();
    if (!url || this.router.url === url) return;
    void this.router.navigateByUrl(url, { replaceUrl: true });
  }

  /** Lee `profiles.role` del usuario. Cualquier fallo (sin fila, sin red, RLS) deja el rol en `'user'`. */
  private async loadRole(userId: string | null): Promise<void> {
    const request = ++this.roleRequest;
    const client = this.client;
    if (!client || !userId) {
      this.roleState.set('user');
      return;
    }
    // Hasta saber el rol real, nunca se muestra nada de administración.
    this.roleState.set('user');
    let role: UserRole = 'user';
    try {
      const { data, error } = await client
        .from('profiles')
        .select('id, email, full_name, avatar_url, role')
        .eq('id', userId)
        .maybeSingle();
      if (!error && data) role = parseUserRole((data as { role?: unknown }).role);
    } catch {
      // Se queda en 'user'.
    }
    // Si mientras tanto cambió la sesión, esta respuesta ya no vale.
    if (request === this.roleRequest) this.roleState.set(role);
  }

  private mapUser(user: User): AuthUser {
    const email = user.email ?? '';
    const meta = user.user_metadata as Record<string, unknown> | undefined;
    const fullName = typeof meta?.['full_name'] === 'string' ? meta['full_name'] : meta?.['name'];
    const provider: AuthProvider = user.app_metadata?.provider === 'google' ? 'google' : 'email';
    const realName = typeof fullName === 'string' && fullName.trim() ? fullName.trim() : null;
    const photo = [meta?.['avatar_url'], meta?.['picture']].find((v): v is string => typeof v === 'string' && /^https:\/\//i.test(v)) ?? null;
    return {
      id: user.id,
      email,
      name: realName ?? this.nameFrom(email),
      provider,
      providerName: realName,
      googleAvatarUrl: provider === 'google' ? photo : null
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
      const providerName = (value as Record<string, unknown>)['providerName'];
      return { id, email, name, provider: provider === 'google' ? 'google' : 'email', providerName: typeof providerName === 'string' ? providerName : null, googleAvatarUrl: null };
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
