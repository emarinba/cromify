import { Injectable } from '@angular/core';
import { UserRole, parseUserRole } from '../../core/auth/auth-session.service';
import { fetchAll } from '../../core/supabase/fetch-all';
import { supabase } from '../../core/supabase/supabase.client';

export interface AdminAlbum {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly category: string;
  readonly kind: string;
  readonly coverUrl: string | null;
  readonly published: boolean;
  readonly publisher: string | null;
  readonly seasonYear: string | null;
  readonly description: string | null;
  readonly sectionCount: number;
  readonly stickerCount: number;
}

export interface AlbumDraft {
  readonly title: string;
  readonly publisher: string;
  readonly seasonYear: string;
  readonly coverUrl: string;
  readonly description: string;
  readonly category: string;
  readonly kind: string;
  readonly published: boolean;
}

export interface AdminProfile {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly avatarUrl: string | null;
  readonly role: UserRole;
  readonly createdAt: string | null;
}

export interface AdminStats {
  readonly albums: number;
  readonly published: number;
  readonly stickers: number;
  /** Solo se rellenan para el superadmin (RLS de `profiles`). */
  readonly users: number | null;
  readonly admins: number | null;
}

export type Outcome<T = void> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string };

const ALBUM_COLUMNS = 'id,slug,title,category,kind,cover_url,published,publisher,season_year,description';
const NOT_CONFIGURED = 'Supabase no está configurado en este entorno.';

interface AlbumRow {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly category: string;
  readonly kind: string;
  readonly cover_url: string | null;
  readonly published: boolean;
  readonly publisher?: string | null;
  readonly season_year?: string | null;
  readonly description?: string | null;
}

interface ProfileRow {
  readonly id: string;
  readonly email: string | null;
  readonly full_name: string | null;
  readonly avatar_url: string | null;
  readonly role: string | null;
  readonly created_at: string | null;
}

/** Acceso a datos de la zona de administración. La seguridad real la imponen las políticas RLS de Supabase. */
@Injectable({ providedIn: 'root' })
export class AdminDataService {
  readonly available = supabase !== null;

