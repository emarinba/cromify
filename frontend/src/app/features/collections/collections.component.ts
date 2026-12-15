import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AuthSessionService } from '../../core/auth/auth-session.service';
import { CatalogStore } from '../catalog-demo/catalog-store';
import { demoCategories, demoCollectionKinds } from '../catalog-demo/demo-albums';
import { DemoCollectionStore } from '../catalog-demo/demo-collection-store';
import { AlbumCardComponent } from '../../shared/ui/album-card/album-card.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';

type LoadState = 'loading' | 'ready' | 'error';
type StatusFilter = 'all' | 'in-progress' | 'completed';
type SortKey = 'title-asc' | 'progress-desc' | 'progress-asc';

/** Con tantos álbumes (o más) aparecen búsqueda, orden y filtros. */
const CONTROLS_THRESHOLD = 8;

const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const labelOf = (list: readonly { id: string; label: string }[], id: string): string =>
  list.find((item) => item.id === id)?.label ?? '';

@Component({
  selector: 'app-collections',
  standalone: true,
  imports: [RouterLink, AlbumCardComponent, EmptyStateComponent, SkeletonComponent],
  template: `
    <section aria-labelledby="collections-heading">
      <header class="kr-page-header">
        <div>
          <h1 id="collections-heading">Mis colecciones</h1>
          @if (state() === 'ready' && albums().length > 0) {
            <p class="kr-count">{{ albums().length === 1 ? '1 álbum' : albums().length + ' álbumes' }}</p>
          }
        </div>
        @if (state() === 'ready' && albums().length > 0) {
          <a class="kr-btn kr-btn--primary" routerLink="/catalogo" aria-label="Asociar álbum">
            <span aria-hidden="true">+</span>
            <span class="long" aria-hidden="true">Asociar álbum</span>
            <span class="short" aria-hidden="true">Asociar</span>
          </a>
        }
      </header>

      @switch (state()) {
        @case ('loading') {
          <p class="kr-visually-hidden" role="status">Cargando tus colecciones</p>
          <div class="grid" aria-hidden="true">
            @for (n of placeholders; track n) {
              <app-skeleton />
            }
          </div>
        }
        @case ('error') {
          <div class="error" role="alert">
            <p>No hemos podido cargar tus colecciones.</p>
            <button type="button" class="kr-btn kr-btn--secondary" (click)="retry()">Reintentar</button>
          </div>
        }
        @default {
          @if (albums().length === 0) {
            <app-empty-state
              title="Aún no tienes colecciones"
              description="Elige un álbum del catálogo y empieza a marcar los cromos que ya tienes."
            >
              <a class="kr-btn kr-btn--primary" routerLink="/catalogo">Asociar mi primer álbum</a>
              <a class="kr-link" routerLink="/catalogo">Explorar el catálogo</a>
            </app-empty-state>
          } @else {
            @if (controlsVisible()) {
              <div class="controls">
                <label class="field">
                  <span class="kr-visually-hidden">Buscar en mis colecciones</span>
                  <input
                    type="search"
                    autocomplete="off"
                    placeholder="Buscar en mis colecciones"
                    [value]="query()"
                    (input)="query.set($any($event.target).value)"
                  />
                </label>
                <label class="field sort">
                  <span>Ordenar</span>
                  <select [value]="sort()" (change)="sort.set($any($event.target).value)">
                    @for (option of sortOptions; track option.value) {
                      <option [value]="option.value" [selected]="option.value === sort()">{{ option.label }}</option>
                    }
                  </select>
                </label>
              </div>
              <div class="chips" role="group" aria-label="Filtrar por estado">
                @for (option of statusFilters; track option.value) {
                  <button
                    type="button"
                    class="chip"
                    [attr.aria-pressed]="statusFilter() === option.value"
                    (click)="statusFilter.set(option.value)"
                  >
                    {{ option.label }}
                  </button>
                }
              </div>
              <p class="results" role="status" aria-live="polite">
                Mostrando {{ visibleAlbums().length }} de {{ albums().length }} álbumes
              </p>
            }

            @if (visibleAlbums().length === 0) {
              <div class="none">
                <p>{{ noResultsText() }}</p>
                <button type="button" class="kr-link" (click)="clearFilters()">
                  {{ query().trim() ? 'Quitar búsqueda' : 'Ver todos' }}
                </button>
              </div>
            } @else {
              <ul class="grid">
                @for (album of visibleAlbums(); track album.id; let i = $index) {
                  <li>
                    <app-album-card
                      [albumId]="album.id"
                      [title]="album.title"
                      [caption]="album.caption"
                      [coverUrl]="album.coverUrl"
                      [progress]="{ owned: album.owned, total: album.total }"
                      [priority]="i < 2"
                    />
                  </li>
                }
              </ul>
            }

            @if (albums().length <= 3) {
              <p class="hint">¿Buscas otro álbum? <a class="kr-link" routerLink="/catalogo">Explora el catálogo</a></p>
            }
          }
        }
      }
    </section>
  `,
  styles: [
    `
      .long {
        display: none;
      }

      @media (min-width: 30rem) {
        .long {
          display: inline;
        }

        .short {
          display: none;
        }
      }

      .grid {
        --cols: 2;
        --gap: var(--kr-space-4);
        display: grid;
        grid-template-columns: repeat(
          auto-fill,
          minmax(max(8.5rem, calc((100% - (var(--cols) - 1) * var(--gap)) / var(--cols))), 1fr)
        );
        gap: var(--kr-space-6) var(--gap);
        align-items: stretch;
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

      .controls {
        display: grid;
        gap: var(--kr-space-3);
        margin-block-end: var(--kr-space-3);
      }

      .field {
        display: flex;
        flex-direction: column;
        gap: var(--kr-space-1);
        font-size: 0.8125rem;
        font-weight: 500;
        color: var(--kr-muted);
      }

      .field input,
      .field select {
        min-height: 2.75rem;
        padding: 0 var(--kr-space-3);
        font: inherit;
        font-size: 0.9375rem;
        color: var(--kr-ink);
        background: var(--kr-surface);
        border: 1px solid var(--kr-line-strong);
        border-radius: var(--kr-radius-md);
      }

      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: var(--kr-space-2);
      }

      .chip {
        min-height: 2.75rem;
        padding: 0 var(--kr-space-4);
        font: inherit;
        font-size: 0.9375rem;
        color: var(--kr-ink);
        cursor: pointer;
        touch-action: manipulation;
        background: var(--kr-surface);
        border: 1px solid var(--kr-line-strong);
        border-radius: var(--kr-radius-full);
      }

      .chip[aria-pressed='true'] {
        font-weight: 600;
        color: var(--kr-blue-700);
        background: var(--kr-blue-100);
        border-color: var(--kr-blue-600);
      }

      .results {
        margin: var(--kr-space-3) 0 var(--kr-space-5);
        font-size: 0.8125rem;
        color: var(--kr-muted);
      }

      .error,
      .none {
        padding: var(--kr-space-6);
        text-align: center;
        background: var(--kr-surface);
        border-radius: var(--kr-radius-lg);
      }

      .error p {
        margin: 0 0 var(--kr-space-4);
        color: var(--kr-red-700);
      }

      .none p {
        margin: 0 0 var(--kr-space-2);
      }

      .none button {
        font: inherit;
        cursor: pointer;
        background: none;
        border: 0;
      }

      .hint {
        margin: var(--kr-space-8) 0 0;
        font-size: 0.9375rem;
        color: var(--kr-muted);
      }

      @media (min-width: 48rem) {
        .controls {
          grid-template-columns: minmax(0, 20rem) auto;
          align-items: end;
          justify-content: start;
          gap: var(--kr-space-4);
        }
      }
    `
  ]
})
export class CollectionsComponent {
  private readonly store = inject(DemoCollectionStore);
  private readonly catalog = inject(CatalogStore);
  private readonly auth = inject(AuthSessionService);
  private readonly router = inject(Router);

