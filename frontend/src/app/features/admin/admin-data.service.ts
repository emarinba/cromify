import { Injectable } from '@angular/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { UserRole, parseUserRole } from '../../core/auth/auth-session.service';
import { AlbumExport, IoAlbumMeta, IoSticker, ParsedImport } from './album-io';
import { environment } from '../../../environments/environment';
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
  readonly createdAt: string | null;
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
}

export interface AdminSection {
  readonly id: string;
  readonly title: string;
  readonly sortOrder: number;
}

export interface AdminSticker {
  readonly id: string;
  readonly sectionId: string | null;
  readonly code: string;
  readonly name: string;
  readonly variant: string;
  readonly imageUrl: string | null;
  readonly sortOrder: number;
}

export interface StickerPatch {
  readonly code?: string;
  readonly name?: string;
  readonly variant?: string;
  readonly imageUrl?: string | null;
}

export interface ImportSummary {
  readonly metaUpdated: boolean;
  readonly sectionsCreated: number;
  readonly stickersCreated: number;
  readonly stickersSkipped: number;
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

export interface AlbumDeletionImpact {
  readonly stickersCount: number;
  readonly userAlbumsCount: number;
}

export interface AlbumDeletionResult {
  readonly filesRemoved: number;
  /** Ficheros que no se pudieron borrar de Storage (el álbum sí se eliminó). */
  readonly filesFailed: number;
}

export type Outcome<T = void> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string };

const ALBUM_COLUMNS = 'id,slug,title,category,kind,cover_url,published,publisher,season_year,description,created_at';
const BUCKET = 'album-assets';
const COVERS_BUCKET = 'album-covers';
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
  readonly created_at?: string | null;
}

interface StickerRow {
  readonly id: string;
  readonly section_id: string | null;
  readonly code: string;
  readonly name: string | null;
  readonly variant: string | null;
  readonly image_url: string | null;
  readonly sort_order: number;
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
      const { data, error } = await client.from('albums').insert({ ...fields, slug, published: false }).select('id').single();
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

  /* -------- Publicación explícita -------- */

