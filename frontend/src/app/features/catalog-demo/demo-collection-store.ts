import { Injectable, signal } from '@angular/core';

/**
 * Cantidades personales de demostración, compartidas entre pantallas mientras la aplicación siga abierta.
 * Solo vive en memoria: no hay persistencia. Las claves son ids de cromo, únicos entre álbumes.
 * Es el punto que más adelante sustituirá el acceso a datos reales.
 */
@Injectable({ providedIn: 'root' })
export class DemoCollectionStore {
  private readonly state = signal<ReadonlyMap<string, number>>(new Map());
  readonly quantities = this.state.asReadonly();

  /** Álbumes incorporados a Mi espacio. Es independiente de las cantidades: retirar un álbum no las borra. */
  private readonly added = signal<ReadonlySet<string>>(new Set());
  readonly addedAlbumIds = this.added.asReadonly();

  /** Álbumes cuyos faltantes el usuario ha decidido compartir. Por defecto, ninguno. Independiente de las cantidades. */
  private readonly sharing = signal<ReadonlySet<string>>(new Set());
  readonly sharingAlbumIds = this.sharing.asReadonly();

  setSharingMissing(albumId: string, enabled: boolean): void {
    this.sharing.update((current) => {
      if (current.has(albumId) === enabled) return current;
      const next = new Set(current);
      if (enabled) {
        next.add(albumId);
      } else {
        next.delete(albumId);
      }
      return next;
    });
  }

  addAlbum(albumId: string): void {
    this.added.update((current) => {
      if (current.has(albumId)) return current;
      return new Set(current).add(albumId);
    });
  }

  removeAlbum(albumId: string): void {
    this.added.update((current) => {
      if (!current.has(albumId)) return current;
      const next = new Set(current);
      next.delete(albumId);
      return next;
    });
  }

  change(id: string, delta: 1 | -1): void {
    this.state.update((current) => {
      const next = new Map(current);
      const quantity = Math.max(0, (next.get(id) ?? 0) + delta);
      if (quantity === 0) {
        next.delete(id);
      } else {
        next.set(id, quantity);
      }
      return next;
    });
  }
}