  /** `?estado=cargando|error` fuerza un estado para revisarlo; si no, lo marca la carga real de datos. */
  private readonly forcedState = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(
      map((params): LoadState | null => {
        const requested = params.get('estado');
        return requested === 'cargando' ? 'loading' : requested === 'error' ? 'error' : null;
      })
    ),
    { initialValue: null }
  );

  protected readonly state = computed<LoadState>(() => {
    const forced = this.forcedState();
    if (forced) return forced;
    const status = this.catalog.status();
    if (status === 'error') return 'error';
    if (status === 'loading' || (this.auth.isAuthenticated() && this.store.loading())) return 'loading';
    return 'ready';
  });

  protected readonly placeholders = [1, 2, 3, 4, 5, 6];

  protected readonly albums = computed(() => {
    const ownedIds = this.store.ownedIds();
    const added = this.store.addedAlbumIds();
    return this.catalog
      .albums()
      .filter((album) => added.has(album.id))
      .map((album) => {
        const stickers = this.catalog.contentFor(album.id).stickers;
        const owned = stickers.filter((sticker) => ownedIds.has(sticker.id)).length;
        const caption = [labelOf(demoCategories, album.category), labelOf(demoCollectionKinds, album.kind)]
          .filter(Boolean)
          .join(' · ');
        return { id: album.id, title: album.title, caption, coverUrl: album.coverUrl, owned, total: stickers.length };
      });
  });

  protected readonly controlsVisible = computed(() => this.albums().length >= CONTROLS_THRESHOLD);

  protected readonly query = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly sort = signal<SortKey>('title-asc');

  protected readonly statusFilters: readonly { value: StatusFilter; label: string }[] = [
    { value: 'all', label: 'Todos' },
    { value: 'in-progress', label: 'En curso' },
    { value: 'completed', label: 'Completos' }
  ];
  protected readonly sortOptions: readonly { value: SortKey; label: string }[] = [
    { value: 'title-asc', label: 'A – Z' },
    { value: 'progress-desc', label: 'Más completos' },
    { value: 'progress-asc', label: 'Menos completos' }
  ];

  protected readonly visibleAlbums = computed(() => {
    const list = this.albums();
    if (!this.controlsVisible()) return list;
    const term = normalize(this.query());
    const status = this.statusFilter();
    const ratio = (album: { owned: number; total: number }) => (album.total === 0 ? 0 : album.owned / album.total);
    const byTitle = (a: { title: string }, b: { title: string }) => a.title.localeCompare(b.title, 'es');
    const filtered = list.filter((album) => {
      if (term && !normalize(album.title).includes(term)) return false;
      if (status === 'completed') return album.total > 0 && album.owned >= album.total;
      if (status === 'in-progress') return album.owned > 0 && album.owned < album.total;
      return true;
    });
    return [...filtered].sort((a, b) => {
      switch (this.sort()) {
        case 'progress-desc':
          return ratio(b) - ratio(a) || byTitle(a, b);
        case 'progress-asc':
          return ratio(a) - ratio(b) || byTitle(a, b);
        default:
          return byTitle(a, b);
      }
    });
  });

  protected readonly noResultsText = computed(() => {
    const term = this.query().trim();
    if (term) return `Ningún álbum coincide con «${term}».`;
    return this.statusFilter() === 'completed'
      ? 'Todavía no has completado ningún álbum.'
      : 'No tienes álbumes en curso.';
  });

  protected clearFilters(): void {
    this.query.set('');
    this.statusFilter.set('all');
  }

  protected retry(): void {
    this.catalog.reload();
    void this.router.navigate([], { queryParams: { estado: null }, queryParamsHandling: 'merge' });
  }
}
