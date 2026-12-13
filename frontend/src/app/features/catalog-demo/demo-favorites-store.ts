import { Injectable, inject, signal } from '@angular/core';
import { AuthSessionService } from '../../core/auth/auth-session.service';
import { fetchAll } from '../../core/supabase/fetch-all';
import { supabase } from '../../core/supabase/supabase.client';

/**
 * Álbumes favoritos. Con Supabase se leen y guardan en `user_favorites` (actualización optimista: la señal
 * cambia al instante y la escritura va después; si falla, se deshace). Sin Supabase viven solo en memoria.
 * Es independiente de Mi espacio (álbumes incorporados), de las cantidades y de las preferencias de privacidad.
 */
@Injectable({ providedIn: 'root' })
export class DemoFavoritesStore {
  private readonly auth = inject(AuthSessionService);
  private readonly state = signal<ReadonlySet<string>>(new Set());
  readonly favoriteAlbumIds = this.state.asReadonly();

  /** `true` mientras llega la primera lectura de los favoritos del usuario. */
  private readonly loadingState = signal(false);
  readonly loading = this.loadingState.asReadonly();

  /** Se resuelve (nunca rechaza) cuando termina la carga en curso. */
  loaded: Promise<void> = Promise.resolve();

  private userId: string | null = null;
  private queue: Promise<void> = Promise.resolve();

  constructor() {
    if (!supabase) return;
    this.switchUser(this.auth.currentUser()?.id ?? null);
    this.auth.onUserChange((user) => this.switchUser(user?.id ?? null));
  }

  toggle(albumId: string): void {
    const adding = !this.state().has(albumId);
    this.apply(albumId, adding);
    this.persist(albumId, adding);
  }

  private apply(albumId: string, favorite: boolean): void {
    this.state.update((current) => {
      if (current.has(albumId) === favorite) return current;
      const next = new Set(current);
      if (favorite) next.add(albumId);
      else next.delete(albumId);
      return next;
    });
  }

  private persist(albumId: string, favorite: boolean): void {
    const client = supabase;
    const user = this.userId;
    if (!client || !user) return;
    this.queue = this.queue.then(async () => {
      if (this.userId !== user) return;
      try {
        const { error } = favorite
          ? await client.from('user_favorites').upsert({ user_id: user, album_id: albumId }, { onConflict: 'user_id,album_id' })
          : await client.from('user_favorites').delete().eq('user_id', user).eq('album_id', albumId);
        if (error) throw new Error(error.message);
      } catch {
        if (this.userId === user) this.apply(albumId, !favorite);
      }
    });
  }

  private switchUser(userId: string | null): void {
    this.userId = userId;
    this.state.set(new Set());
    if (!userId) {
      this.loadingState.set(false);
      this.loaded = Promise.resolve();
      return;
    }
    this.loadingState.set(true);
    this.loaded = this.load(userId);
  }

  private async load(userId: string): Promise<void> {
    const client = supabase;
    if (!client) return;
    try {
      const rows = (await fetchAll((from, to) =>
        client
          .from('user_favorites')
          .select('album_id')
          .eq('user_id', userId)
          .order('album_id')
          .range(from, to)
      )) as { album_id: string }[];
      if (this.userId === userId) this.state.set(new Set(rows.map((row) => row.album_id)));
    } catch {
      // Sin lectura: se muestra la lista vacía; la siguiente carga de sesión la recupera.
    } finally {
      if (this.userId === userId) this.loadingState.set(false);
    }
  }
}
