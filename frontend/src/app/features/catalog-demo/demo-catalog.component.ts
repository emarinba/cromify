import { Component, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoCoverComponent } from './demo-cover.component';
import { demoAlbums, demoCategories, demoCollectionKinds } from './demo-albums';
import { DemoCollectionStore } from './demo-collection-store';
import { DemoFavoritesStore } from './demo-favorites-store';
import { getDemoAlbumPages } from './demo-album-pages';
import { getDemoAlbumContent } from './demo-stickers';

type CatalogFilter = 'all' | 'matches';

interface AlbumCard {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly kind: string;
  readonly description: string;
  readonly stickerTotal: number;
  readonly hasSections: boolean;
  readonly hasPages: boolean;
}

const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/** Tarjetas construidas solo con los datos sintéticos disponibles. */
const cards: readonly AlbumCard[] = demoAlbums.map((album) => {
  const content = getDemoAlbumContent(album.id);
  const stickerTotal = content.stickers.length;
  const sectionTotal = content.sections.length;
  return {
    id: album.id,
    title: album.title,
    category: album.category,
    kind: album.kind,
    description:
      sectionTotal === 0
        ? `Colección plana de ${stickerTotal} cromos.`
        : `${stickerTotal} cromos organizados en ${sectionTotal} ${sectionTotal === 1 ? 'sección' : 'secciones'}.`,
    stickerTotal,
    hasSections: sectionTotal > 0,
    hasPages: getDemoAlbumPages(album.id, content.stickers).length > 0
  };
});

