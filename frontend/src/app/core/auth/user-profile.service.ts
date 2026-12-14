import { Injectable, computed, inject, signal } from '@angular/core';
import { supabase } from '../supabase/supabase.client';
import { AuthSessionService, AuthUser } from './auth-session.service';

/** Fila de `public.profiles` visible para su propietario. */
export interface UserProfile {
  readonly id: string;
  readonly email: string;
  readonly username: string | null;
  readonly fullName: string | null;
  readonly avatarUrl: string | null;
  readonly city: string | null;
  readonly bio: string | null;
  readonly createdAt: string | null;
}

export interface ProfileEdit {
  readonly username: string;
  readonly fullName: string;
  readonly city: string;
  readonly bio: string;
}

export type ProfileResult = { readonly ok: true } | { readonly ok: false; readonly error: string };

export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;
const COLUMNS = 'id,email,username,full_name,avatar_url,city,bio,created_at';
const LOCAL_KEY = 'kromly_profile_';

interface ProfileRow {
  readonly id: string;
  readonly email: string | null;
  readonly username: string | null;
  readonly full_name: string | null;
  readonly avatar_url: string | null;
  readonly city: string | null;
  readonly bio: string | null;
  readonly created_at: string | null;
}

const clean = (v: string | null | undefined): string | null => {
  const t = (v ?? '').trim().replace(/\s+/g, ' ');
  return t === '' ? null : t;
};

/**
 * Perfil del usuario con sesión e identidad visible.
 * Prioridad del identificador: `@username` > `full_name` > `email`.
 * Con Supabase lee y escribe `public.profiles`; sin él, el perfil vive en `localStorage` (modo local).
 */
@Injectable({ providedIn: 'root' })
export class UserProfileService {
  private readonly auth = inject(AuthSessionService);
  private readonly client = supabase;
  private readonly state = signal<UserProfile | null>(null);
  private readonly loadingState = signal(false);
  private request = 0;

  readonly profile = this.state.asReadonly();
  readonly loading = this.loadingState.asReadonly();

  /** Foto de Google de la cuenta, si entró con Google. */
  readonly googleAvatarUrl = computed(() => this.auth.currentUser()?.googleAvatarUrl ?? null);
  readonly provider = computed(() => this.auth.currentUser()?.provider ?? 'email');

  /** Perfil efectivo: el de la base de datos o, mientras carga (o si falla), lo que sabe la sesión. */
  private readonly effective = computed<UserProfile | null>(() => {
    const user = this.auth.currentUser();
    if (!user) return null;
    return this.state()?.id === user.id ? this.state() : this.fromAuth(user);
  });

  /** Nombre a mostrar: `@nick` > nombre > email. */
  readonly label = computed(() => {
    const p = this.effective();
    if (!p) return '';
    if (p.username) return `@${p.username}`;
    return p.fullName ?? p.email;
  });
  readonly labelKind = computed<'username' | 'name' | 'email'>(() => {
    const p = this.effective();
    return p?.username ? 'username' : p?.fullName ? 'name' : 'email';
  });

  /** 1-2 letras: del nick, del nombre (iniciales de las dos primeras palabras) o del email. */
  readonly initials = computed(() => {
    const p = this.effective();
    if (!p) return '?';
    const alnum = (t: string): string => t.replace(/[^\p{L}\p{N}]/gu, '');
    if (p.username) return alnum(p.username).slice(0, 2).toUpperCase() || '?';
    if (p.fullName) {
      const words = p.fullName.split(' ').map(alnum).filter((w) => w !== '');
      const letters = words.length >= 2 ? words[0].charAt(0) + words[1].charAt(0) : (words[0] ?? '').slice(0, 2);
      return letters.toUpperCase() || '?';
    }
    return alnum(p.email).slice(0, 2).toUpperCase() || '?';
  });

  /** Degradado determinista derivado del id del usuario. */
  readonly avatarColor = computed(() => {
    const id = this.effective()?.id ?? '';
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    const hue = h % 360;
    return `linear-gradient(135deg, hsl(${hue} 62% 42%), hsl(${(hue + 45) % 360} 68% 34%))`;
  });

  /** Valor de `avatar_url` en uso: URL, `preset:<id>` o `null` (iniciales). */
  readonly avatar = computed(() => this.effective()?.avatarUrl ?? null);
  readonly email = computed(() => this.effective()?.email ?? '');
  readonly effectiveProfile = this.effective;

  constructor() {
    this.auth.onUserChange((user) => void this.load(user));
    void this.auth.ready.then(() => this.load(this.auth.currentUser()));
  }

