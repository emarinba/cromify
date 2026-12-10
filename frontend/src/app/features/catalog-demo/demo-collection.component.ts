import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { demoAlbums } from './demo-albums';
import { DemoAlbumContent, childSections, childStickers, getDemoAlbumContent, sectionPath, stickerIdsInSubtree } from './demo-stickers';
import { DemoCollectionStore } from './demo-collection-store';
import { getDemoAlbumPages } from './demo-album-pages';
import { DemoAlbumBookComponent } from './demo-album-book.component';

type ViewKey = 'all' | 'missing' | 'owned' | 'duplicates';

@Component({
  selector: 'app-demo-collection',
  standalone: true,
  imports: [RouterLink, DemoAlbumBookComponent],
  template: `
    <section aria-labelledby="collection-heading">
      @if (album(); as currentAlbum) {
        <a class="back-link" [routerLink]="['/albums', currentAlbum.id]">Volver al álbum</a>
        <h2 id="collection-heading">Mi colección: {{ currentAlbum.title }}</h2>
        <p class="note">Demostración: los cambios se conservan solo mientras la aplicación siga abierta y no se guardan.</p>
        <p><a [routerLink]="['/albums', currentAlbum.id, 'missing']">Ver qué cromos faltan a otros coleccionistas</a></p>

        <div class="sharing" role="group" aria-labelledby="sharing-heading">
          <h3 id="sharing-heading">Compartir mis faltantes de {{ currentAlbum.title }}</h3>
          <label class="sharing-toggle">
            <input
              type="checkbox"
              [checked]="sharing()"
              (change)="store.setSharingMissing(currentAlbum.id, $any($event.target).checked)"
              aria-describedby="sharing-help"
            />
            <span>Compartir los cromos que me faltan de {{ currentAlbum.title }}</span>
          </label>
          <p class="sharing-state">
            {{ sharing() ? 'Activado: otros participantes pueden consultar tus faltantes de este álbum.' : 'Desactivado: nadie puede consultar tus faltantes de este álbum.' }}
          </p>
          <p id="sharing-help" class="note">
            Es voluntario y se decide por álbum. Si lo desactivas, tus faltantes dejan de poder consultarse en futuras
            consultas; no se puede deshacer lo que alguien ya haya visto. No incluye chat ni contacto directo.
          </p>
        </div>

        <div class="summary" role="group" aria-label="Resumen de progreso">
          <p><strong>{{ owned() }}</strong> conseguidos</p>
          <p><strong>{{ pending() }}</strong> pendientes</p>
          <p><strong>{{ duplicates() }}</strong> repetidos</p>
          <p><strong>{{ percent() }}%</strong> completado</p>
          <div
            class="bar"
            role="progressbar"
            aria-label="Progreso de la colección"
            aria-valuemin="0"
            aria-valuemax="100"
            [attr.aria-valuenow]="percent()"
          >
            <span class="fill" [style.width.%]="percent()"></span>
          </div>
        </div>

        @if (pages().length > 0) {
          <div class="modes" role="group" aria-label="Modo de visualización">
            <button type="button" class="view" [attr.aria-pressed]="mode() === 'collection'" (click)="mode.set('collection')">
              Colección
            </button>
            <button type="button" class="view" [attr.aria-pressed]="mode() === 'album'" (click)="mode.set('album')">
              Álbum
            </button>
          </div>
        }

        @if (mode() === 'album' && pages().length > 0) {
          <app-demo-album-book [pages]="pages()" [quantities]="quantities()" (quantityChange)="change($event.id, $event.delta)" />
        } @else {
          <nav class="crumbs" aria-label="Ubicación en el álbum">
            <ol>
              <li>
                @if (path().length === 0) {
                  <span aria-current="location">Álbum completo</span>
                } @else {
                  <button type="button" class="crumb" (click)="goTo(null)">Álbum completo</button>
                }
              </li>
              @for (node of path(); track node.id; let last = $last) {
                <li>
                  @if (last) {
                    <span aria-current="location">{{ node.title }}</span>
                  } @else {
                    <button type="button" class="crumb" (click)="goTo(node.id)">{{ node.title }}</button>
                  }
                </li>
              }
            </ol>
            @if (path().length > 0) {
              <button type="button" class="up" (click)="goUp()">Subir un nivel</button>
            }
          </nav>

          <h3 id="level-heading" tabindex="-1" class="level">
            {{ currentSection()?.title ?? 'Raíz del álbum' }}
            @if (currentSection()?.code) {
              <span class="code">({{ currentSection()?.code }})</span>
            }
          </h3>

          @if (sections().length > 0) {
            <h4 class="sub">{{ currentSection() ? 'Subsecciones' : 'Secciones' }}</h4>
            <ul class="sections">
              @for (section of sections(); track section.id) {
                <li>
                  <button type="button" class="section" (click)="goTo(section.id)">
                    <span class="section-title">{{ section.title }}</span>
                    <span class="section-progress">
                      {{ sectionProgress(section.id).owned }} de {{ sectionProgress(section.id).total }} conseguidos
                    </span>
                    <span class="section-bar" aria-hidden="true">
                      <span [style.width.%]="sectionProgress(section.id).percent"></span>
                    </span>
                  </button>
                </li>
              }
            </ul>
          }

          @if (levelStickers().length === 0) {
            <p class="empty-level">Este nivel no tiene cromos propios.</p>
          } @else {
            <h4 class="sub">Cromos de este nivel</h4>
            <div class="toolbar">
              <div class="views" role="group" aria-label="Vista de la colección">
                @for (view of views; track view.key) {
                  <button
                    type="button"
                    class="view"
                    [attr.aria-pressed]="filter() === view.key"
                    (click)="filter.set(view.key)"
                  >
                    {{ view.label }} <span class="count">{{ counts()[view.key] }}</span>
                  </button>
                }
              </div>

              <div class="search-row">
                <label class="field">
                  <span>Buscar por código o nombre</span>
                  <input
                    type="search"
                    autocomplete="off"
                    placeholder="Ej.: A-02 o Cromo"
                    [value]="query()"
                    (input)="query.set($any($event.target).value)"
                  />
                </label>
                <label class="field">
                  <span>Ordenar</span>
                  <select [value]="order()" (change)="order.set($any($event.target).value)">
                    <option value="asc">Orden del álbum</option>
                    <option value="desc">Orden inverso</option>
                  </select>
                </label>
              </div>
            </div>

            <p class="results" role="status" aria-live="polite">
              Mostrando {{ visible().length }} de {{ levelStickers().length }} cromos de este nivel
            </p>

            @if (visible().length === 0) {
              <div class="empty">
                <p>
                  @if (query().trim()) {
                    No hay cromos que coincidan con «{{ query().trim() }}» en esta vista.
                  } @else {
                    No hay cromos en esta vista todavía.
                  }
                </p>
                @if (query() || filter() !== 'all') {
                  <button type="button" class="clear" (click)="resetFilters()">Quitar búsqueda y filtros</button>
                }
              </div>
            } @else {
              <ul class="grid">
                @for (sticker of visible(); track sticker.id) {
                  <li [attr.data-id]="sticker.id">
                    <div
                      class="sticker"
                      [class.owned]="quantityOf(sticker.id) === 1"
                      [class.duplicate]="quantityOf(sticker.id) >= 2"
                    >
                      @if (sticker.visibleCode) {
                        <span class="badge">{{ sticker.visibleCode }}</span>
                      }
                      <span class="art" aria-hidden="true">{{ sticker.visibleCode ?? '–' }}</span>
                      <span class="name">{{ sticker.title }}</span>
                      <span class="state">
                        {{ stateLabel(quantityOf(sticker.id)) }}
                        @if (quantityOf(sticker.id) >= 2) {
                          ×{{ quantityOf(sticker.id) }}
                        }
                      </span>
                      <div class="controls">
                        <button
                          type="button"
                          class="step dec"
                          [disabled]="quantityOf(sticker.id) === 0"
                          [attr.aria-label]="'Reducir cantidad de ' + sticker.title"
                          (click)="change(sticker.id, -1, $event)"
                        >
                          −
                        </button>
                        <output [attr.aria-label]="'Cantidad de ' + sticker.title">{{ quantityOf(sticker.id) }}</output>
                        <button
                          type="button"
                          class="step inc"
                          [attr.aria-label]="'Aumentar cantidad de ' + sticker.title"
                          (click)="change(sticker.id, 1, $event)"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </li>
                }
              </ul>
            }
          }
        }
      } @else {
        <a class="back-link" routerLink="/">Volver al catálogo</a>
        <h2 id="collection-heading">Álbum no encontrado</h2>
        <p>No existe un álbum con ese identificador en el catálogo de demostración.</p>
      }
    </section>
  `,
  styles: [
    `
      .back-link {
        display: inline-block;
        margin-block-end: 1rem;
      }

      .note {
        color: #5f6368;
      }

      .sharing {
        margin-block: 1rem;
        padding: 1rem;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
      }

      .sharing h3 {
        margin: 0 0 0.5rem;
      }

      .sharing-toggle {
        display: flex;
        gap: 0.75rem;
        align-items: center;
        min-height: 2.75rem;
        font-weight: 600;
      }

      .sharing-toggle input {
        width: 1.5rem;
        height: 1.5rem;
      }

      .sharing-state {
        margin: 0.25rem 0;
        font-weight: 700;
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

      .fill {
        display: block;
        height: 100%;
        background: #0b6b3a;
      }

      .modes {
        display: flex;
        gap: 0.5rem;
        margin-block-start: 1.5rem;
      }

      .crumbs {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        margin-block-start: 1.5rem;
      }

      .crumbs ol {
        display: flex;
        flex-wrap: wrap;
        gap: 0.25rem;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .crumbs li + li::before {
        content: '›';
        margin-inline-end: 0.25rem;
      }

      .crumbs [aria-current] {
        font-weight: 700;
      }

      .crumb,
      .up {
        min-height: 2.75rem;
        padding: 0 0.5rem;
        font: inherit;
        color: #1a3d7c;
        cursor: pointer;
        touch-action: manipulation;
        background: none;
        border: 0;
        text-decoration: underline;
      }

      .up {
        padding: 0 1rem;
        color: #202124;
        text-decoration: none;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 999px;
      }

      .level {
        margin: 0.5rem 0 0;
        font-size: 1.375rem;
      }

      .level:focus {
        outline: none;
      }

      .level:focus-visible {
        outline: 2px solid #1a3d7c;
        outline-offset: 2px;
      }

      .code {
        font-weight: 400;
        color: #5f6368;
      }

      .sub {
        margin: 1.25rem 0 0;
        font-size: 1rem;
      }

      .sections {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
        gap: 0.75rem;
        margin: 0.5rem 0 0;
        padding: 0;
        list-style: none;
      }

      .section {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        width: 100%;
        min-height: 2.75rem;
        padding: 0.75rem;
        font: inherit;
        text-align: start;
        color: #202124;
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 1px solid #5f6368;
        border-inline-start: 6px solid #1a3d7c;
        border-radius: 0.375rem;
      }

      .section-title {
        font-weight: 700;
      }

      .section-progress {
        font-size: 0.875rem;
        color: #3c4043;
      }

      .section-bar {
        height: 0.5rem;
        overflow: hidden;
        background: #e8eaed;
        border-radius: 0.25rem;
      }

      .section-bar > span {
        display: block;
        height: 100%;
        background: #0b6b3a;
      }

      .empty-level {
        margin-block-start: 1rem;
        color: #3c4043;
      }

      .toolbar {
        display: grid;
        gap: 1rem;
        margin-block-start: 1.5rem;
      }

      .views {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }

      .view,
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

      .view[aria-pressed='true'] {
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

      .search-row {
        display: grid;
        grid-template-columns: 1fr;
        gap: 0.75rem;
      }

      .field {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        font-weight: 600;
      }

      .field input,
      .field select {
        min-height: 2.75rem;
        padding: 0 0.75rem;
        font: inherit;
        font-weight: 400;
        color: #202124;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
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

      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
        gap: 0.75rem;
        margin: 1rem 0 0;
        padding: 0;
        list-style: none;
      }

      .sticker {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.25rem;
        width: 100%;
        height: 100%;
        padding: 0.5rem;
        color: #202124;
        background: #fff;
        border: 2px dashed #5f6368;
        border-radius: 0.75rem;
      }

      .sticker.owned {
        color: #0b3d22;
        background: #e6f4ea;
        border: 2px solid #0b6b3a;
      }

      .sticker.duplicate {
        color: #4a2a00;
        background: #fff3d6;
        border: 3px double #b06000;
        box-shadow: 4px 4px 0 #b06000;
      }

      .badge {
        align-self: flex-start;
        padding: 0.125rem 0.5rem;
        font-size: 0.75rem;
        font-weight: 700;
        color: #fff;
        background: #3c4043;
        border-radius: 999px;
      }

      .owned .badge {
        background: #0b6b3a;
      }

      .duplicate .badge {
        background: #8a4b00;
      }

      .art {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        aspect-ratio: 4 / 3;
        font-size: 2rem;
        font-weight: 800;
        color: #5f6368;
        background: repeating-linear-gradient(45deg, #f1f3f4, #f1f3f4 6px, #e8eaed 6px, #e8eaed 12px);
        border-radius: 0.5rem;
        opacity: 0.8;
      }

      .owned .art,
      .duplicate .art {
        color: inherit;
        background: rgba(255, 255, 255, 0.7);
        opacity: 1;
      }

      .controls {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin-block-start: auto;
      }

      .controls output {
        min-width: 1.5rem;
        font-weight: 700;
        text-align: center;
      }

      .step {
        width: 2.75rem;
        height: 2.75rem;
        padding: 0;
        font: inherit;
        font-size: 1.25rem;
        line-height: 1;
        color: #202124;
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
      }

      .step:disabled {
        color: #80868b;
        cursor: not-allowed;
        border-color: #bdc1c6;
      }

      .name {
        font-size: 0.875rem;
      }

      .state {
        font-size: 0.875rem;
        font-weight: 600;
      }

      @media (min-width: 40rem) {
        .summary {
          grid-template-columns: repeat(4, 1fr);
        }

        .grid {
          grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
        }

        .search-row {
          grid-template-columns: 2fr 1fr;
        }
      }
    `
  ]
})
export class DemoCollectionComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected readonly store = inject(DemoCollectionStore);
  /** El parámetro se observa: Angular reutiliza el componente si solo cambia `albumId`. */
  private readonly albumId = toSignal(this.route.paramMap.pipe(map((params) => params.get('albumId'))), {
    initialValue: this.route.snapshot.paramMap.get('albumId')
  });
  readonly album = computed(() => demoAlbums.find((item) => item.id === this.albumId()));
  protected readonly sharing = computed(() => {
    const album = this.album();
    return !!album && this.store.sharingAlbumIds().has(album.id);
  });
  readonly content = computed<DemoAlbumContent>(() => {
    const album = this.album();
    return album ? getDemoAlbumContent(album.id) : { sections: [], stickers: [] };
  });
  readonly stickers = computed(() => this.content().stickers);

  readonly views: readonly { key: ViewKey; label: string }[] = [
    { key: 'all', label: 'Todos' },
    { key: 'missing', label: 'Faltan' },
    { key: 'owned', label: 'Conseguidos' },
    { key: 'duplicates', label: 'Repetidos' }
  ];
  readonly filter = signal<ViewKey>('all');
  readonly query = signal('');
  readonly order = signal<'asc' | 'desc'>('asc');

  /** Nivel actual: null es la raíz del álbum; si no, el id de una sección. */
  readonly currentId = signal<string | null>(this.initialSection());
  readonly path = computed(() => sectionPath(this.content(), this.currentId()));
  readonly currentSection = computed(() => this.path().at(-1) ?? null);
  readonly sections = computed(() => childSections(this.content(), this.currentId()));
  readonly levelStickers = computed(() => childStickers(this.content(), this.currentId()));
  readonly mode = signal<'collection' | 'album'>('collection');
  readonly pages = computed(() => {
    const album = this.album();
    return album ? getDemoAlbumPages(album.id, this.stickers()) : [];
  });

  protected readonly quantities = this.store.quantities;

  /** Al cambiar de álbum se descarta el estado visual del anterior (sección, filtros, orden y vista). */
  private shownAlbumId = this.albumId();
  private readonly resetOnAlbumChange = effect(() => {
    const id = this.albumId();
    if (id === this.shownAlbumId) return;
    this.shownAlbumId = id;
    untracked(() => {
      this.currentId.set(null);
      this.resetFilters();
      this.order.set('asc');
      this.mode.set('collection');
    });
  });

  readonly owned = computed(() => {
    const quantities = this.quantities();
    return this.stickers().filter((sticker) => (quantities.get(sticker.id) ?? 0) > 0).length;
  });
  readonly pending = computed(() => this.stickers().length - this.owned());
  readonly duplicates = computed(() => {
    const quantities = this.quantities();
    let extra = 0;
    for (const sticker of this.stickers()) {
      const quantity = quantities.get(sticker.id) ?? 0;
      if (quantity > 1) extra += quantity - 1;
    }
    return extra;
  });
  readonly percent = computed(() =>
    this.stickers().length === 0 ? 0 : Math.round((this.owned() / this.stickers().length) * 100)
  );

  readonly counts = computed<Record<ViewKey, number>>(() => {
    const quantities = this.quantities();
    const level = this.levelStickers();
    const counts = { all: level.length, missing: 0, owned: 0, duplicates: 0 };
    for (const sticker of level) {
      const quantity = quantities.get(sticker.id) ?? 0;
      if (quantity === 0) counts.missing++;
      else counts.owned++;
      if (quantity > 1) counts.duplicates++;
    }
    return counts;
  });

  readonly visible = computed(() => {
    const quantities = this.quantities();
    const filter = this.filter();
    const term = this.query().trim().toLowerCase();
    const direction = this.order() === 'asc' ? 1 : -1;
    return this.levelStickers()
      .filter((sticker) => {
        const quantity = quantities.get(sticker.id) ?? 0;
        if (filter === 'missing' && quantity !== 0) return false;
        if (filter === 'owned' && quantity < 1) return false;
        if (filter === 'duplicates' && quantity < 2) return false;
        return (
          !term ||
          (sticker.visibleCode?.toLowerCase().includes(term) ?? false) ||
          sticker.title.toLowerCase().includes(term)
        );
      })
      .sort((a, b) => (a.sortOrder - b.sortOrder) * direction);
  });

  sectionProgress(sectionId: string): { owned: number; total: number; percent: number } {
    const quantities = this.quantities();
    const ids = stickerIdsInSubtree(this.content(), sectionId);
    const owned = ids.filter((id) => (quantities.get(id) ?? 0) > 0).length;
    return { owned, total: ids.length, percent: ids.length === 0 ? 0 : Math.round((owned / ids.length) * 100) };
  }

  goTo(sectionId: string | null): void {
    this.currentId.set(sectionId);
    this.resetFilters();
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLElement>('#level-heading')?.focus(),
      { injector: this.injector }
    );
  }

  goUp(): void {
    this.goTo(this.currentSection()?.parentId ?? null);
  }

  /** Sección inicial opcional indicada en la URL (?section=); se ignora si no existe. */
  private initialSection(): string | null {
    const id = this.route.snapshot.queryParamMap.get('section');
    return id !== null && this.content().sections.some((section) => section.id === id) ? id : null;
  }

  resetFilters(): void {
    this.query.set('');
    this.filter.set('all');
  }

  quantityOf(id: string): number {
    return this.quantities().get(id) ?? 0;
  }

  stateLabel(quantity: number): string {
    if (quantity === 0) return 'Me falta';
    return quantity === 1 ? 'Lo tengo' : 'Repetidos';
  }

  change(id: string, delta: 1 | -1, event?: Event): void {
    const button = event?.currentTarget instanceof HTMLButtonElement ? event.currentTarget : null;
    const index = button ? this.cardIndex(button) : -1;

    this.store.change(id, delta);

    if (button && index >= 0) {
      afterNextRender(() => this.restoreFocus(id, delta, index), { injector: this.injector });
    }
  }

  /** Posición de la tarjeta del botón dentro de la cuadrícula actual, o -1. */
  private cardIndex(button: HTMLElement): number {
    const cards = Array.from<Element>(this.host.nativeElement.querySelectorAll('.grid > li'));
    return cards.indexOf(button.closest('li') as Element);
  }

  /**
   * Tras un cambio, devuelve el foco a un control disponible:
   * - Si la tarjeta sigue visible, se queda en el mismo botón (o en el otro si el pulsado quedó deshabilitado).
   * - Si la tarjeta salió del filtro, pasa a la tarjeta que ocupa su posición (o la anterior).
   * - Si no queda ninguna tarjeta, pasa al filtro activo.
   */
  private restoreFocus(id: string, delta: 1 | -1, index: number): void {
    const grid: Element | null = this.host.nativeElement.querySelector('.grid');
    const sameKind = delta === 1 ? '.inc' : '.dec';
    const otherKind = delta === 1 ? '.dec' : '.inc';

    const card = grid?.querySelector(`li[data-id="${CSS.escape(id)}"]`);
    if (card) {
      const same = card.querySelector<HTMLButtonElement>(sameKind);
      const other = card.querySelector<HTMLButtonElement>(otherKind);
      const target = same && !same.disabled ? same : other;
      target?.focus();
      return;
    }

    const cards = grid ? Array.from(grid.querySelectorAll('li')) : [];
    const neighbor = cards[index] ?? cards[index - 1];
    if (neighbor) {
      const target = neighbor.querySelector<HTMLButtonElement>(sameKind);
      (target && !target.disabled ? target : neighbor.querySelector<HTMLButtonElement>('.inc'))?.focus();
      return;
    }

    this.host.nativeElement.querySelector<HTMLButtonElement>('.view[aria-pressed="true"]')?.focus();
  }
}