@Component({
  selector: 'app-demo-catalog',
  standalone: true,
  imports: [RouterLink, DemoCoverComponent],
  template: `
    <section aria-labelledby="catalog-heading">
      <h2 id="catalog-heading">Catálogo de demostración</h2>
      <p>
        Datos sintéticos de solo lectura. No representan álbumes reales ni se guardan.
      </p>

      <div class="toolbar">
        <label class="field">
          <span>Buscar álbum por título</span>
          <input
            #searchInput
            type="search"
            autocomplete="off"
            placeholder="Ej.: demostración B"
            [value]="query()"
            (input)="query.set($any($event.target).value)"
          />
        </label>
        <label class="field">
          <span>Categoría</span>
          <select [value]="category()" (change)="category.set($any($event.target).value)">
            <option value="" [selected]="category() === ''">Todas</option>
            @for (item of categories; track item.id) {
              <option [value]="item.id" [selected]="category() === item.id">{{ item.label }}</option>
            }
          </select>
        </label>
        <label class="field">
          <span>Tipo de colección</span>
          <select [value]="kind()" (change)="kind.set($any($event.target).value)">
            <option value="" [selected]="kind() === ''">Todos</option>
            @for (item of kinds; track item.id) {
              <option [value]="item.id" [selected]="kind() === item.id">{{ item.label }}</option>
            }
          </select>
        </label>
        <div class="filters" role="group" aria-label="Qué álbumes mostrar">
          <button type="button" class="chip" [attr.aria-pressed]="filter() === 'all'" (click)="filter.set('all')">
            Todos <span class="count">{{ albums.length }}</span>
          </button>
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="filter() === 'matches'"
            (click)="filter.set('matches')"
          >
            Coincidencias <span class="count">{{ matchCount() }}</span>
          </button>
        </div>
      </div>
      <div class="filters favorites-filter" role="group" aria-label="Favoritos">
        <button type="button" class="chip" [attr.aria-pressed]="!favoritesOnly()" (click)="favoritesOnly.set(false)">
          Cualquier álbum
        </button>
        <button type="button" class="chip" [attr.aria-pressed]="favoritesOnly()" (click)="favoritesOnly.set(true)">
          ★ Solo favoritos <span class="count">{{ favoriteCount() }}</span>
        </button>
      </div>

      <p class="results" role="status" aria-live="polite">
        Mostrando {{ visible().length }} de {{ albums.length }} álbumes
      </p>

      @if (visible().length === 0) {
        <div class="empty">
          @if (favoritesOnly()) {
            @if (favoriteCount() === 0) {
              <p>Todavía no has marcado ningún álbum como favorito. Puedes hacerlo desde su detalle.</p>
            } @else {
              <p>Ningún favorito coincide con «{{ query().trim() }}».</p>
            }
            <button type="button" class="clear" (click)="showAllAlbums()">Ver todos los álbumes</button>
          } @else {
            <p>No hay álbumes que coincidan con «{{ query().trim() }}».</p>
            <button type="button" class="clear" (click)="query.set('')">Quitar búsqueda</button>
          }
        </div>
      } @else {
        <ul class="album-list">
          @for (album of visible(); track album.id) {
            <li>
              <article class="album-link" [class.dimmed]="isDimmed(album)" [class.added]="isAdded(album)">
                <a class="thumb" [routerLink]="['/albums', album.id, 'collection']" [attr.aria-label]="'Abrir ' + album.title">
                  <app-demo-cover [albumId]="album.id" [title]="album.title" />
                </a>
                <h3>{{ album.title }}</h3>
                @if (isFavorite(album)) {
                  <p class="favorite">★ Favorito</p>
                }
                @if (isAdded(album)) {
                  <p class="in-space">✓ Asociado a mi cuenta</p>
                }
                @if (isDimmed(album)) {
                  <p class="no-match">No coincide con la búsqueda</p>
                }
                <p class="description">{{ album.description }}</p>
                <ul class="tags" aria-label="Características">
                  <li class="tag">{{ labelOf(categories, album.category) }}</li>
                  <li class="tag">{{ labelOf(kinds, album.kind) }}</li>
                  <li class="tag">{{ album.stickerTotal }} cromos</li>
                  @if (album.hasSections) {
                    <li class="tag">Con secciones</li>
                  }
                  @if (album.hasPages) {
                    <li class="tag">Páginas físicas</li>
                  }
                </ul>
                <div class="actions">
                  @if (isAdded(album)) {
                    <a class="more primary" [routerLink]="['/albums', album.id, 'collection']">
                      Ver mis cromos<span class="sr-only">: {{ album.title }}</span>
                    </a>
                  } @else {
                    <button type="button" class="more primary" (click)="associate(album)">
                      Asociar álbum<span class="sr-only">: {{ album.title }}</span>
                    </button>
                    <a class="more" [routerLink]="['/albums', album.id, 'collection']">
                      Consultar cromos<span class="sr-only">: {{ album.title }}</span>
                    </a>
                  }
                </div>
              </article>
            </li>
          }
        </ul>
      }

      <p>
        Los álbumes asociados aparecen marcados (✓ En mi espacio). Consulta cualquier colección desde el catálogo;
        asocia un álbum para gestionar tus cromos. Sin identidad ni persistencia: solo dura mientras la aplicación siga abierta.
      </p>
    </section>
  `,
  styles: [
    `
      .toolbar {
        display: grid;
        gap: 0.75rem;
        margin-block-start: 1rem;
      }

      .field {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        font-weight: 600;
      }

      .field input {
        min-height: 2.75rem;
        padding: 0 0.75rem;
        font: inherit;
        font-weight: 400;
        color: #202124;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
      }

      .filters {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }

      .chip,
      .clear {
        min-height: 2.75rem;
        padding: 0 1rem;
        font: inherit;
        color: #202124;
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 999px;
      }

      .chip[aria-pressed='true'] {
        font-weight: 700;
        color: #fff;
        background: #1a3d7c;
        border-color: #1a3d7c;
      }

      .count {
        display: inline-block;
        min-width: 1.5rem;
        margin-inline-start: 0.25rem;
        padding: 0 0.375rem;
        font-size: 0.875rem;
        text-align: center;
        color: #202124;
        background: #e8eaed;
        border-radius: 999px;
      }

      .results {
        margin: 1rem 0 0;
        color: #3c4043;
      }

      .empty {
        margin-block-start: 1rem;
        padding: 1.5rem;
        text-align: center;
        border: 2px dashed #5f6368;
        border-radius: 0.5rem;
      }

      .album-list {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
        gap: 1rem;
        padding: 0;
        list-style: none;
      }

      .album-link {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        height: 100%;
        padding: 1rem;
        color: inherit;
        text-decoration: none;
        background: #fff;
        border: 1px solid #5f6368;
        border-inline-start: 6px solid #1a3d7c;
        border-radius: 0.375rem;
      }

      .thumb {
        display: block;
        width: 4.5rem;
      }

      .album-link.added {
        border-inline-start-color: #0b6b3a;
      }

      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        margin-block-start: auto;
      }

      .actions .more {
        display: inline-flex;
        align-items: center;
        min-height: 2.75rem;
        margin: 0;
        padding: 0 1rem;
        font: inherit;
        font-weight: 700;
        color: #1a3d7c;
        text-decoration: none;
        cursor: pointer;
        background: #fff;
        border: 1px solid #1a3d7c;
        border-radius: 0.375rem;
      }

      .actions .more.primary {
        color: #fff;
        background: #1a3d7c;
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
        white-space: nowrap;
      }

      .album-link.dimmed {
        background: #f8f9fa;
        border-style: dashed;
      }

      h3 {
        margin: 0;
      }

      .favorites-filter {
        margin-block-start: 0.5rem;
      }

      .favorite {
        align-self: flex-start;
        margin: 0;
        padding: 0.125rem 0.625rem;
        font-size: 0.875rem;
        font-weight: 700;
        color: #8a4b00;
        border: 1px solid #8a4b00;
        border-radius: 999px;
      }

      .in-space {
        align-self: flex-start;
        margin: 0;
        padding: 0.125rem 0.625rem;
        font-size: 0.875rem;
        font-weight: 700;
        color: #0b6b3a;
        border: 1px solid #0b6b3a;
        border-radius: 999px;
      }

      .no-match {
        margin: 0;
        font-size: 0.875rem;
        font-weight: 600;
        color: #5f6368;
      }

      .description {
        margin: 0;
        color: #3c4043;
      }

      .tags {
        display: flex;
        flex-wrap: wrap;
        gap: 0.375rem;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .tag {
        padding: 0.125rem 0.625rem;
        font-size: 0.875rem;
        color: #202124;
        background: #e8eaed;
        border-radius: 999px;
      }

      .more {
        margin-block-start: auto;
        font-weight: 700;
        color: #1a3d7c;
        text-decoration: underline;
        text-underline-offset: 0.15em;
      }

      @media (min-width: 40rem) {
        .toolbar {
          grid-template-columns: 2fr auto;
          align-items: end;
        }
      }
    `
  ]
})
export class DemoCatalogComponent {
  private readonly store = inject(DemoCollectionStore);
  private readonly addedIds = this.store.addedAlbumIds;
  readonly categories = demoCategories;
  readonly kinds = demoCollectionKinds;
  readonly category = signal('');
  readonly kind = signal('');