  async loadStats(includeUsers: boolean): Promise<Outcome<AdminStats>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    const count = async (build: () => PromiseLike<{ count: number | null; error: { message: string } | null }>) => {
      const { count: total, error } = await build();
      if (error) throw new Error(error.message);
      return total ?? 0;
    };
    try {
      const [albums, published, stickers, users, admins] = await Promise.all([
        count(() => client.from('albums').select('id', { count: 'exact', head: true })),
        count(() => client.from('albums').select('id', { count: 'exact', head: true }).eq('published', true)),
        count(() => client.from('stickers').select('id', { count: 'exact', head: true })),
        includeUsers ? count(() => client.from('profiles').select('id', { count: 'exact', head: true })) : Promise.resolve(null),
        includeUsers
          ? count(() => client.from('profiles').select('id', { count: 'exact', head: true }).in('role', ['admin', 'superadmin']))
          : Promise.resolve(null)
      ]);
      return { ok: true, value: { albums, published, stickers, users, admins } };
    } catch {
      return { ok: false, error: 'No hemos podido cargar las métricas.' };
    }
  }

  async listAlbums(): Promise<Outcome<readonly AdminAlbum[]>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    try {
      const [albums, sections, stickers] = await Promise.all([
        fetchAll((from, to) => client.from('albums').select(ALBUM_COLUMNS).order('title').order('id').range(from, to)),
        fetchAll((from, to) => client.from('album_sections').select('id,album_id').order('id').range(from, to)),
        fetchAll((from, to) => client.from('stickers').select('id,album_id').order('id').range(from, to))
      ]);
      const tally = (rows: unknown[]) => {
        const map = new Map<string, number>();
        for (const row of rows as { album_id: string }[]) map.set(row.album_id, (map.get(row.album_id) ?? 0) + 1);
        return map;
      };
      const sectionCounts = tally(sections);
      const stickerCounts = tally(stickers);
      return {
        ok: true,
        value: (albums as AlbumRow[]).map((row) => this.mapAlbum(row, sectionCounts.get(row.id) ?? 0, stickerCounts.get(row.id) ?? 0))
      };
    } catch {
      return { ok: false, error: 'No hemos podido cargar los álbumes.' };
    }
  }

  async getAlbum(id: string): Promise<Outcome<AdminAlbum | null>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    try {
      const { data, error } = await client.from('albums').select(ALBUM_COLUMNS).eq('id', id).maybeSingle();
      if (error) return { ok: false, error: 'No hemos podido cargar el álbum.' };
      return { ok: true, value: data ? this.mapAlbum(data as AlbumRow, 0, 0) : null };
    } catch {
      return { ok: false, error: 'No hemos podido cargar el álbum.' };
    }
  }

  /** Crea (`id` ausente) o actualiza los metadatos de un álbum. Devuelve el id. */
  async saveAlbum(draft: AlbumDraft, id?: string): Promise<Outcome<string>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    const fields = {
      title: draft.title.trim(),
      category: draft.category,
      kind: draft.kind,
      cover_url: draft.coverUrl.trim() || null,
      published: draft.published,
      publisher: draft.publisher.trim() || null,
      season_year: draft.seasonYear.trim() || null,
      description: draft.description.trim() || null
    };
    try {
      if (id) {
        const { data, error } = await client.from('albums').update(fields).eq('id', id).select('id').maybeSingle();
        if (error) return { ok: false, error: this.describe(error.message) };
        if (!data) return { ok: false, error: 'No se guardó ningún cambio: sin permisos o el álbum ya no existe.' };
        return { ok: true, value: id };
      }
      // El slug es único: se añade un sufijo corto aleatorio para evitar colisiones entre títulos iguales.
      const slug = `${this.slugify(fields.title)}-${Math.random().toString(36).slice(2, 6)}`;
      const { data, error } = await client.from('albums').insert({ ...fields, slug }).select('id').single();
      if (error || !data) return { ok: false, error: this.describe(error?.message ?? '') };
      return { ok: true, value: (data as { id: string }).id };
    } catch {
      return { ok: false, error: 'No hemos podido guardar el álbum. Revisa tu conexión.' };
    }
  }

  async listProfiles(): Promise<Outcome<readonly AdminProfile[]>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    try {
      const rows = await fetchAll((from, to) =>
        client
          .from('profiles')
          .select('id,email,full_name,avatar_url,role,created_at')
          .order('created_at', { ascending: false })
          .order('id')
          .range(from, to)
      );
      return {
        ok: true,
        value: (rows as ProfileRow[]).map((row) => ({
          id: row.id,
          email: row.email ?? '',
          name: row.full_name?.trim() || (row.email ?? '').split('@')[0] || 'Sin nombre',
          avatarUrl: row.avatar_url,
          role: parseUserRole(row.role),
          createdAt: row.created_at
        }))
      };
    } catch {
      return { ok: false, error: 'No hemos podido cargar los usuarios.' };
    }
  }

  /** Solo `user` <-> `admin`. El trigger `guard_profile_role_change` lo vuelve a comprobar en la base de datos. */
  async setRole(userId: string, role: 'user' | 'admin'): Promise<Outcome<UserRole>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    try {
      const { data, error } = await client.from('profiles').update({ role }).eq('id', userId).select('id,role').maybeSingle();
      if (error) return { ok: false, error: this.describe(error.message) };
      if (!data) return { ok: false, error: 'No se aplicó el cambio: no tienes permisos para modificar este usuario.' };
      return { ok: true, value: parseUserRole((data as { role: unknown }).role) };
    } catch {
      return { ok: false, error: 'No hemos podido cambiar el rol. Revisa tu conexión.' };
    }
  }

  private mapAlbum(row: AlbumRow, sectionCount: number, stickerCount: number): AdminAlbum {
    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      category: row.category,
      kind: row.kind,
      coverUrl: row.cover_url,
      published: row.published,
      publisher: row.publisher ?? null,
      seasonYear: row.season_year ?? null,
      description: row.description ?? null,
      sectionCount,
      stickerCount
    };
  }

  private slugify(text: string): string {
    const base = text
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return base || 'album';
  }

  private describe(message: string): string {
    const m = message.toLowerCase();
    if (m.includes('row-level security') || m.includes('permission denied') || m.includes('superadmin')) {
      return 'No tienes permisos para realizar esta acción.';
    }
    if (m.includes('column') && m.includes('does not exist')) {
      return 'Falta aplicar la migración 002_admin_roles_phase1.sql en Supabase.';
    }
    return 'No hemos podido completar la operación. Inténtalo de nuevo.';
  }
}
