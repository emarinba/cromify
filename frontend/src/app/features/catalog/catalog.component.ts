import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { AuthSessionService } from '../../core/auth/auth-session.service';
import { AlbumCardComponent } from '../../shared/ui/album-card/album-card.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { CatalogStore } from './catalog-store';
import { albumCategories, collectionKinds } from './albums';
import { CollectionStore } from './collection-store';
import { SuggestCollectionModalComponent } from '../collection-requests/suggest-collection-modal.component';

type LoadState = 'loading' | 'ready' | 'error';

interface FilterOption {
  readonly id: string;
  readonly label: string;
}

interface CatalogEntry {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly kind: string;
  readonly caption: string;
  readonly detail: string;
  readonly coverUrl?: string;
}

const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const labelOf = (list: readonly FilterOption[], id: string): string => list.find((item) => item.id === id)?.label ?? id;

/** Opciones únicas presentes en los datos, en el orden en que aparecen, con su etiqueta conocida o el propio id. */
const optionsFrom = (ids: readonly string[], known: readonly FilterOption[]): readonly FilterOption[] =>
  [...new Set(ids)].map((id) => ({ id, label: labelOf(known, id) }));

@Component({
  selector: 'app-catalog',
  standalone: true,
  imports: [AlbumCardComponent, EmptyStateComponent, SkeletonComponent, SuggestCollectionModalComponent],
  template: `
    <section aria-labelledby="catalog-heading">
      <header class="kr-page-header head">
        <div>
          <h1 id="catalog-heading">Catálogo</h1>
          @if (state() === 'ready' && albums().length > 0) {
            <p class="kr-count" role="status" aria-live="polite">{{ countText() }}</p>
          }
        </div>

        @if (state() === 'ready' && albums().length > 0) {
          <div class="tools">
            <label class="field search">
              <span class="kr-visually-hidden">Buscar en el catálogo</span>
              <input
                type="search"
                autocomplete="off"
                placeholder="Buscar en el catálogo"
                [value]="query()"
                (input)="query.set($any($event.target).value)"
              />
              @if (query()) {
                <button type="button" class="clear-search" aria-label="Borrar búsqueda" (click)="query.set('')">
                  <span aria-hidden="true">✕</span>
                </button>
              }
            </label>
            @if (kinds().length > 1) {
              <label class="field kind">
                <span class="kr-visually-hidden">Tipo</span>
                <select [value]="kind()" (change)="kind.set($any($event.target).value)" aria-label="Tipo">
                  <option value="" [selected]="kind() === ''">Todos los tipos</option>
                  @for (option of kinds(); track option.id) {
                    <option [value]="option.id" [selected]="kind() === option.id">{{ option.label }}</option>
                  }
                </select>
              </label>
            }
          </div>
        }
      </header>

      @if (state() === 'ready' && albums().length > 0 && categories().length > 1) {
        <div class="chips" role="group" aria-label="Filtrar por categoría">
          <button type="button" class="chip" [attr.aria-pressed]="category() === ''" (click)="category.set('')">
            Todas
          </button>
          @for (option of categories(); track option.id) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="category() === option.id"
              (click)="category.set(option.id)"
            >
              {{ option.label }}
            </button>
          }
        </div>
      }

      @if (offlineMode) {
        <p class="offline-note" role="note">
          Supabase no está configurado: se muestran álbumes de ejemplo y nada se guarda en el servidor.
        </p>
      }

      @if (state() === 'loading') {
        <p class="kr-visually-hidden" role="status">Cargando el catálogo</p>
        <div class="grid" aria-hidden="true">
          @for (n of placeholders; track n) {
            <app-skeleton />
          }
        </div>
      } @else if (state() === 'error') {
        <div class="none" role="alert">
          <p>No hemos podido cargar el catálogo. Comprueba tu conexión y que la base de datos tenga aplicadas las migraciones 001–006.</p>
          <button type="button" class="kr-btn kr-btn--secondary" (click)="retry()">Reintentar</button>
        </div>
      } @else if (albums().length === 0) {
        <app-empty-state
          title="Aún no hay álbumes en el catálogo"
          description="Cuando se publique el primer álbum aparecerá aquí."
        />
      } @else if (visible().length === 0) {
        <div class="none">
          <p>{{ noResultsText() }}</p>
          <button type="button" class="kr-link" (click)="clearFilters()">Limpiar filtros</button>
          <p class="suggest-hint">¿No encuentras la colección que buscas? <button type="button" class="kr-link" (click)="suggesting.set(true)">Sugiérenosla</button></p>
        </div>
      } @else {
        <ul class="grid">
          @for (album of visible(); track album.id; let i = $index) {
            <li>
              <app-album-card
                [albumId]="album.id"
                [title]="album.title"
                [caption]="album.caption"
                [alwaysCaption]="true"
                [detail]="album.detail"
                [coverUrl]="album.coverUrl"
                [associated]="isAssociated(album.id)"
                [priority]="i < 2"
              />
            </li>
          }
        </ul>
      }

      @if (state() === 'ready') {
        <p class="suggest-footer">
          ¿Echas en falta una colección?
          <button type="button" class="kr-link" (click)="suggesting.set(true)">Sugerir una colección</button>
        </p>
      }
    </section>

    @if (suggesting()) {
      <app-suggest-collection-modal (closed)="suggesting.set(false)" />
    }
  `,
  styles: [
    `
      .offline-note {
        margin: 0 0 1rem;
        padding: 0.5rem 0.75rem;
        font-size: 0.875rem;
        background: #fff7ed;
        border: 1px solid #fdba74;
        border-radius: 0.5rem;
      }

      .tools {
        display: grid;
        gap: var(--kr-space-3);
        width: 100%;
      }

      .field {
        position: relative;
        display: block;
      }

      .field input,
      .field select {
        box-sizing: border-box;
        width: 100%;
        min-height: 2.75rem;
        padding: 0 var(--kr-space-3);
        font: inherit;
        font-size: 0.9375rem;
        color: var(--kr-ink);
        background: var(--kr-surface);
        border: 1px solid var(--kr-line-strong);
        border-radius: var(--kr-radius-md);
      }

      .search input {
        padding-inline-end: 2.75rem;
      }

      .clear-search {
        position: absolute;
        inset-block: 0;
        inset-inline-end: 0;
        width: 2.75rem;
        font: inherit;
        color: var(--kr-muted);
        cursor: pointer;
        background: none;
        border: 0;
      }

      .chips {
        display: flex;
        gap: var(--kr-space-2);
        margin-block-end: var(--kr-space-5);
        padding-block-end: var(--kr-space-1);
        overflow-x: auto;
        scrollbar-width: thin;
      }

      .chip {
        flex: none;
        min-height: 2.75rem;
        padding: 0 var(--kr-space-4);
        font: inherit;
        font-size: 0.9375rem;
        color: var(--kr-ink);
        white-space: nowrap;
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

      .none {
        padding: var(--kr-space-6);
        text-align: center;
        background: var(--kr-surface);
        border-radius: var(--kr-radius-lg);
      }

      .none p {
        margin: 0 0 var(--kr-space-2);
      }

      .suggest-hint { margin-block-start: var(--kr-space-3); font-size: 0.9375rem; color: var(--kr-muted); }
      .suggest-footer { margin: var(--kr-space-8) 0 0; font-size: 0.875rem; text-align: center; color: var(--kr-muted); }
      .suggest-footer button, .suggest-hint button { display: inline; font: inherit; cursor: pointer; background: none; border: 0; }

      .none button {
        font: inherit;
        cursor: pointer;
        background: none;
        border: 0;
      }

      @media (min-width: 30rem) {
        .grid {
          --cols: 3;
        }
      }

      @media (min-width: 48rem) {
        .head {
          align-items: flex-end;
        }

        .tools {
          grid-template-columns: 17.5rem auto;
          width: auto;
        }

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
export class CatalogComponent {
  private readonly store = inject(CollectionStore);
  private readonly auth = inject(AuthSessionService);
  private readonly catalog = inject(CatalogStore);

  /** `?estado=cargando` fuerza el estado de carga para revisarlo; si no, lo marca la carga real del catálogo. */
  private readonly forceLoading = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((params) => params.get('estado') === 'cargando')),
    { initialValue: false }
  );
  protected readonly state = computed<LoadState>(() => (this.forceLoading() ? 'loading' : this.catalog.status()));

  protected readonly albums = computed<readonly CatalogEntry[]>(() =>
    this.catalog.albums().map((album) => {
      const total = this.catalog.contentFor(album.id).stickers.length;
      return {
        id: album.id,
        title: album.title,
        category: album.category,
        kind: album.kind,
        caption: `${labelOf(albumCategories, album.category)} · ${labelOf(collectionKinds, album.kind)}`,
        detail: total === 1 ? '1 cromo' : `${total} cromos`,
        ...(album.coverUrl ? { coverUrl: album.coverUrl } : {})
      };
    })
  );
  protected readonly placeholders = [1, 2, 3, 4, 5, 6];

  /** Filtros calculados desde los álbumes presentes, nunca desde listas cerradas. */
  protected readonly categories = computed(() => optionsFrom(this.albums().map((entry) => entry.category), albumCategories));
  protected readonly kinds = computed(() => optionsFrom(this.albums().map((entry) => entry.kind), collectionKinds));

  protected readonly suggesting = signal(false);
  protected readonly query = signal('');
  protected readonly category = signal('');
  protected readonly kind = signal('');

  protected readonly visible = computed(() => {
    const term = normalize(this.query());
    const category = this.category();
    const kind = this.kind();
    return this.albums().filter(
      (album) =>
        (!category || album.category === category) &&
        (!kind || album.kind === kind) &&
        (!term || normalize(album.title).includes(term))
    );
  });

  protected readonly countText = computed(() => {
    const shown = this.visible().length;
    const total = this.albums().length;
    const noun = total === 1 ? 'álbum' : 'álbumes';
    return shown === total ? `${total} ${noun}` : `Mostrando ${shown} de ${total} ${noun}`;
  });

  protected readonly noResultsText = computed(() => {
    const term = this.query().trim();
    return term ? `Ningún álbum coincide con «${term}».` : 'Ningún álbum coincide con los filtros.';
  });

  /** `true` si Supabase no está configurado y se sirven álbumes de ejemplo. */
  protected get offlineMode(): boolean {
    return this.catalog.source === 'offline';
  }

  protected isAssociated(id: string): boolean {
    return this.auth.isAuthenticated() && this.store.addedAlbumIds().has(id);
  }

  protected retry(): void {
    this.catalog.reload();
  }

  protected clearFilters(): void {
    this.query.set('');
    this.category.set('');
    this.kind.set('');
  }
}