  labelOf(list: readonly { id: string; label: string }[], id: string): string {
    return list.find((item) => item.id === id)?.label ?? id;
  }

  associate(album: AlbumCard): void {
    this.store.addAlbum(album.id);
  }
  private readonly favoriteIds = inject(DemoFavoritesStore).favoriteAlbumIds;
  readonly albums = cards;

  isAdded(album: AlbumCard): boolean {
    return this.addedIds().has(album.id);
  }

  isFavorite(album: AlbumCard): boolean {
    return this.favoriteIds().has(album.id);
  }

  readonly favoritesOnly = signal(false);

  private readonly injector = inject(Injector);
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  /** Desde el estado vacío de favoritos: quita el filtro y la búsqueda (los favoritos no se tocan) y devuelve el foco al buscador. */
  showAllAlbums(): void {
    this.favoritesOnly.set(false);
    this.query.set('');
    afterNextRender(() => this.searchInput()?.nativeElement.focus({ preventScroll: true }), {
      injector: this.injector
    });
  }
  readonly favoriteCount = computed(() => this.albums.filter((album) => this.isFavorite(album)).length);

  readonly query = signal('');
  readonly filter = signal<CatalogFilter>('matches');

  private matches(album: AlbumCard): boolean {
    const term = normalize(this.query());
    if (this.category() && album.category !== this.category()) return false;
    if (this.kind() && album.kind !== this.kind()) return false;
    return !term || normalize(album.title).includes(term);
  }

  readonly matchCount = computed(() => this.albums.filter((album) => this.matches(album)).length);

  readonly visible = computed(() => {
    const base = this.filter() === 'all' ? this.albums : this.albums.filter((album) => this.matches(album));
    return this.favoritesOnly() ? base.filter((album) => this.isFavorite(album)) : base;
  });

  /** En «Todos», con búsqueda activa, se señalan los álbumes que no coinciden. */
  isDimmed(album: AlbumCard): boolean {
    return this.filter() === 'all' && !this.matches(album);
  }
}