  async countContent(albumId: string): Promise<Outcome<{ sections: number; stickers: number }>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    try {
      const [s, c] = await Promise.all([
        client.from('album_sections').select('id', { count: 'exact', head: true }).eq('album_id', albumId),
        client.from('stickers').select('id', { count: 'exact', head: true }).eq('album_id', albumId)
      ]);
      if (s.error || c.error) return { ok: false, error: 'No hemos podido contar el contenido del álbum.' };
      return { ok: true, value: { sections: s.count ?? 0, stickers: c.count ?? 0 } };
    } catch {
      return { ok: false, error: 'No hemos podido contar el contenido del álbum.' };
    }
  }

  /** Única vía para publicar o despublicar. */
  async setPublished(albumId: string, published: boolean): Promise<Outcome<boolean>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    try {
      const { data, error } = await client.from('albums').update({ published }).eq('id', albumId).select('id,published').maybeSingle();
      if (error) return { ok: false, error: this.describe(error.message) };
      if (!data) return { ok: false, error: 'No se aplicó el cambio: sin permisos o el álbum ya no existe.' };
      return { ok: true, value: (data as { published: boolean }).published };
    } catch {
      return { ok: false, error: 'No hemos podido cambiar el estado. Revisa tu conexión.' };
    }
  }

  /* -------- Storage -------- */

  /** Sube una imagen a `album-assets` y devuelve su URL pública. */
  async uploadImage(albumId: string, file: File, kind: 'cover' | 'sticker'): Promise<Outcome<string>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    const types: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
    const ext = types[file.type];
    if (!ext) return { ok: false, error: 'Formato no admitido. Usa JPG, PNG, WebP o GIF.' };
    if (file.size > 5 * 1024 * 1024) return { ok: false, error: 'La imagen supera los 5 MB.' };
    const path = `${albumId}/${kind}-${crypto.randomUUID()}.${ext}`;
    try {
      const { error } = await client.storage.from('album-assets').upload(path, file, { contentType: file.type, cacheControl: '31536000' });
      if (error) return { ok: false, error: 'No hemos podido subir la imagen (¿existe el bucket album-assets y la migración 003?).' };
      return { ok: true, value: client.storage.from('album-assets').getPublicUrl(path).data.publicUrl };
    } catch {
      return { ok: false, error: 'No hemos podido subir la imagen. Revisa tu conexión.' };
    }
  }

  /** Sube la portada (ya redimensionada en el cliente) al bucket público `album-covers` y devuelve su URL pública. */
  async uploadCoverBlob(albumId: string | null, blob: Blob): Promise<Outcome<string>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
    const path = `${albumId ?? 'new'}/cover-${crypto.randomUUID()}.${ext}`;
    try {
      const { error } = await client.storage.from(COVERS_BUCKET).upload(path, blob, { contentType: blob.type || 'image/jpeg', cacheControl: '31536000' });
      if (error) return { ok: false, error: 'No hemos podido subir la portada (¿está aplicada la migración 010_album_covers_storage.sql?).' };
      return { ok: true, value: client.storage.from(COVERS_BUCKET).getPublicUrl(path).data.publicUrl };
    } catch {
      return { ok: false, error: 'No hemos podido subir la portada. Revisa tu conexión.' };
    }
  }

  /** Hasta 4 candidatas de portada (Edge Function `generate-album-ai`, acción `search_cover`). */
  searchCover(input: { title: string; publisher: string; seasonYear: string }): Promise<Outcome<{ candidates: { imageUrl: string; thumbnailUrl: string; source: string; pageUrl: string }[] }>> {
    return this.callAlbumFunction({ action: 'search_cover', ...input });
  }

  /** El servidor descarga la imagen y la guarda en `album-covers`; devuelve la URL pública propia. */
  async importCover(albumId: string | null, url: string, pageUrl: string): Promise<Outcome<string>> {
    const r = await this.callAlbumFunction<{ url: string }>({ action: 'import_cover', albumId, url, pageUrl });
    return r.ok ? { ok: true, value: r.value.url } : r;
  }

  /** Sube una imagen con nombre determinista (`<albumId>/<name>.<ext>`, sobrescribe) y devuelve ruta y URL pública. */
  async uploadNamedImage(albumId: string, name: string, file: File): Promise<Outcome<{ path: string; url: string }>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    const byExt: Record<string, { type: string; ext: string }> = {
      jpg: { type: 'image/jpeg', ext: 'jpg' },
      jpeg: { type: 'image/jpeg', ext: 'jpg' },
      png: { type: 'image/png', ext: 'png' },
      webp: { type: 'image/webp', ext: 'webp' },
      gif: { type: 'image/gif', ext: 'gif' }
    };
    const fromExt = byExt[file.name.split('.').pop()?.toLowerCase() ?? ''];
    const kind = fromExt ?? Object.values(byExt).find((k) => k.type === file.type);
    if (!kind) return { ok: false, error: 'Formato no admitido.' };
    if (file.size > 5 * 1024 * 1024) return { ok: false, error: 'La imagen supera los 5 MB.' };
    const path = `${albumId}/${name}.${kind.ext}`;
    try {
      const { error } = await client.storage.from('album-assets').upload(path, file, { contentType: kind.type, cacheControl: '31536000', upsert: true });
      if (error) return { ok: false, error: 'No hemos podido subir la imagen.' };
      return { ok: true, value: { path, url: client.storage.from('album-assets').getPublicUrl(path).data.publicUrl } };
    } catch {
      return { ok: false, error: 'No hemos podido subir la imagen. Revisa tu conexión.' };
    }
  }

  /* -------- Eliminación completa -------- */

  /** Cromos del álbum y usuarios distintos que lo tienen en su colección (RPC SECURITY DEFINER: la RLS oculta los datos ajenos). */
  async getAlbumDeletionImpact(albumId: string): Promise<Outcome<AlbumDeletionImpact>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    try {
      const { data, error } = await client.rpc('admin_album_deletion_impact', { p_album_id: albumId });
      if (error) {
        const missing = error.code === 'PGRST202' || /could not find the function/i.test(error.message);
        return { ok: false, error: missing ? 'Falta aplicar la migración 004_admin_album_delete_cascade.sql en Supabase.' : this.describe(error.message, error.code) };
      }
      const row = (Array.isArray(data) ? data[0] : data) as { stickers_count?: number | string; user_albums_count?: number | string } | null;
      return { ok: true, value: { stickersCount: Number(row?.stickers_count ?? 0), userAlbumsCount: Number(row?.user_albums_count ?? 0) } };
    } catch {
      return { ok: false, error: 'No hemos podido calcular el impacto de la eliminación.' };
    }
  }

  /**
   * Elimina un álbum DESPUBLICADO con todo lo asociado: registros (secciones, cromos, colecciones y progreso de usuarios,
   * por cascada de FK) y ficheros de Storage (portada y fotos de cromos). Primero se borra la base de datos y después
   * los ficheros: si la BD falla no se pierden imágenes de un álbum que sigue existiendo.
   */
  async deleteAlbumCompletely(albumId: string): Promise<Outcome<AlbumDeletionResult>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    try {
      const { data: album, error: albumErr } = await client.from('albums').select('id,cover_url,published').eq('id', albumId).maybeSingle();
      if (albumErr) return { ok: false, error: this.describe(albumErr.message, albumErr.code) };
      if (!album) return { ok: false, error: 'El álbum no existe o ya fue eliminado.' };
      const row = album as { cover_url: string | null; published: boolean };
      if (row.published === true) return { ok: false, error: 'El álbum está publicado: despublícalo antes de eliminarlo.' };

      // Rutas de Storage conocidas (portada + fotos de cromos) y huérfanas bajo la carpeta del álbum.
      const urls = [row.cover_url];
      const stickers = await fetchAll((from, to) => client.from('stickers').select('id,image_url').eq('album_id', albumId).not('image_url', 'is', null).order('id').range(from, to));
      for (const s of stickers as { image_url: string | null }[]) urls.push(s.image_url);
      const byBucket = new Map<string, Set<string>>();
      for (const u of urls) {
        const ref = this.storageRef(u);
        if (!ref) continue;
        if (!byBucket.has(ref.bucket)) byBucket.set(ref.bucket, new Set());
        byBucket.get(ref.bucket)?.add(ref.path);
      }
      const folder = byBucket.get(BUCKET) ?? new Set<string>();
      for (const p of await this.listFolder(client, BUCKET, `${albumId}`)) folder.add(p);
      for (const p of await this.listFolder(client, BUCKET, `${albumId}/stickers`)) folder.add(p);
      byBucket.set(BUCKET, folder);
      // Portadas (incluidas las que se sustituyeron y quedaron huérfanas).
      const covers = byBucket.get(COVERS_BUCKET) ?? new Set<string>();
      for (const p of await this.listFolder(client, COVERS_BUCKET, `${albumId}`)) covers.add(p);
      byBucket.set(COVERS_BUCKET, covers);

      // Álbum: secciones, cromos, user_albums, user_stickers y favoritos caen por ON DELETE CASCADE (migración 004).
      const { data: deleted, error: delErr } = await client.from('albums').delete().eq('id', albumId).select('id');
      if (delErr) {
        if (delErr.code === '23503') return { ok: false, error: 'La base de datos aún no borra en cascada. Aplica la migración 004_admin_album_delete_cascade.sql en Supabase.' };
        return { ok: false, error: this.describe(delErr.message, delErr.code) };
      }
      if (!deleted || deleted.length === 0) return { ok: false, error: 'No se eliminó el álbum: sin permisos o ya no existe.' };

      let removed = 0;
      let failed = 0;
      for (const [bucket, paths] of byBucket) {
        const all = [...paths];
        for (let i = 0; i < all.length; i += 100) {
          const batch = all.slice(i, i + 100);
          try {
            const { data, error } = await client.storage.from(bucket).remove(batch);
            if (error) failed += batch.length;
            else removed += data?.length ?? 0; // un fichero ya inexistente simplemente no aparece
          } catch {
            failed += batch.length;
          }
        }
      }
      return { ok: true, value: { filesRemoved: removed, filesFailed: failed } };
    } catch {
      return { ok: false, error: 'No hemos podido eliminar el álbum. Revisa tu conexión.' };
    }
  }

  /** `bucket` y ruta de una URL pública de Storage de ESTE proyecto; null para URLs externas. */
  private storageRef(url: string | null): { bucket: string; path: string } | null {
    if (!url) return null;
    try {
      const u = new URL(url);
      if (u.origin !== new URL(environment.supabaseUrl.trim()).origin) return null;
      const m = u.pathname.match(/^\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/);
      return m ? { bucket: decodeURIComponent(m[1]), path: decodeURIComponent(m[2]) } : null;
    } catch {
      return null;
    }
  }

  /** Ficheros (no subcarpetas) directamente bajo un prefijo de un bucket; mejor esfuerzo. */
  private async listFolder(client: SupabaseClient, bucket: string, prefix: string): Promise<string[]> {
    const out: string[] = [];
    try {
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await client.storage.from(bucket).list(prefix, { limit: 1000, offset });
        if (error || !data || data.length === 0) break;
        for (const f of data) if (f.id) out.push(`${prefix}/${f.name}`);
        if (data.length < 1000) break;
      }
    } catch {
      /* mejor esfuerzo */
    }
    return out;
  }

  /** Deshace un alta a medias: borra el álbum (cascada a secciones y cromos) y los ficheros subidos. */
  async discardAlbum(albumId: string, paths: readonly string[]): Promise<void> {
    const client = supabase;
    if (!client) return;
    try {
      await client.from('albums').delete().eq('id', albumId);
      for (let i = 0; i < paths.length; i += 100) await client.storage.from('album-assets').remove(paths.slice(i, i + 100));
    } catch {
      /* mejor esfuerzo */
    }
  }

  /** Llama a la Edge Function `generate-album-ai` con el JWT de la sesión. */
  async callAlbumFunction<T>(body: Record<string, unknown>): Promise<Outcome<T>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    try {
      const { data } = await client.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return { ok: false, error: 'Tu sesión ha caducado. Vuelve a iniciar sesión.' };
      const res = await fetch(`${environment.supabaseUrl.trim().replace(/\/+$/, '')}/functions/v1/generate-album-ai`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, apikey: environment.supabaseAnonKey.trim() },
        body: JSON.stringify(body)
      });
      let payload: unknown = null;
      try {
        payload = await res.json();
      } catch {
        payload = null;
      }
      if (res.ok) return { ok: true, value: payload as T };
      if (res.status === 404) return { ok: false, error: 'La Edge Function generate-album-ai no está desplegada.' };
      return { ok: false, error: (payload as { message?: string } | null)?.message ?? `La función respondió con error ${res.status}.` };
    } catch {
      return { ok: false, error: 'No se pudo contactar con la Edge Function.' };
    }
  }

  /* -------- Secciones -------- */

  async listSections(albumId: string): Promise<Outcome<readonly AdminSection[]>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    try {
      const rows = await fetchAll((from, to) =>
        client.from('album_sections').select('id,title,sort_order').eq('album_id', albumId).order('sort_order').order('id').range(from, to)
      );
      return { ok: true, value: (rows as { id: string; title: string; sort_order: number }[]).map((r) => ({ id: r.id, title: r.title, sortOrder: r.sort_order })) };
    } catch {
      return { ok: false, error: 'No hemos podido cargar las secciones.' };
    }
  }

  async addSection(albumId: string, title: string, sortOrder: number): Promise<Outcome<AdminSection>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    try {
      const { data, error } = await client.from('album_sections').insert({ album_id: albumId, title: title.trim(), sort_order: sortOrder }).select('id,title,sort_order').single();
      if (error || !data) return { ok: false, error: this.describe(error?.message ?? '') };
      const r = data as { id: string; title: string; sort_order: number };
      return { ok: true, value: { id: r.id, title: r.title, sortOrder: r.sort_order } };
    } catch {
      return { ok: false, error: 'No hemos podido crear la sección.' };
    }
  }

  async renameSection(id: string, title: string): Promise<Outcome> {
    return this.mutate((c) => c.from('album_sections').update({ title: title.trim() }).eq('id', id).select('id'));
  }

  async setSectionOrder(id: string, sortOrder: number): Promise<Outcome> {
    return this.mutate((c) => c.from('album_sections').update({ sort_order: sortOrder }).eq('id', id).select('id'));
  }

  /** Guarda un nuevo `sort_order` para varias secciones (solo las que cambian), en tandas pequeñas en paralelo. */
  async setSectionOrders(items: readonly { id: string; sortOrder: number }[]): Promise<Outcome> {
    return this.updateOrders('album_sections', items);
  }

  /** Guarda un nuevo `sort_order` para varios cromos (solo los que cambian), en tandas pequeñas en paralelo. */
  async setStickerOrders(items: readonly { id: string; sortOrder: number }[]): Promise<Outcome> {
    return this.updateOrders('stickers', items);
  }

  /** Cambia un cromo de sección (`null` = «Sin sección») y guarda el nuevo `sort_order` de los cromos afectados. */
  async moveStickerToSection(id: string, sectionId: string | null, orders: readonly { id: string; sortOrder: number }[]): Promise<Outcome> {
    const moved = await this.mutate((c) => c.from('stickers').update({ section_id: sectionId }).eq('id', id).select('id'));
    if (!moved.ok) return moved;
    return this.updateOrders('stickers', orders);
  }

  private async updateOrders(table: 'album_sections' | 'stickers', items: readonly { id: string; sortOrder: number }[]): Promise<Outcome> {
    const TANDA = 10;
    for (let i = 0; i < items.length; i += TANDA) {
      const results = await Promise.all(
        items.slice(i, i + TANDA).map((it) => this.mutate((c) => c.from(table).update({ sort_order: it.sortOrder }).eq('id', it.id).select('id')))
      );
      const failed = results.find((r) => !r.ok);
      if (failed) return failed;
    }
    return { ok: true, value: undefined };
  }

  /** Los cromos de la sección quedan «sin sección» (`ON DELETE SET NULL`). */
  async deleteSection(id: string): Promise<Outcome> {
    return this.mutate((c) => c.from('album_sections').delete().eq('id', id).select('id'));
  }

  /* -------- Cromos -------- */

  async listStickers(albumId: string): Promise<Outcome<readonly AdminSticker[]>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    try {
      const rows = await fetchAll((from, to) =>
        client.from('stickers').select('id,section_id,code,name,variant,image_url,sort_order').eq('album_id', albumId).order('sort_order').order('id').range(from, to)
      );
      return { ok: true, value: (rows as StickerRow[]).map((r) => this.mapSticker(r)) };
    } catch {
      return { ok: false, error: 'No hemos podido cargar los cromos.' };
    }
  }

  async addStickers(albumId: string, sectionId: string | null, items: readonly { code: string; name?: string }[], startOrder: number): Promise<Outcome<readonly AdminSticker[]>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    const created: AdminSticker[] = [];
    try {
      for (let i = 0; i < items.length; i += 500) {
        const chunk = items.slice(i, i + 500).map((item, j) => ({
          album_id: albumId,
          section_id: sectionId,
          code: item.code.trim(),
          name: item.name?.trim() || null,
          variant: 'normal',
          sort_order: startOrder + i + j
        }));
        const { data, error } = await client.from('stickers').insert(chunk).select('id,section_id,code,name,variant,image_url,sort_order');
        if (error) return { ok: false, error: this.describe(error.message, error.code) };
        created.push(...(data as StickerRow[]).map((r) => this.mapSticker(r)));
      }
      return { ok: true, value: created };
    } catch {
      return { ok: false, error: 'No hemos podido añadir los cromos.' };
    }
  }

  async updateSticker(id: string, patch: StickerPatch): Promise<Outcome> {
    const fields: Record<string, unknown> = {};
    if (patch.code !== undefined) fields['code'] = patch.code.trim();
    if (patch.name !== undefined) fields['name'] = patch.name.trim() || null;
    if (patch.variant !== undefined) fields['variant'] = patch.variant === 'normal' ? 'normal' : patch.variant;
    if (patch.imageUrl !== undefined) fields['image_url'] = patch.imageUrl?.trim() || null;
    return this.mutate((c) => c.from('stickers').update(fields).eq('id', id).select('id'));
  }

  /** Asigna sección a muchos cromos en lotes de 200 (evita URLs enormes en el `IN`). */
  async moveStickers(ids: readonly string[], sectionId: string | null): Promise<Outcome> {
    return this.updateInBatches(ids, { section_id: sectionId });
  }

  /** Asigna variante/rareza a muchos cromos en lotes de 200. */
  async setStickersVariant(ids: readonly string[], variant: string): Promise<Outcome> {
    return this.updateInBatches(ids, { variant });
  }

  private async updateInBatches(ids: readonly string[], fields: Record<string, unknown>): Promise<Outcome> {
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = ids.slice(i, i + 200);
      const r = await this.mutate((c) => c.from('stickers').update(fields).in('id', chunk).select('id'));
      if (!r.ok) return r;
    }
    return { ok: true, value: undefined };
  }

  async deleteStickers(ids: readonly string[]): Promise<Outcome> {
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = ids.slice(i, i + 200);
      const r = await this.mutate((c) => c.from('stickers').delete().in('id', chunk).select('id'));
      if (!r.ok) return r;
    }
    return { ok: true, value: undefined };
  }

  /* -------- Exportar / importar -------- */

  async exportAlbum(albumId: string): Promise<Outcome<AlbumExport>> {
    const [album, sections, stickers] = await Promise.all([this.getAlbum(albumId), this.listSections(albumId), this.listStickers(albumId)]);
    if (!album.ok) return album;
    if (!album.value) return { ok: false, error: 'No se ha encontrado el álbum.' };
    if (!sections.ok) return sections;
    if (!stickers.ok) return stickers;
    const titles = new Map(sections.value.map((s) => [s.id, s.title]));
    const a = album.value;
    return {
      ok: true,
      value: {
        album: { title: a.title, publisher: a.publisher ?? '', seasonYear: a.seasonYear ?? '', category: a.category, kind: a.kind, description: a.description ?? '', coverUrl: a.coverUrl ?? '' },
        sections: sections.value.map((s) => ({ title: s.title, sortOrder: s.sortOrder })),
        stickers: stickers.value.map<IoSticker>((s) => ({ section: (s.sectionId && titles.get(s.sectionId)) || '', code: s.code, name: s.name, variant: s.variant, imageUrl: s.imageUrl ?? '', sortOrder: s.sortOrder }))
      }
    };
  }

  /**
   * Aplica un import ya validado. Nunca toca `published`: un álbum publicado se rechaza antes de escribir nada,
   * y un borrador sigue siendo borrador. «replace» borra primero cromos y secciones del borrador.
   */
  async importInto(albumId: string, parsed: ParsedImport, mode: 'add' | 'replace', updateMeta = false): Promise<Outcome<ImportSummary>> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    if (parsed.errors.length > 0) return { ok: false, error: 'Corrige los errores del fichero antes de importar.' };
    try {
      const { data: album, error: albumError } = await client.from('albums').select('published').eq('id', albumId).maybeSingle();
      if (albumError || !album) return { ok: false, error: 'No hemos podido comprobar el estado del álbum.' };
      // Solo `true` estricto cuenta como publicado (un borrador nuevo nunca debe bloquearse).
      if ((album as { published: unknown }).published === true) return { ok: false, error: 'Pasa el álbum a borrador antes de importar.' };

      if (mode === 'replace') {
        const delStickers = await client.from('stickers').delete().eq('album_id', albumId);
        if (delStickers.error) return { ok: false, error: this.describe(delStickers.error.message) };
        const delSections = await client.from('album_sections').delete().eq('album_id', albumId);
        if (delSections.error) return { ok: false, error: this.describe(delSections.error.message) };
      }

      const existingSections = await this.listSections(albumId);
      const existingStickers = await this.listStickers(albumId);
      if (!existingSections.ok) return existingSections;
      if (!existingStickers.ok) return existingStickers;
      const key = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
      const sectionIds = new Map(existingSections.value.map((s) => [key(s.title), s.id]));
      const maxSection = existingSections.value.reduce((m, s) => Math.max(m, s.sortOrder), 0);

      const newSections = parsed.sections.filter((s) => !sectionIds.has(key(s.title)));
      if (newSections.length > 0) {
        const { data, error } = await client
          .from('album_sections')
          .insert(newSections.map((s, i) => ({ album_id: albumId, title: s.title, sort_order: maxSection + (mode === 'replace' ? s.sortOrder : i + 1) })))
          .select('id,title');
        if (error) return { ok: false, error: this.describe(error.message) };
        for (const row of data as { id: string; title: string }[]) sectionIds.set(key(row.title), row.id);
      }

      const knownCodes = new Set(existingStickers.value.map((s) => s.code));
      const maxSticker = existingStickers.value.reduce((m, s) => Math.max(m, s.sortOrder), 0);
      const fresh = parsed.stickers.filter((s) => !knownCodes.has(s.code));
      for (let i = 0; i < fresh.length; i += 500) {
        const rows = fresh.slice(i, i + 500).map((s, j) => ({
          album_id: albumId,
          section_id: s.section ? (sectionIds.get(key(s.section)) ?? null) : null,
          code: s.code,
          name: s.name || null,
          variant: s.variant || 'normal',
          image_url: s.imageUrl || null,
          sort_order: maxSticker + i + j + 1
        }));
        const { error } = await client.from('stickers').insert(rows);
        if (error) return { ok: false, error: this.describe(error.message, error.code) };
      }
      let metaUpdated = false;
      if (updateMeta) {
        const m: Partial<IoAlbumMeta> = parsed.album;
        const fields: Record<string, string> = {};
        if (m.title) fields['title'] = m.title;
        if (m.publisher) fields['publisher'] = m.publisher;
        if (m.seasonYear) fields['season_year'] = m.seasonYear;
        if (m.description) fields['description'] = m.description;
        if (m.coverUrl && /^https?:\/\/\S+$/i.test(m.coverUrl)) fields['cover_url'] = m.coverUrl;
        if (Object.keys(fields).length > 0) {
          const { error } = await client.from('albums').update(fields).eq('id', albumId);
          if (error) return { ok: false, error: this.describe(error.message) };
          metaUpdated = true;
        }
      }
      return { ok: true, value: { metaUpdated, sectionsCreated: newSections.length, stickersCreated: fresh.length, stickersSkipped: parsed.stickers.length - fresh.length } };
    } catch {
      return { ok: false, error: 'La importación se interrumpió. Revisa el estado del álbum y reintenta.' };
    }
  }

  /**
   * Alta completa en un paso: crea el álbum como borrador y le añade secciones y cromos.
   * Si el contenido falla, se borra el álbum recién creado para no dejar borradores a medias.
   */
  async createFromImport(draft: AlbumDraft, parsed: ParsedImport): Promise<Outcome<{ id: string; summary: ImportSummary }>> {
    const created = await this.saveAlbum(draft);
    if (!created.ok) return created;
    const id = created.value;
    const imported = await this.importInto(id, parsed, 'add', false);
    if (!imported.ok) {
      const client = supabase;
      if (client) await client.from('albums').delete().eq('id', id);
      return { ok: false, error: `${imported.error} No se ha creado ningún álbum.` };
    }
    return { ok: true, value: { id, summary: imported.value } };
  }

  private async mutate(run: (client: SupabaseClient) => PromiseLike<{ data: unknown[] | null; error: { message: string; code?: string } | null }>): Promise<Outcome> {
    const client = supabase;
    if (!client) return { ok: false, error: NOT_CONFIGURED };
    try {
      const { data, error } = await run(client);
      if (error) return { ok: false, error: this.describe(error.message, error.code) };
      if (!data || data.length === 0) return { ok: false, error: 'No se aplicó el cambio: sin permisos o el elemento ya no existe.' };
      return { ok: true, value: undefined };
    } catch {
      return { ok: false, error: 'No hemos podido guardar el cambio. Revisa tu conexión.' };
    }
  }

  private mapSticker(r: StickerRow): AdminSticker {
    return { id: r.id, sectionId: r.section_id, code: r.code, name: r.name ?? '', variant: r.variant?.trim() || 'normal', imageUrl: r.image_url, sortOrder: r.sort_order };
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
      createdAt: row.created_at ?? null,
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

  private describe(message: string, code?: string): string {
    const m = message.toLowerCase();
    if (code === '23505') return 'Ya existe un cromo con ese código en este álbum.';
    if (m.includes('row-level security') || m.includes('permission denied') || m.includes('superadmin')) {
      return 'No tienes permisos para realizar esta acción.';
    }
    if (m.includes('column') && m.includes('does not exist')) {
      return 'Falta aplicar la migración 002_admin_roles_phase1.sql en Supabase.';
    }
    return 'No hemos podido completar la operación. Inténtalo de nuevo.';
  }
}
