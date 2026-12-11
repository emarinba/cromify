import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoTradesComponent } from '../catalog-demo/demo-trades.component';
import { demoAlbums } from '../catalog-demo/demo-albums';
import { DemoCollectionStore } from '../catalog-demo/demo-collection-store';
import { getDemoAlbumContent } from '../catalog-demo/demo-stickers';

type SortKey = 'title-asc' | 'title-desc' | 'progress-desc' | 'progress-asc';
type AlbumStatus = 'not-started' | 'in-progress' | 'completed';
type StatusFilter = 'all' | AlbumStatus;

const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

interface AlbumEntry {
  readonly id: string;
  readonly title: string;
  readonly stickerIds: readonly string[];
}

/** Álbumes disponibles en la demostración; el contenido se reutiliza del catálogo sintético. */
const entries: readonly AlbumEntry[] = demoAlbums.map((album) => ({
  id: album.id,
  title: album.title,
  stickerIds: getDemoAlbumContent(album.id).stickers.map((sticker) => sticker.id)
}));

@Component({
  selector: 'app-my-space',
  standalone: true,
  imports: [RouterLink, DemoTradesComponent],
  template: `
    <section aria-labelledby="my-space-heading">
      <h2 id="my-space-heading">Mi espacio</h2>
      <p class="note">
        Pantalla de demostración. Sin identidad ni persistencia: el progreso solo dura mientras la aplicación siga abierta.
      </p>

      <div class="summary" role="group" aria-label="Resumen global">
        <p><strong>{{ overall().albums }}</strong> álbumes</p>
        <p><strong>{{ overall().owned }}</strong> de {{ overall().total }} cromos conseguidos</p>
        <p><strong>{{ overall().duplicates }}</strong> repetidos</p>
        <p><strong>{{ overall().exchanged }}</strong> cambiados</p>
        <p><strong>{{ overall().incoming }}</strong> unidades a recibir</p>
        <p><strong>{{ overall().percent }}%</strong> completado</p>
        <div
          class="bar"
          role="progressbar"
          aria-label="Progreso global"
          aria-valuemin="0"
          aria-valuemax="100"
          [attr.aria-valuenow]="overall().percent"
        >
          <span [style.width.%]="overall().percent"></span>
        </div>
      </div>

      <div class="trades-link"><app-demo-trades label="Cambios en marcha" /></div>

      <h3>Mis álbumes</h3>
      @if (albums().length === 0) {
        <div class="empty">
          <p>Todavía no tienes álbumes.</p>
          <a routerLink="/">Explorar el catálogo</a>
        </div>
      } @else {
        @if (albums().length > 1) {
          <div class="toolbar">
            <label class="search">
              <span>Buscar álbum por título</span>
              <input
                #searchInput
                type="search"
                autocomplete="off"
                [value]="query()"
                (input)="query.set($any($event.target).value)"
              />
            </label>
            <label class="sort">
              <span>Ordenar por</span>
              <select [value]="sort()" (change)="sort.set($any($event.target).value)">
                @for (option of sortOptions; track option.value) {
                  <option [value]="option.value" [selected]="option.value === sort()">{{ option.label }}</option>
                }
              </select>
            </label>
          </div>
          <div class="filters" role="group" aria-label="Filtrar por estado">
            @for (option of statusFilters; track option.value) {
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="statusFilter() === option.value"
                (click)="statusFilter.set(option.value)"
              >
                {{ option.label }} <span class="count">{{ statusCounts()[option.value] }}</span>
              </button>
            }
          </div>
          <p class="results" role="status" aria-live="polite">
            Mostrando {{ visibleAlbums().length }} de {{ albums().length }} álbumes
          </p>
        }
        @if (visibleAlbums().length === 0) {
          <div class="empty">
            <p>Ningún álbum coincide con la búsqueda y los filtros actuales.</p>
            <button type="button" class="clear" (click)="clearFilters()">Mostrar todos los álbumes</button>
          </div>
        } @else {
        <ul class="albums" [class.single]="albums().length === 1">
          @for (album of visibleAlbums(); track album.id) {
            <li class="album" [class]="'album ' + album.status">
              <h4>{{ album.title }}</h4>
              <p class="status">{{ statusLabels[album.status] }}</p>
              <dl class="figures">
                <div>
                  <dt>Conseguidos</dt>
                  <dd>{{ album.owned }}</dd>
                </div>
                <div>
                  <dt>Faltan</dt>
                  <dd>{{ album.total - album.owned }}</dd>
                </div>
                <div>
                  <dt>Repetidos</dt>
                  <dd>{{ album.duplicates }}</dd>
                </div>
                <div>
                  <dt>Cambiados</dt>
                  <dd>{{ album.exchanged }}</dd>
                </div>
              </dl>
              <p class="progress">{{ album.owned }} de {{ album.total }} · {{ album.percent }}%</p>
              <div
                class="bar small"
                role="progressbar"
                [attr.aria-label]="'Progreso de ' + album.title"
                aria-valuemin="0"
                aria-valuemax="100"
                [attr.aria-valuenow]="album.percent"
              >
                <span [style.width.%]="album.percent"></span>
              </div>
              <div class="actions">
                <a class="primary" [routerLink]="['/albums', album.id, 'collection']">
                  Ver mi colección<span class="sr-only">: {{ album.title }}</span>
                </a>
                <a [routerLink]="['/albums', album.id]">
                  Ver detalle<span class="sr-only">: {{ album.title }}</span>
                </a>
                <button type="button" class="remove" (click)="remove(album.id)">
                  Retirar de mi espacio<span class="sr-only">: {{ album.title }}</span>
                </button>
              </div>
            </li>
          }
        </ul>
        }
      }
    </section>
  `,
  styles: [
    `
      .note {
        color: #5f6368;
      }

      .summary {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 0.5rem 1rem;
        padding: 1rem;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
      }

      .summary p {
        margin: 0;
      }

      .bar {
        grid-column: 1 / -1;
        height: 0.75rem;
        overflow: hidden;
        background: #e8eaed;
        border-radius: 0.375rem;
      }

      .bar.small {
        height: 0.5rem;
        grid-column: auto;
      }

      .bar > span {
        display: block;
        height: 100%;
        background: #0b6b3a;
      }

      .albums {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
        gap: 1rem;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .album {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        padding: 1rem;
        border: 1px solid #5f6368;
        border-inline-start: 6px solid #1a3d7c;
        border-radius: 0.375rem;
      }

      .album h4 {
        margin: 0;
      }

      .albums.single {
        grid-template-columns: minmax(0, 28rem);
      }

      .album.not-started {
        border-inline-start-color: #5f6368;
        border-style: dashed;
        border-inline-start-style: solid;
      }

      .album.completed {
        border-inline-start-color: #0b6b3a;
        background: #e6f4ea;
      }

      .status {
        margin: 0;
        font-size: 0.875rem;
        font-weight: 700;
        color: #3c4043;
      }

      .completed .status {
        color: #0b6b3a;
      }

      .figures {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 0.5rem;
        margin: 0;
      }

      .figures dt {
        font-size: 0.8125rem;
        color: #3c4043;
      }

      .figures dd {
        margin: 0;
        font-size: 1.125rem;
        font-weight: 700;
      }

      .sort {
        display: inline-flex;
        flex-direction: column;
        gap: 0.25rem;
        margin-block-end: 1rem;
        font-weight: 600;
      }

      .toolbar {
        display: grid;
        gap: 0.75rem;
        margin-block-end: 0.75rem;
      }

      .search {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        font-weight: 600;
      }

      .search input {
        min-height: 2.75rem;
        padding: 0 0.75rem;
        font: inherit;
        font-weight: 400;
        color: #202124;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
      }

      .toolbar .sort {
        margin-block-end: 0;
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
        color: #202124;
        text-align: center;
        background: #e8eaed;
        border-radius: 999px;
      }

      .results {
        margin: 0.75rem 0 1rem;
        color: #3c4043;
      }

      .sort select,
      .remove {
        min-height: 2.75rem;
        padding: 0 0.75rem;
        font: inherit;
        color: #202124;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
      }

      .remove {
        cursor: pointer;
        color: #8c1d18;
        border-color: #8c1d18;
        border-radius: 999px;
      }

      .progress {
        margin: 0;
        color: #3c4043;
      }

      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem 1rem;
        align-items: center;
        margin-block-start: auto;
      }

      .actions a {
        display: inline-flex;
        align-items: center;
        min-height: 2.75rem;
      }

      .actions .primary {
        padding: 0 1rem;
        font-weight: 700;
        color: #fff;
        text-decoration: none;
        background: #1a3d7c;
        border-radius: 999px;
      }

      .empty {
        padding: 1.5rem;
        text-align: center;
        border: 2px dashed #5f6368;
        border-radius: 0.5rem;
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }

      @media (min-width: 40rem) {
        .toolbar {
          grid-template-columns: 2fr 1fr;
          align-items: end;
        }

        .summary {
          grid-template-columns: repeat(4, 1fr);
        }
      }
    `
  ]
})
export class MySpaceComponent {
  private readonly store = inject(DemoCollectionStore);

