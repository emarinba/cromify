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
import { DemoCoverComponent } from '../catalog-demo/demo-cover.component';
import { DemoProfileStore } from '../profile/demo-profile-store';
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
  imports: [RouterLink, DemoTradesComponent, DemoCoverComponent],
  template: `
    <section aria-labelledby="my-space-heading">
      <header class="profile">
        <span class="avatar" aria-hidden="true">{{ initial() }}</span>
        <div class="who">
          <h2 id="my-space-heading">{{ profile.displayName() }}</h2>
          <a class="edit" routerLink="/private/profile">Editar perfil</a>
        </div>
        <div class="trades-link"><app-demo-trades label="Cambios en marcha" /></div>
      </header>

      <h3 class="visually-title">Mis álbumes</h3>
      @if (albums().length === 0) {
        <div class="empty">
          <p>No tienes álbumes asociados.</p>
          <a class="primary" routerLink="/">Buscar un álbum en el catálogo</a>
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
              <a class="cover-link" [routerLink]="['/albums', album.id, 'collection']" [attr.aria-label]="'Abrir mis cromos: ' + album.title">
                <app-demo-cover [albumId]="album.id" [title]="album.title" />
              </a>
              <h4>{{ album.title }}</h4>
              <p class="status">{{ statusLabels[album.status] }}</p>
              <dl class="figures">
                <div>
                  <dt>Los tengo</dt>
                  <dd>{{ album.owned }}</dd>
                </div>
                <div>
                  <dt>Me faltan</dt>
                  <dd>{{ album.missing }}</dd>
                </div>
                <div>
                  <dt>Repetidos</dt>
                  <dd>{{ album.duplicates }}</dd>
                </div>
                <div>
                  <dt>Conseguidos</dt>
                  <dd>{{ album.obtained }}</dd>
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
                  Abrir mis cromos<span class="sr-only">: {{ album.title }}</span>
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
      .profile {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem 1rem;
        margin-block-end: 1rem;
      }

      .avatar {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 3.5rem;
        height: 3.5rem;
        font-size: 1.5rem;
        font-weight: 800;
        color: #fff;
        background: #1a3d7c;
        border-radius: 50%;
      }

      .who {
        flex: 1 1 10rem;
      }

      .who h2 {
        margin: 0;
      }

      .edit {
        display: inline-block;
        min-height: 2.75rem;
        line-height: 2.75rem;
      }

      .cover-link {
        display: block;
        width: 5rem;
      }

      .visually-title {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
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
  protected readonly profile = inject(DemoProfileStore);
  protected readonly initial = computed(() => this.profile.displayName().trim().charAt(0).toUpperCase() || '?');

  readonly albums = computed(() => {
    const ownedIds = this.store.ownedIds();
    const extras = this.store.extras();
    const obtainedIds = this.store.obtainedIds();
    const added = this.store.addedAlbumIds();
    return entries.filter((entry) => added.has(entry.id)).map((entry) => {
      let owned = 0;
      let duplicates = 0;
      let obtained = 0;
      let missing = 0;
      for (const id of entry.stickerIds) {
        if (obtainedIds.has(id)) obtained++;
        if (ownedIds.has(id)) owned++;
        else if (!obtainedIds.has(id)) missing++;
        duplicates += extras.get(id) ?? 0;
      }
      const total = entry.stickerIds.length;
      const status: AlbumStatus =
        owned === 0 ? 'not-started' : owned === total ? 'completed' : 'in-progress';
      return {
        id: entry.id,
        title: entry.title,
        owned,
        duplicates,
        obtained,
        missing,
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
}
