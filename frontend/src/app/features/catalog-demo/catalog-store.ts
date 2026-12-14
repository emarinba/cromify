import { Injectable, signal } from '@angular/core';
import { fetchAll } from '../../core/supabase/fetch-all';
import { supabase } from '../../core/supabase/supabase.client';
import { DemoAlbum, demoAlbums } from './demo-albums';
import { DemoAlbumContent, DemoSection, DemoSticker, getDemoAlbumContent } from './demo-stickers';

export type CatalogStatus = 'loading' | 'ready' | 'error';

interface AlbumRow {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly kind: string;
  readonly cover_url: string | null;
  readonly publisher?: string | null;
  readonly season_year?: string | null;
  readonly description?: string | null;
}

interface SectionRow {
  readonly id: string;
  readonly album_id: string;
  readonly parent_section_id: string | null;
  readonly title: string;
  readonly sort_order: number;
}

interface StickerRow {
  readonly id: string;
  readonly album_id: string;
  readonly section_id: string | null;
  readonly code: string;
  readonly name: string | null;
  readonly image_url: string | null;
  readonly sort_order: number;
}

const EMPTY_CONTENT: DemoAlbumContent = { sections: [], stickers: [] };

/**
 * Catálogo público. Con Supabase lee los álbumes publicados, sus secciones y sus cromos; sin Supabase
 * (`supabase === null`) sirve los álbumes de demostración. Las pantallas consumen el mismo modelo en ambos casos.
 */
@Injectable({ providedIn: 'root' })
export class CatalogStore {
  private readonly albumState = signal<readonly DemoAlbum[]>(supabase ? [] : demoAlbums);
  private readonly contentState = signal<ReadonlyMap<string, DemoAlbumContent>>(new Map());
  private readonly statusState = signal<CatalogStatus>(supabase ? 'loading' : 'ready');
  private stickerAlbum: ReadonlyMap<string, string> = new Map();

  readonly albums = this.albumState.asReadonly();
  /** `live` = datos de Supabase; `demo` = Supabase sin configurar (álbumes de demostración). */
  readonly source: 'live' | 'demo' = supabase ? 'live' : 'demo';
  readonly status = this.statusState.asReadonly();

  /** Se resuelve (nunca rechaza) cuando termina la carga en curso. */
  loaded: Promise<void> = Promise.resolve();

  constructor() {
    if (supabase) this.loaded = this.load();
  }

  /** Reintenta la carga tras un error. */
  reload(): void {
    if (!supabase || this.statusState() === 'loading') return;
    this.loaded = this.load();
  }

  albumById(id: string | null | undefined): DemoAlbum | undefined {
    return id ? this.albumState().find((album) => album.id === id) : undefined;
  }

  /** Contenido de un álbum. Es reactivo: leerlo dentro de un `computed` lo actualiza al llegar los datos. */
  contentFor(albumId: string): DemoAlbumContent {
    if (!supabase) return getDemoAlbumContent(albumId);
    return this.contentState().get(albumId) ?? EMPTY_CONTENT;
  }

  /** Álbum al que pertenece un cromo (necesario para guardar `user_stickers.album_id`). */
  albumIdOfSticker(stickerId: string): string | null {
    if (!supabase) {
      const index = stickerId.indexOf(':st:');
      return index > 0 ? stickerId.slice(0, index) : null;
    }
    return this.stickerAlbum.get(stickerId) ?? null;
  }

  private async load(): Promise<void> {
    const client = supabase;
    if (!client) return;
    this.statusState.set('loading');
    try {
      const [albumRows, sectionRows, stickerRows] = await Promise.all([
        fetchAll((from, to) =>
          client
            .from('albums')
            .select('id,title,category,kind,cover_url,publisher,season_year,description')
            .eq('published', true)
            .order('title')
            .order('id')
            .range(from, to)
        ),
        fetchAll((from, to) =>
          client
            .from('album_sections')
            .select('id,album_id,parent_section_id,title,sort_order')
            .order('sort_order')
            .order('id')
            .range(from, to)
        ),
        fetchAll((from, to) =>
          client
            .from('stickers')
            .select('id,album_id,section_id,code,name,image_url,sort_order')
            .order('sort_order')
            .order('id')
            .range(from, to)
        )
      ]);

      const albums = (albumRows as AlbumRow[]).map<DemoAlbum>((row) => ({
        id: row.id,
        title: row.title,
        category: row.category,
        kind: row.kind,
        ...(row.cover_url ? { coverUrl: row.cover_url } : {}),
        ...(row.publisher?.trim() ? { publisher: row.publisher.trim() } : {}),
        ...(row.season_year?.trim() ? { seasonYear: row.season_year.trim() } : {}),
        ...(row.description?.trim() ? { description: row.description.trim() } : {})
      }));
      const published = new Set(albums.map((album) => album.id));

      const sections = new Map<string, DemoSection[]>();
      for (const row of sectionRows as SectionRow[]) {
        if (!published.has(row.album_id)) continue;
        const list = sections.get(row.album_id) ?? [];
        list.push({ id: row.id, parentId: row.parent_section_id, sortOrder: row.sort_order, code: null, title: row.title });
        sections.set(row.album_id, list);
      }

      const stickers = new Map<string, DemoSticker[]>();
      const owners = new Map<string, string>();
      for (const row of stickerRows as StickerRow[]) {
        if (!published.has(row.album_id)) continue;
        const list = stickers.get(row.album_id) ?? [];
        list.push({
          id: row.id,
          parentId: row.section_id,
          sortOrder: row.sort_order,
          visibleCode: row.code,
          title: row.name?.trim() || row.code,
          ...(row.image_url ? { photoUrl: row.image_url } : {})
        });
        stickers.set(row.album_id, list);
        owners.set(row.id, row.album_id);
      }

      const contents = new Map<string, DemoAlbumContent>();
      for (const album of albums) {
        contents.set(album.id, { sections: sections.get(album.id) ?? [], stickers: stickers.get(album.id) ?? [] });
      }

      this.stickerAlbum = owners;
      this.contentState.set(contents);
      this.albumState.set(albums);
      this.statusState.set('ready');
    } catch {
      this.statusState.set('error');
    }
  }
}