  readonly albums = computed(() => {
    const quantities = this.store.quantities();
    const pending = this.store.pendingQuantities();
    const exchangedIds = this.store.exchangedStickerIds();
    const added = this.store.addedAlbumIds();
    return entries.filter((entry) => added.has(entry.id)).map((entry) => {
      let owned = 0;
      let duplicates = 0;
      let incoming = 0;
      let exchanged = 0;
      for (const id of entry.stickerIds) {
        incoming += pending.get(id) ?? 0;
        if (exchangedIds.has(id)) exchanged++;
        const quantity = quantities.get(id) ?? 0;
        if (quantity > 0) owned++;
        if (quantity > 1) duplicates += quantity - 1;
      }
      const total = entry.stickerIds.length;
      const status: AlbumStatus =
        owned === 0 ? 'not-started' : owned === total ? 'completed' : 'in-progress';
      return {
        id: entry.id,
        title: entry.title,
        owned,
        duplicates,
        incoming,
        exchanged,
        total,
        status,
        percent: total === 0 ? 0 : Math.round((owned / total) * 100)
      };
    });
  });

  readonly sortOptions: readonly { value: SortKey; label: string }[] = [
    { value: 'title-asc', label: 'Título (A–Z)' },
    { value: 'title-desc', label: 'Título (Z–A)' },
    { value: 'progress-desc', label: 'Progreso (mayor a menor)' },
    { value: 'progress-asc', label: 'Progreso (menor a mayor)' }
  ];
  readonly statusLabels: Record<AlbumStatus, string> = {
    'not-started': 'Sin empezar',
    'in-progress': 'En progreso',
    completed: 'Completado'
  };
  readonly sort = signal<SortKey>('title-asc');

