import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogStore } from '../catalog-demo/catalog-store';
import { demoCategories, demoCollectionKinds } from '../catalog-demo/demo-albums';
import { DemoFavoritesStore } from '../catalog-demo/demo-favorites-store';
import { AlbumCardComponent } from '../../shared/ui/album-card/album-card.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';

const labelOf = (list: readonly { id: string; label: string }[], id: string): string =>
  list.find((item) => item.id === id)?.label ?? '';

@Component({
  selector: 'app-favorites',
  standalone: true,
  imports: [RouterLink, AlbumCardComponent, EmptyStateComponent, SkeletonComponent],
  template: `
    <section aria-labelledby="favorites-heading">
      <header class="kr-page-header">
        <div>
          <h1 id="favorites-heading">Favoritos</h1>
          @if (!loading() && albums().length > 0) {
            <p class="kr-count">{{ albums().length === 1 ? '1 álbum' : albums().length + ' álbumes' }}</p>
          }
        </div>
      </header>

      @if (loading()) {
        <p class="kr-visually-hidden" role="status">Cargando tus favoritos</p>
        <div class="grid" aria-hidden="true">
          @for (n of placeholders; track n) {
            <app-skeleton />
          }
        </div>
      } @else if (albums().length === 0) {
        <app-empty-state
          title="Aún no tienes favoritos"
          description="Marca un álbum como favorito desde su ficha y lo tendrás aquí a mano."
        >
          <a class="kr-btn kr-btn--primary" routerLink="/catalogo">Explorar el catálogo</a>
        </app-empty-state>
      } @else {
        <ul class="grid">
          @for (album of albums(); track album.id; let i = $index) {
            <li>
              <app-album-card
                [albumId]="album.id"
                [title]="album.title"
                [caption]="album.caption"
                [coverUrl]="album.coverUrl"
                [priority]="i < 2"
              />
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: [
    `
      .grid {
        --cols: 2;
        --gap: var(--kr-space-4);
        display: grid;
        grid-template-columns: repeat(
          auto-fill,
          minmax(max(8.5rem, calc((100% - (var(--cols) - 1) * var(--gap)) / var(--cols))), 1fr)
        );
        gap: var(--kr-space-6) var(--gap);
        margin: 0;
        padding: 0;
        list-style: none;
      }

      @media (min-width: 30rem) {
        .grid {
          --cols: 3;
        }
      }

      @media (min-width: 48rem) {
        .grid {
          --gap: var(--kr-space-6);
          row-gap: var(--kr-space-8);
        }
      }

      @media (min-width: 56.25rem) {
        .grid {
          --cols: 4;
        }
      }

      @media (min-width: 85rem) {
        .grid {
          --cols: 5;
        }
      }
    `
  ]
})
export class FavoritesComponent {
  private readonly favorites = inject(DemoFavoritesStore);
  private readonly catalog = inject(CatalogStore);

  protected readonly placeholders = [1, 2, 3, 4];
  protected readonly loading = computed(() => this.catalog.status() === 'loading' || this.favorites.loading());

  protected readonly albums = computed(() => {
    const ids = this.favorites.favoriteAlbumIds();
    return this.catalog
      .albums()
      .filter((album) => ids.has(album.id))
      .map((album) => ({
        id: album.id,
        title: album.title,
        coverUrl: album.coverUrl,
        caption: [labelOf(demoCategories, album.category), labelOf(demoCollectionKinds, album.kind)].filter(Boolean).join(' · ')
      }));
  });
}
