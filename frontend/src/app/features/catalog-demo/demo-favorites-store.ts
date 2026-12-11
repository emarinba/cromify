import { Injectable, signal } from '@angular/core';

/**
 * Álbumes favoritos de demostración, solo en memoria mientras la aplicación siga abierta.
 * Es independiente de Mi espacio (álbumes incorporados), de las cantidades y de las preferencias de privacidad.
 */
@Injectable({ providedIn: 'root' })
export class DemoFavoritesStore {
  private readonly state = signal<ReadonlySet<string>>(new Set());
  readonly favoriteAlbumIds = this.state.asReadonly();

  toggle(albumId: string): void {
    this.state.update((current) => {
      const next = new Set(current);
      if (!next.delete(albumId)) next.add(albumId);
      return next;
    });
  }
}