  /** Solo presentación: no altera el estado compartido ni el catálogo. */
  readonly sortedAlbums = computed(() => {
    const key = this.sort();
    const byTitle = (a: { title: string }, b: { title: string }) => a.title.localeCompare(b.title, 'es');
    return [...this.albums()].sort((a, b) => {
      switch (key) {
        case 'title-desc':
          return byTitle(b, a);
        case 'progress-desc':
          return b.percent - a.percent || byTitle(a, b);
        case 'progress-asc':
          return a.percent - b.percent || byTitle(a, b);
        default:
          return byTitle(a, b);
      }
    });
  });

  readonly query = signal('');
  readonly statusFilter = signal<StatusFilter>('all');
  readonly statusFilters: readonly { value: StatusFilter; label: string }[] = [
    { value: 'all', label: 'Todos' },
    { value: 'not-started', label: 'Sin empezar' },
    { value: 'in-progress', label: 'En progreso' },
    { value: 'completed', label: 'Completados' }
  ];

  /** Álbumes que cumplen la búsqueda (título, sin tildes ni mayúsculas); sirve de base para los contadores de estado. */
  private readonly matchingQuery = computed(() => {
    const term = normalize(this.query());
    const list = this.sortedAlbums();
    // Con un solo álbum los controles no se muestran, así que no se aplican filtros ocultos.
    return term && this.albums().length > 1 ? list.filter((album) => normalize(album.title).includes(term)) : list;
  });

  readonly statusCounts = computed<Record<StatusFilter, number>>(() => {
    const counts = { all: 0, 'not-started': 0, 'in-progress': 0, completed: 0 };
    for (const album of this.matchingQuery()) {
      counts.all++;
      counts[album.status]++;
    }
    return counts;
  });

  readonly visibleAlbums = computed(() => {
    const status = this.statusFilter();
    const list = this.matchingQuery();
    return status === 'all' || this.albums().length <= 1 ? list : list.filter((album) => album.status === status);
  });

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly injector = inject(Injector);

  /** Limpia búsqueda y filtro; tras el render devuelve el foco al campo de búsqueda, sin desplazar la página. */
  clearFilters(): void {
    this.query.set('');
    this.statusFilter.set('all');
    afterNextRender(
      () => this.searchInput()?.nativeElement.focus({ preventScroll: true }),
      { injector: this.injector }
    );
  }

  /** Retirar no toca las cantidades: solo quita el álbum de Mi espacio. */
  remove(albumId: string): void {
    this.store.removeAlbum(albumId);
  }

  readonly overall = computed(() => {
    const list = this.albums();
    const owned = list.reduce((sum, album) => sum + album.owned, 0);
    const total = list.reduce((sum, album) => sum + album.total, 0);
    return {
      albums: list.length,
      owned,
      total,
      duplicates: list.reduce((sum, album) => sum + album.duplicates, 0),
      incoming: list.reduce((sum, album) => sum + album.incoming, 0),
      exchanged: list.reduce((sum, album) => sum + album.exchanged, 0),
      percent: total === 0 ? 0 : Math.round((owned / total) * 100)
    };
  });
}