  async load(user: AuthUser | null): Promise<void> {
    const request = ++this.request;
    if (!user) {
      this.state.set(null);
      return;
    }
    if (!this.client) {
      this.state.set(this.readLocal(user));
      return;
    }
    this.loadingState.set(true);
    try {
      const { data, error } = await this.client.from('profiles').select(COLUMNS).eq('id', user.id).maybeSingle();
      if (request !== this.request) return;
      this.state.set(!error && data ? this.fromRow(data as ProfileRow, user) : null);
    } catch {
      if (request === this.request) this.state.set(null);
    } finally {
      if (request === this.request) this.loadingState.set(false);
    }
  }

  /** `true` disponible, `false` en uso o con formato no válido, `null` si no se pudo comprobar. */
  async checkUsername(raw: string): Promise<boolean | null> {
    const name = raw.trim().toLowerCase();
    if (!USERNAME_PATTERN.test(name)) return false;
    if (name === this.effective()?.username) return true;
    if (!this.client) return true;
    try {
      const { data, error } = await this.client.rpc('check_username_available', { p_username: name });
      return error ? null : data === true;
    } catch {
      return null;
    }
  }

  async save(edit: ProfileEdit): Promise<ProfileResult> {
    const current = this.effective();
    if (!current) return { ok: false, error: 'No hay sesión activa.' };
    const username = clean(edit.username)?.toLowerCase() ?? null;
    if (username !== null && !USERNAME_PATTERN.test(username)) {
      return { ok: false, error: 'El nick debe tener 3-20 caracteres: minúsculas, números y _.' };
    }
    return this.update(current, {
      username,
      full_name: clean(edit.fullName)?.slice(0, 60) ?? null,
      city: clean(edit.city)?.slice(0, 60) ?? null,
      bio: clean(edit.bio)?.slice(0, 280) ?? null
    });
  }

  /** `null` = iniciales; URL de Google; o `preset:<id>`. */
  setAvatar(value: string | null): Promise<ProfileResult> {
    const current = this.effective();
    if (!current) return Promise.resolve({ ok: false, error: 'No hay sesión activa.' });
    return this.update(current, { avatar_url: value });
  }

  private async update(current: UserProfile, fields: Record<string, string | null>): Promise<ProfileResult> {
    const next: UserProfile = {
      ...current,
      username: 'username' in fields ? fields['username'] : current.username,
      fullName: 'full_name' in fields ? fields['full_name'] : current.fullName,
      city: 'city' in fields ? fields['city'] : current.city,
      bio: 'bio' in fields ? fields['bio'] : current.bio,
      avatarUrl: 'avatar_url' in fields ? fields['avatar_url'] : current.avatarUrl
    };
    if (!this.client) {
      this.state.set(next);
      try {
        localStorage.setItem(LOCAL_KEY + current.id, JSON.stringify(next));
      } catch {
        // Solo en memoria.
      }
      return { ok: true };
    }
    try {
      const { data, error } = await this.client.from('profiles').update(fields).eq('id', current.id).select(COLUMNS).maybeSingle();
      if (error) {
        if (error.code === '23505') return { ok: false, error: 'Ese nick ya está en uso.' };
        if (/column|schema cache/i.test(error.message)) return { ok: false, error: 'Falta aplicar la migración 005_user_profile_identity.sql en Supabase.' };
        return { ok: false, error: 'No hemos podido guardar los cambios. Inténtalo de nuevo.' };
      }
      if (!data) return { ok: false, error: 'No se guardó ningún cambio: tu perfil no existe o no tienes permisos.' };
      const user = this.auth.currentUser();
      this.state.set(this.fromRow(data as ProfileRow, user));
      return { ok: true };
    } catch {
      return { ok: false, error: 'No hemos podido guardar los cambios. Revisa tu conexión.' };
    }
  }

  private fromRow(row: ProfileRow, user: AuthUser | null): UserProfile {
    return {
      id: row.id,
      email: row.email ?? user?.email ?? '',
      username: row.username,
      fullName: clean(row.full_name),
      avatarUrl: row.avatar_url,
      city: row.city,
      bio: row.bio,
      createdAt: row.created_at
    };
  }

  /** Perfil provisional a partir de la sesión: sin inventar nombres (el email cuenta como identificador). */
  private fromAuth(user: AuthUser): UserProfile {
    return {
      id: user.id,
      email: user.email,
      username: null,
      fullName: clean(user.providerName),
      avatarUrl: user.googleAvatarUrl ?? null,
      city: null,
      bio: null,
      createdAt: null
    };
  }

  private readLocal(user: AuthUser): UserProfile {
    try {
      const raw = localStorage.getItem(LOCAL_KEY + user.id);
      if (raw) {
        const v = JSON.parse(raw) as Partial<UserProfile>;
        if (v && v.id === user.id) return { ...this.fromAuth(user), ...v };
      }
    } catch {
      // Se usa el perfil derivado de la sesión.
    }
    return this.fromAuth(user);
  }
}
