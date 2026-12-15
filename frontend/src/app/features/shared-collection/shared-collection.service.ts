import { Injectable, inject } from '@angular/core';
import { AuthSessionService } from '../../core/auth/auth-session.service';
import { supabase } from '../../core/supabase/supabase.client';
import { Album } from '../catalog/albums';
import { CatalogStore } from '../catalog/catalog-store';
import { CollectionStore } from '../catalog/collection-store';

export type ShareOutcome<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string };

/** Lo único que ve quien abre un enlace: el álbum y el estado de sus cromos. Nada del propietario. */
export interface SharedCollection {
  readonly album: Album;
  readonly ownedIds: ReadonlySet<string>;
  readonly extras: ReadonlyMap<string, number>;
  readonly obtainedIds: ReadonlySet<string>;
}

export const SHARE_CODE_PATTERN = /^[A-Za-z0-9]{8}$/;

const BASE62 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const LOCAL_KEY = 'kromly.share-codes.v1';

interface SharedRow {
  readonly album: {
    readonly id: string;
    readonly title: string;
    readonly category: string;
    readonly kind: string;
    readonly cover_url?: string | null;
    readonly publisher?: string | null;
    readonly season_year?: string | null;
    readonly description?: string | null;
  };
  readonly stickers: readonly { readonly sticker_id: string; readonly state: string; readonly extras: number }[];
}

/** 8 caracteres base62 con aleatoriedad criptográfica (descarta 248–255 para no sesgar el reparto). */
export function generateShareCode(): string {
  let code = '';
  while (code.length < 8) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      if (byte < 248 && code.length < 8) code += BASE62.charAt(byte % 62);
    }
  }
  return code;
}

/**
 * Enlaces públicos de solo lectura. Con Supabase, activar/revocar y leer pasan por funciones RPC
 * (`set_collection_sharing`, `get_shared_collection`); sin Supabase, el código se guarda en `localStorage`.
 */
@Injectable({ providedIn: 'root' })
export class SharedCollectionService {
  private readonly auth = inject(AuthSessionService);
  private readonly catalog = inject(CatalogStore);
  private readonly collection = inject(CollectionStore);

  /** URL pública completa de un código. */
  urlFor(code: string): string {
    return `${window.location.origin}/c/${code}`;
  }

  /** Código activo del álbum del usuario actual, o `null` si no se comparte. */
  async getShareCode(albumId: string): Promise<ShareOutcome<string | null>> {
    const client = supabase;
    if (!client) return { ok: true, value: this.readLocal()[albumId] ?? null };
    try {
      await this.auth.ready;
      const userId = this.auth.currentUser()?.id;
      if (!userId) return { ok: true, value: null };
      const { data, error } = await client
        .from('user_albums')
        .select('share_code')
        .eq('user_id', userId)
        .eq('album_id', albumId)
        .maybeSingle();
      if (error) return { ok: false, error: 'No hemos podido consultar el enlace. ¿Has aplicado la migración 008?' };
      const code = (data as { share_code: string | null } | null)?.share_code ?? null;
      return { ok: true, value: code };
    } catch {
      return { ok: false, error: 'No hemos podido consultar el enlace. Comprueba tu conexión.' };
    }
  }

  /** Activa (genera o conserva el código) o desactiva (revoca) el enlace. Devuelve el código activo o `null`. */
  async setSharing(albumId: string, enabled: boolean): Promise<ShareOutcome<string | null>> {
    const client = supabase;
    if (!client) {
      const map = { ...this.readLocal() };
      if (enabled) map[albumId] = map[albumId] ?? generateShareCode();
      else delete map[albumId];
      this.writeLocal(map);
      return { ok: true, value: map[albumId] ?? null };
    }
    try {
      const { data, error } = await client.rpc('set_collection_sharing', { p_album_id: albumId, p_enabled: enabled });
      if (error) {
        return {
          ok: false,
          error: enabled ? 'No hemos podido activar el enlace.' : 'No hemos podido desactivar el enlace.'
        };
      }
      return { ok: true, value: typeof data === 'string' ? data : null };
    } catch {
      return { ok: false, error: 'No hemos podido completar la acción. Comprueba tu conexión.' };
    }
  }

  /** Colección compartida por código; `null` si no existe o se ha dejado de compartir. */
  async fetchShared(code: string): Promise<ShareOutcome<SharedCollection | null>> {
    if (!SHARE_CODE_PATTERN.test(code)) return { ok: true, value: null };
    const client = supabase;
    if (!client) {
      try {
        return { ok: true, value: this.fetchLocal(code) };
      } catch {
        return { ok: false, error: 'No hemos podido cargar la colección.' };
      }
    }
    try {
      const { data, error } = await client.rpc('get_shared_collection', { p_code: code });
      if (error) return { ok: false, error: 'No hemos podido cargar la colección.' };
      if (!data) return { ok: true, value: null };
      return { ok: true, value: this.fromRow(data as SharedRow) };
    } catch {
      return { ok: false, error: 'No hemos podido cargar la colección. Comprueba tu conexión.' };
    }
  }

  private fromRow(row: SharedRow): SharedCollection {
    const owned = new Set<string>();
    const obtained = new Set<string>();
    const extras = new Map<string, number>();
    for (const item of row.stickers) {
      if (item.state === 'traded') {
        obtained.add(item.sticker_id);
        continue;
      }
      owned.add(item.sticker_id);
      if (item.state === 'duplicate' && item.extras > 0) extras.set(item.sticker_id, item.extras);
    }
    const a = row.album;
    return {
      album: {
        id: a.id,
        title: a.title,
        category: a.category,
        kind: a.kind,
        ...(a.cover_url ? { coverUrl: a.cover_url } : {}),
        ...(a.publisher?.trim() ? { publisher: a.publisher.trim() } : {}),
        ...(a.season_year?.trim() ? { seasonYear: a.season_year.trim() } : {}),
        ...(a.description?.trim() ? { description: a.description.trim() } : {})
      },
      ownedIds: owned,
      extras,
      obtainedIds: obtained
    };
  }

  /** Modo sin Supabase: reconstruye la vista con los datos locales del propio navegador. */
  private fetchLocal(code: string): SharedCollection | null {
    const albumId = Object.keys(this.readLocal()).find((id) => this.readLocal()[id] === code);
    const album = albumId ? this.catalog.albumById(albumId) : undefined;
    if (!albumId || !album) return null;
    const ids = new Set(this.catalog.contentFor(albumId).stickers.map((s) => s.id));
    const owned = new Set([...this.collection.ownedIds()].filter((id) => ids.has(id)));
    const obtained = new Set([...this.collection.obtainedIds()].filter((id) => ids.has(id)));
    const extras = new Map([...this.collection.extras()].filter(([id, n]) => ids.has(id) && n > 0));
    return { album, ownedIds: owned, extras, obtainedIds: obtained };
  }

  private readLocal(): Record<string, string> {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, string>) : {};
    } catch {
      return {};
    }
  }

  private writeLocal(map: Record<string, string>): void {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(map));
    } catch {
      /* sin almacenamiento disponible: el enlace local no se conserva */
    }
  }
}
