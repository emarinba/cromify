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
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { demoAlbums } from './demo-albums';
import {
  DemoAlbumContent,
  DemoSection,
  DemoSticker,
  childSections,
  childStickers,
  getDemoAlbumContent,
  sectionPath,
  stickerIdsInSubtree
} from './demo-stickers';
import { DemoCollectionStore, StickerPendingItem, StickerTradeLink, TradeDirection } from './demo-collection-store';
import { getDemoAlbumPages } from './demo-album-pages';
import { DemoAlbumBookComponent } from './demo-album-book.component';
import { DemoTradesComponent } from './demo-trades.component';

const NEW_TRADE = '__new';

type ViewKey = 'all' | 'missing' | 'owned' | 'duplicates' | 'exchanged';
type CardState = 'missing' | 'owned' | 'exchanged';

/** Nodo ya filtrado de la jerarquía: lo que se pinta en cada acordeón. */
interface SectionNode {
  readonly section: DemoSection;
  readonly depth: number;
  readonly children: readonly SectionNode[];
  /** Cromos propios de la sección que superan búsqueda y filtros. */
  readonly stickers: readonly DemoSticker[];
  /** Progreso de toda la subsección, independiente de filtros. */
  readonly owned: number;
  readonly total: number;
  readonly percent: number;
  readonly exchanged: number;
  /** Cromos de toda la subsección que superan búsqueda y filtros. */
  readonly matches: number;
}

@Component({
  selector: 'app-demo-collection',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet, DemoAlbumBookComponent, DemoTradesComponent],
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
          <p><strong>{{ missing() }}</strong> faltan</p>
          <p><strong>{{ duplicates() }}</strong> repetidos</p>
          <p><strong>{{ exchangedCount() }}</strong> cambiados</p>
          <p><strong>{{ incomingUnits() }}</strong> unidades a recibir</p>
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

        <div class="top-actions">
          @if (pages().length > 0) {
            <div class="modes" role="group" aria-label="Modo de visualización">
              <button type="button" class="view" [attr.aria-pressed]="mode() === 'collection'" (click)="mode.set('collection'); notice.set(null)">
                Colección
              </button>
              <button type="button" class="view" [attr.aria-pressed]="mode() === 'album'" (click)="mode.set('album'); notice.set(null)">
                Álbum
              </button>
            </div>
          }
          <app-demo-trades [albumId]="currentAlbum.id" label="Cambios de este álbum" />
        </div>

        @if (mode() === 'album' && pages().length > 0) {
          @if (notice(); as current) {
            <p class="msg" role="alert">{{ current.text }}</p>
          }
          <app-demo-album-book [pages]="pages()" [quantities]="quantities()" [pendingQuantities]="pendingQuantities()" (quantityChange)="change($event.id, $event.delta)" />
        } @else {
          <div class="toolbar">
            <div class="views" role="group" aria-label="Filtrar cromos">
              @for (view of views; track view.key) {
                <button
                  type="button"
                  class="view"
                  [attr.aria-pressed]="filter() === view.key"
                  (click)="setFilter(view.key)"
                >
                  {{ view.label }} <span class="count">{{ counts()[view.key] }}</span>
                </button>
              }
            </div>

            @for (attr of attributeFilters(); track attr.name) {
              <div class="views" role="group" [attr.aria-label]="'Filtrar por ' + attr.name.toLowerCase()">
                <span class="attr-name">{{ attr.name }}:</span>
                <button
                  type="button"
                  class="view"
                  [attr.aria-pressed]="!attributeValues()[attr.name]"
                  (click)="setAttribute(attr.name, null)"
                >
                  Todas
                </button>
                @for (value of attr.values; track value) {
                  <button
                    type="button"
                    class="view"
                    [attr.aria-pressed]="attributeValues()[attr.name] === value"
                    (click)="setAttribute(attr.name, value)"
                  >
                    {{ value }}
                  </button>
                }
              </div>
            }

            <div class="search-row">
              <label class="field">
                <span>Buscar por código o nombre</span>
                <input
                  type="search"
                  autocomplete="off"
                  placeholder="Ej.: A-02 o Cromo"
                  [value]="query()"
                  (input)="setQuery($any($event.target).value)"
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

            @if (content().sections.length > 0) {
              <div class="expand-row" role="group" aria-label="Secciones">
                <button type="button" class="view" (click)="expandAll()">Expandir todo</button>
                <button type="button" class="view" (click)="collapseAll()">Contraer todo</button>
              </div>
            }
          </div>

          <p class="results" role="status" aria-live="polite">
            @if (filtering()) {
              {{ visibleTotal() }} cromos coinciden con la búsqueda y los filtros
            } @else {
              {{ stickers().length }} cromos en el álbum
            }
          </p>

          @if (filtering() && visibleTotal() === 0) {
            <div class="empty">
              <p>
                @if (query().trim()) {
                  No hay cromos que coincidan con «{{ query().trim() }}» en esta vista.
                } @else {
                  No hay cromos en esta vista todavía.
                }
              </p>
              <button type="button" class="clear" (click)="resetFilters()">Quitar búsqueda y filtros</button>
            </div>
          } @else {
            @if (rootStickers().length > 0) {
              @if (tree().length > 0) {
                <h3 class="root-title">Cromos generales</h3>
              }
              <ng-container [ngTemplateOutlet]="grid" [ngTemplateOutletContext]="{ stickers: rootStickers() }" />
            }

            <div class="tree">
              <ng-container [ngTemplateOutlet]="nodes" [ngTemplateOutletContext]="{ list: tree() }" />
            </div>
          }

          <ng-template #nodes let-list="list">
            @for (node of list; track node.section.id) {
              <section class="acc" [attr.data-section]="node.section.id" [style.--depth]="node.depth">
                <h3 class="acc-head">
                  <button
                    type="button"
                    class="acc-button"
                    [attr.aria-expanded]="isOpen(node.section.id)"
                    [attr.aria-controls]="'panel-' + node.section.id"
                    (click)="toggle(node.section.id)"
                  >
                    <span class="chevron" aria-hidden="true">{{ isOpen(node.section.id) ? '▾' : '▸' }}</span>
                    <span class="acc-title">
                      {{ node.section.title }}
                      @if (node.section.code) {
                        <span class="code">({{ node.section.code }})</span>
                      }
                    </span>
                    <span class="acc-progress">
                      {{ node.owned }}/{{ node.total }} · {{ node.percent }}%
                      @if (node.exchanged > 0) {
                        · ⇄ {{ node.exchanged }}
                      }
                      @if (filtering()) {
                        · <strong>{{ node.matches }} {{ node.matches === 1 ? 'resultado' : 'resultados' }}</strong>
                      }
                    </span>
                    <span class="acc-bar" aria-hidden="true"><span [style.width.%]="node.percent"></span></span>
                  </button>
                </h3>
                @if (isOpen(node.section.id)) {
                  <div class="acc-body" [id]="'panel-' + node.section.id">
                    @if (node.stickers.length > 0) {
                      <ng-container [ngTemplateOutlet]="grid" [ngTemplateOutletContext]="{ stickers: node.stickers }" />
                    }
                    <ng-container [ngTemplateOutlet]="nodes" [ngTemplateOutletContext]="{ list: node.children }" />
                  </div>
                }
              </section>
            }
          </ng-template>

          <ng-template #grid let-stickers="stickers">
            <ul class="grid">
              @for (sticker of stickers; track sticker.id) {
                <li [attr.data-id]="sticker.id">
                  <div class="sticker" [attr.data-state]="stateOf(sticker.id)">
                    <button
                      type="button"
                      class="strip miss"
                      data-action="miss"
                      [attr.aria-pressed]="quantityOf(sticker.id) === 0"
                      [attr.aria-label]="missLabel(sticker.id, sticker.title)"
                      [class.confirm]="confirmMissingId() === sticker.id"
                      (click)="markMissing(sticker.id, $event)"
                    >
                      <span aria-hidden="true">✕</span>
                    </button>

                    <div class="body">
                      <div class="art" [style.opacity]="quantityOf(sticker.id) === 0 ? 0.4 : 1">
                        <span class="art-code" aria-hidden="true">{{ sticker.visibleCode ?? '–' }}</span>
                      </div>

                      <p class="meta">
                        <span class="num">{{ sticker.visibleCode ?? '–' }}</span>
                        <span class="name">{{ sticker.title }}</span>
                        @if (itemsOf(sticker.id).length > 0) {
                          <span class="dots" [attr.title]="describe(sticker.id)" role="img" [attr.aria-label]="describe(sticker.id)">
                            @for (item of itemsOf(sticker.id); track item.itemId) {
                              <span class="dot" [style.background]="item.color"></span>
                            }
                          </span>
                        }
                      </p>

                      <div class="qty">
                        <button
                          type="button"
                          class="step"
                          data-action="dec"
                          [disabled]="quantityOf(sticker.id) === 0"
                          [attr.aria-label]="'Reducir cantidad de ' + sticker.title"
                          (click)="change(sticker.id, -1, $event)"
                        >
                          −
                        </button>
                        <output [attr.aria-label]="'Cantidad de ' + sticker.title">{{ quantityOf(sticker.id) }}</output>
                        <button
                          type="button"
                          class="step"
                          data-action="inc"
                          [attr.aria-label]="'Aumentar cantidad de ' + sticker.title"
                          (click)="change(sticker.id, 1, $event)"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        class="swap"
                        data-action="swap"
                        [class.active]="linksOf(sticker.id).length > 0"
                        [attr.aria-expanded]="sheet()?.id === sticker.id"
                        [attr.aria-label]="(quantityOf(sticker.id) === 0 && linksOf(sticker.id).length === 0 ? 'Cambiar: marcar como cambiado ' : 'Cambios de ') + sticker.title"
                        (click)="swapButton(sticker.id, $event)"
                      >
                        <span aria-hidden="true">⇄</span> Cambiar
                      </button>

                      @if (notice()?.id === sticker.id) {
                        <p class="msg" role="alert">{{ notice()?.text }}</p>
                      }
                      @if (confirmMissingId() === sticker.id) {
                        <p class="msg" role="status">
                          Tienes {{ quantityOf(sticker.id) }} ejemplares. Pulsa ✕ otra vez para quitarlos todos, o − para quitar solo uno.
                        </p>
                      }

                      @if (sheet(); as open) {
                        @if (open.id === sticker.id) {
                          <div class="sheet" role="group" [attr.aria-label]="'Cambios de ' + sticker.title">
                            @if (open.mode === 'miss') {
                              <p class="sheet-title">¿Qué recepción quieres quitar?</p>
                            } @else if (open.mode === 'have') {
                              <p class="sheet-title">¿Qué entrega quieres quitar?</p>
                            }
                            @for (item of itemsFor(open); track item.itemId) {
                              <div class="row" [style.--trade]="item.color">
                                <span class="row-name">
                                  <span class="dot" aria-hidden="true" [style.background]="item.color"></span>
                                  {{ item.name }} · {{ item.direction === 'give' ? 'entrego' : 'recibo' }}
                                </span>
                                @if (open.mode === 'cambiar') {
                                <button
                                  type="button"
                                  class="mini"
                                  [disabled]="item.direction === 'give' && quantityOf(sticker.id) === 0"
                                  (click)="completeItem(item.tradeId, item.itemId)"
                                  [attr.aria-label]="(item.direction === 'give' ? 'Confirmar entrega a ' : 'Confirmar recepción de ') + item.name"
                                >
                                  {{ item.direction === 'give' ? 'Entregado' : 'Recibido' }}
                                </button>
                                }
                                <button
                                  type="button"
                                  class="mini remove"
                                  (click)="removeItem(item.tradeId, item.itemId)"
                                  [attr.aria-label]="'Quitar de este cambio: ' + item.name + ', ' + (item.direction === 'give' ? 'entrego' : 'recibo')"
                                >
                                  Quitar
                                </button>
                              </div>
                            } @empty {
                              <p class="sheet-title">Sin cambios pendientes.</p>
                            }

                            @if (open.mode === 'cambiar') {
                              <p class="sheet-title">Añadir a un cambio</p>
                              @if (albumTrades().length > 0) {
                                <div class="chips" role="group" aria-label="Cambio donde anotar">
                                  @for (trade of albumTrades(); track trade.id) {
                                    <button
                                      type="button"
                                      class="chip"
                                      [style.--trade]="trade.color"
                                      [attr.aria-pressed]="effectiveTargetId() === trade.id"
                                      (click)="targetTradeId.set(trade.id)"
                                    >
                                      <span class="dot" aria-hidden="true" [style.background]="trade.color"></span>
                                      {{ trade.name }}
                                    </button>
                                  }
                                  <button
                                    type="button"
                                    class="chip"
                                    [attr.aria-pressed]="effectiveTargetId() === '__new'"
                                    (click)="targetTradeId.set('__new')"
                                  >
                                    + Nuevo
                                  </button>
                                </div>
                              }
                              @if (effectiveTargetId() === '__new') {
                                <input
                                  class="name-input"
                                  type="text"
                                  maxlength="40"
                                  autocomplete="off"
                                  placeholder="Nombre (opcional)"
                                  aria-label="Nombre del cambio nuevo"
                                  [value]="newTradeName()"
                                  (input)="newTradeName.set($any($event.target).value)"
                                />
                              }
                              <div class="choose">
                                <button type="button" class="mini primary" (click)="addExchange(sticker.id, 'receive')">Recibo</button>
                                <button
                                  type="button"
                                  class="mini primary"
                                  [disabled]="store.availableToGive(sticker.id) < 1"
                                  (click)="addExchange(sticker.id, 'give')"
                                >
                                  Entrego
                                </button>
                              </div>
                            }
                            <button type="button" class="mini close" (click)="sheet.set(null)">Cerrar</button>
                          </div>
                        }
                      }
                    </div>

                    <button
                      type="button"
                      class="strip have"
                      data-action="have"
                      [attr.aria-pressed]="quantityOf(sticker.id) > 0"
                      [attr.aria-label]="haveLabel(sticker.id, sticker.title)"
                      (click)="markOwned(sticker.id, $event)"
                    >
                      <span aria-hidden="true">✓</span>
                    </button>
                  </div>
                </li>
              }
            </ul>
          </ng-template>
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
      :host {
        --missing: #c5221f;
        --missing-bg: #fdecea;
        --owned: #0b6b3a;
        --owned-bg: #e6f4ea;
        --exchanged: #8a5a00;
        --exchanged-bg: #fff1cc;
      }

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
        background: var(--owned);
      }

      .top-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem 1rem;
        margin-block-start: 1.5rem;
      }

      .modes {
        display: flex;
        gap: 0.5rem;
      }

      .toolbar {
        display: grid;
        gap: 0.75rem;
        margin-block-start: 1rem;
      }

      .views {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
      }

      .expand-row {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }

      .attr-name {
        font-weight: 600;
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

      .root-title {
        margin: 1rem 0 0;
        font-size: 1.0625rem;
      }

      .tree {
        margin-block-start: 0.75rem;
      }

      .acc {
        margin-block: 0.5rem;
        margin-inline-start: calc(var(--depth, 0) * 0.5rem);
        border: 1px solid #bdc1c6;
        border-radius: 0.5rem;
      }

      .acc-head {
        margin: 0;
        font-size: 1rem;
      }

      .acc-button {
        display: grid;
        grid-template-columns: 1.5rem 1fr;
        gap: 0.125rem 0.25rem;
        align-items: center;
        width: 100%;
        min-height: 2.75rem;
        padding: 0.5rem 0.75rem;
        font: inherit;
        text-align: start;
        color: #202124;
        cursor: pointer;
        touch-action: manipulation;
        background: #f8f9fa;
        border: 0;
        border-radius: 0.5rem;
      }

      .acc-button[aria-expanded='true'] {
        border-end-start-radius: 0;
        border-end-end-radius: 0;
        border-block-end: 1px solid #bdc1c6;
      }

      .acc-title {
        font-weight: 700;
      }

      .acc-progress {
        grid-column: 2;
        font-size: 0.875rem;
        color: #3c4043;
      }

      .acc-bar {
        grid-column: 1 / -1;
        height: 0.375rem;
        overflow: hidden;
        background: #e8eaed;
        border-radius: 0.25rem;
      }

      .acc-bar > span {
        display: block;
        height: 100%;
        background: var(--owned);
      }

      .acc-body {
        padding: 0.5rem;
      }

      .code {
        font-weight: 400;
        color: #5f6368;
      }

      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 13rem), 1fr));
        gap: 0.5rem;
        margin: 0.25rem 0;
        padding: 0;
        list-style: none;
      }

      .grid > li {
        container-type: inline-size;
      }

      .sticker {
        display: grid;
        grid-template-columns: 2.75rem minmax(0, 1fr) 2.75rem;
        height: 100%;
        overflow: hidden;
        color: #202124;
        background: #fff;
        border: 2px solid #bdc1c6;
        border-radius: 0.875rem;
      }

      .sticker[data-state='missing'] {
        background: var(--missing-bg);
        border-color: #f0b4b1;
      }

      .sticker[data-state='owned'] {
        background: var(--owned-bg);
        border-color: #a8d5b8;
      }

      .sticker[data-state='exchanged'] {
        background: var(--exchanged-bg);
        border-color: #e6c46e;
      }

      .strip {
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 100%;
        padding: 0;
        font: inherit;
        font-size: 1.5rem;
        font-weight: 800;
        color: #fff;
        cursor: pointer;
        touch-action: manipulation;
        border: 0;
        border-radius: 0;
        opacity: 0.55;
        transition: opacity 0.15s;
      }

      .strip[aria-pressed='true'] {
        opacity: 1;
      }

      .strip:hover,
      .strip:focus-visible {
        opacity: 1;
      }

      .strip.miss {
        background: var(--missing);
      }

      .strip.miss.confirm {
        background: #7f1513;
        opacity: 1;
      }

      .strip.have {
        background: var(--owned);
      }

      .body {
        display: grid;
        grid-template-areas: 'art' 'meta' 'qty' 'swap';
        align-content: start;
        gap: 0.375rem;
        min-width: 0;
        padding: 0.5rem 0.375rem;
      }

      .body > * {
        min-width: 0;
      }

      .art {
        grid-area: art;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        aspect-ratio: 3 / 4;
        max-height: 8.5rem;
        background: repeating-linear-gradient(45deg, #f1f3f4, #f1f3f4 6px, #e3e5e8 6px, #e3e5e8 12px);
        border-radius: 0.5rem;
        transition: opacity 0.15s;
      }

      .art-code {
        font-size: 1.5rem;
        font-weight: 800;
        color: #3c4043;
      }

      .meta {
        grid-area: meta;
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 0 0.375rem;
        margin: 0;
        line-height: 1.25;
      }

      .num {
        font-size: 0.9375rem;
        font-weight: 800;
      }

      .name {
        flex: 1 1 100%;
        order: 3;
        font-size: 0.8125rem;
        overflow-wrap: anywhere;
        color: #3c4043;
      }

      .dots {
        display: inline-flex;
        gap: 0.1875rem;
        margin-inline-start: auto;
      }

      .dot {
        display: inline-block;
        width: 0.625rem;
        height: 0.625rem;
        vertical-align: baseline;
        border: 1.5px solid #fff;
        border-radius: 50%;
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.25);
      }

      .qty {
        grid-area: qty;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.25rem;
        padding: 0.125rem;
        background: rgba(255, 255, 255, 0.75);
        border-radius: 0.5rem;
      }

      .qty output {
        min-width: 1.5rem;
        font-size: 1.25rem;
        font-weight: 800;
        text-align: center;
      }

      .step {
        width: 2.5rem;
        height: 2.5rem;
        padding: 0;
        font: inherit;
        font-size: 1.375rem;
        line-height: 1;
        color: #202124;
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 1px solid #80868b;
        border-radius: 0.5rem;
      }

      .step:disabled {
        color: #9aa0a6;
        cursor: not-allowed;
        border-color: #dadce0;
      }

      .swap {
        grid-area: swap;
        min-height: 2.75rem;
        padding: 0 0.5rem;
        font: inherit;
        font-size: 0.9375rem;
        font-weight: 700;
        color: #1a3d7c;
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 2px solid #1a3d7c;
        border-radius: 0.625rem;
      }

      .swap.active {
        color: #fff;
        background: #1a3d7c;
      }

      .msg {
        grid-column: 1 / -1;
        margin: 0;
        font-size: 0.75rem;
        font-weight: 600;
        color: #8a1c19;
      }

      .sheet {
        grid-column: 1 / -1;
        display: flex;
        flex-direction: column;
        gap: 0.375rem;
        padding: 0.5rem;
        background: #fff;
        border: 1px solid #80868b;
        border-radius: 0.625rem;
      }

      .sheet-title {
        margin: 0;
        font-size: 0.75rem;
        font-weight: 700;
        color: #3c4043;
      }

      .row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.25rem;
        padding-block: 0.25rem;
        border-block-start: 1px solid #e8eaed;
      }

      .row-name {
        flex: 1 1 100%;
        font-size: 0.8125rem;
        font-weight: 600;
      }

      .mini {
        min-height: 2.5rem;
        padding: 0 0.625rem;
        font: inherit;
        font-size: 0.8125rem;
        font-weight: 600;
        color: #202124;
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 0.5rem;
      }

      .mini:disabled {
        color: #9aa0a6;
        cursor: not-allowed;
        border-color: #dadce0;
      }

      .mini.remove {
        color: #8a1c19;
        border-color: #c5221f;
      }

      .mini.primary {
        flex: 1;
        color: #fff;
        background: #1a3d7c;
        border-color: #1a3d7c;
      }

      .mini.primary:disabled {
        color: #fff;
        background: #9aa0a6;
        border-color: #9aa0a6;
      }

      .mini.close {
        align-self: flex-end;
      }

      .chips,
      .choose {
        display: flex;
        flex-wrap: wrap;
        gap: 0.25rem;
      }

      .chip {
        min-height: 2.5rem;
        padding: 0 0.625rem;
        font: inherit;
        font-size: 0.8125rem;
        color: #202124;
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 999px;
      }

      .chip[aria-pressed='true'] {
        font-weight: 700;
        border: 2px solid #202124;
      }

      .name-input {
        min-height: 2.5rem;
        padding: 0 0.5rem;
        font: inherit;
        font-size: 0.875rem;
        border: 1px solid #5f6368;
        border-radius: 0.5rem;
      }

      .view:disabled {
        color: #80868b;
        cursor: not-allowed;
        border-color: #bdc1c6;
      }

      @container (min-width: 17rem) {
        .body {
          grid-template-columns: 6rem minmax(0, 1fr);
          grid-template-areas: 'art meta' 'art qty' 'art swap';
          align-items: start;
        }

        .art {
          grid-row: 1 / 4;
          max-height: none;
          height: 100%;
        }
      }

      @media (min-width: 40rem) {
        .summary {
          grid-template-columns: repeat(4, 1fr);
        }

        .search-row {
          grid-template-columns: 2fr 1fr;
        }

        .acc-button {
          grid-template-columns: 1.5rem auto 1fr;
        }

        .acc-progress {
          grid-column: auto;
          text-align: end;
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
    { key: 'missing', label: 'Me faltan' },
    { key: 'owned', label: 'Los tengo' },
    { key: 'duplicates', label: 'Repetidos' },
    { key: 'exchanged', label: 'Cambiados' }
  ];
  readonly filter = signal<ViewKey>('all');
  readonly query = signal('');
  readonly order = signal<'asc' | 'desc'>('asc');
  /** Valor elegido por propiedad (p. ej. Rareza → «Brillante»). Ausente = todas. */
  readonly attributeValues = signal<Readonly<Record<string, string>>>({});

  /** Secciones abiertas. Por defecto, las de primer nivel. */
  readonly expanded = signal<ReadonlySet<string>>(this.initialExpanded());
  /** Cromo cuyo indicador «Cambiado» muestra el nombre (acceso táctil y de teclado). */
  /** Hoja de cambios abierta en una tarjeta: qué cromo y con qué motivo se abrió. */
  readonly sheet = signal<{ id: string; mode: 'cambiar' | 'miss' | 'have' } | null>(null);
  readonly targetTradeId = signal<string | null>(null);
  /** Cromo cuya acción ✕ espera confirmación porque quitaría varios ejemplares. */
  readonly confirmMissingId = signal<string | null>(null);
  /** Aviso (p. ej. reducción bloqueada) asociado a un cromo. */
  /** Nombre para la operación nueva que se creará al añadir un cromo con «Cambio nuevo». */
  readonly newTradeName = signal('');
  readonly notice = signal<{ id: string; text: string } | null>(null);

  readonly mode = signal<'collection' | 'album'>('collection');
  readonly pages = computed(() => {
    const album = this.album();
    return album ? getDemoAlbumPages(album.id, this.stickers()) : [];
  });

  protected readonly quantities = this.store.quantities;
  protected readonly pendingQuantities = this.store.pendingQuantities;

  readonly albumTrades = computed(() => {
    const id = this.albumId();
    return this.store.trades().filter((trade) => trade.albumId === id);
  });

  /** Propiedades que tiene el álbum, con sus valores. Si ningún cromo las define, no hay filtros extra. */
  readonly attributeFilters = computed(() => {
    const found = new Map<string, Set<string>>();
    for (const sticker of this.stickers()) {
      for (const [name, value] of Object.entries(sticker.attributes ?? {})) {
        (found.get(name) ?? found.set(name, new Set()).get(name)!).add(value);
      }
    }
    return [...found].map(([name, values]) => ({ name, values: [...values].sort() }));
  });

  /** Al cambiar de álbum se descarta el estado visual del anterior. */
  private shownAlbumId = this.albumId();
  private readonly resetOnAlbumChange = effect(() => {
    const id = this.albumId();
    if (id === this.shownAlbumId) return;
    this.shownAlbumId = id;
    untracked(() => {
      this.resetFilters();
      this.order.set('asc');
      this.mode.set('collection');
      this.targetTradeId.set(null);
      this.sheet.set(null);
      this.notice.set(null);
      this.newTradeName.set('');
      this.expanded.set(this.initialExpanded());
    });
  });

  readonly owned = computed(() => {
    const quantities = this.quantities();
    return this.stickers().filter((sticker) => (quantities.get(sticker.id) ?? 0) > 0).length;
  });
  readonly missing = computed(() => this.stickers().length - this.owned());
  /** Cromos distintos del álbum con alguna asociación pendiente (recibo o entrego); no son unidades. */
  readonly exchangedCount = computed(() => {
    const exchanged = this.store.exchangedStickerIds();
    return this.stickers().filter((sticker) => exchanged.has(sticker.id)).length;
  });
  /** Unidades pendientes de recibir (no cromos distintos); no afectan a conseguidos, faltan ni porcentaje. */
  readonly incomingUnits = computed(() => {
    const pending = this.pendingQuantities();
    return this.stickers().reduce((sum, sticker) => sum + (pending.get(sticker.id) ?? 0), 0);
  });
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

  /** Contadores de las pastillas sobre todo el álbum (no dependen de la sección abierta). */
  readonly counts = computed<Record<ViewKey, number>>(() => {
    const quantities = this.quantities();
    const links = this.store.linksBySticker();
    const all = this.stickers();
    const counts = { all: all.length, missing: 0, owned: 0, duplicates: 0, exchanged: 0 };
    for (const sticker of all) {
      const quantity = quantities.get(sticker.id) ?? 0;
      if ((links.get(sticker.id)?.length ?? 0) > 0) counts.exchanged++;
      if (quantity === 0) counts.missing++;
      else counts.owned++;
      if (quantity > 1) counts.duplicates++;
    }
    return counts;
  });

  readonly filtering = computed(
    () => this.filter() !== 'all' || this.query().trim() !== '' || Object.keys(this.attributeValues()).length > 0
  );

  private readonly matcher = computed(() => {
    const quantities = this.quantities();
    const links = this.store.linksBySticker();
    const filter = this.filter();
    const term = this.query().trim().toLowerCase();
    const attributes = Object.entries(this.attributeValues());
    return (sticker: DemoSticker): boolean => {
      const quantity = quantities.get(sticker.id) ?? 0;
      if (filter === 'missing' && quantity !== 0) return false;
      if (filter === 'owned' && quantity < 1) return false;
      if (filter === 'duplicates' && quantity < 2) return false;
      if (filter === 'exchanged' && (links.get(sticker.id)?.length ?? 0) < 1) return false;
      if (attributes.some(([name, value]) => sticker.attributes?.[name] !== value)) return false;
      return (
        !term ||
        (sticker.visibleCode?.toLowerCase().includes(term) ?? false) ||
        sticker.title.toLowerCase().includes(term)
      );
    };
  });

  private ordered(list: readonly DemoSticker[]): readonly DemoSticker[] {
    const direction = this.order() === 'asc' ? 1 : -1;
    return list.filter(this.matcher()).sort((a, b) => (a.sortOrder - b.sortOrder) * direction);
  }

  readonly rootStickers = computed(() => this.ordered(childStickers(this.content(), null)));

  /** Jerarquía de acordeones. Con búsqueda o filtros activos solo quedan las secciones con resultados. */
  readonly tree = computed<readonly SectionNode[]>(() => {
    const content = this.content();
    const quantities = this.quantities();
    const links = this.store.linksBySticker();
    const filtering = this.filtering();
    const build = (parentId: string | null, depth: number): SectionNode[] =>
      childSections(content, parentId)
        .map((section): SectionNode => {
          const children = build(section.id, depth + 1);
          const stickers = this.ordered(childStickers(content, section.id));
          const ids = stickerIdsInSubtree(content, section.id);
          const owned = ids.filter((id) => (quantities.get(id) ?? 0) > 0).length;
          return {
            section,
            depth,
            children,
            stickers,
            owned,
            total: ids.length,
            percent: ids.length === 0 ? 0 : Math.round((owned / ids.length) * 100),
            exchanged: ids.filter((id) => (links.get(id)?.length ?? 0) > 0).length,
            matches: stickers.length + children.reduce((sum, child) => sum + child.matches, 0)
          };
        })
        .filter((node) => !filtering || node.matches > 0);
    return build(null, 0);
  });

  readonly visibleTotal = computed(
    () => this.rootStickers().length + this.tree().reduce((sum, node) => sum + node.matches, 0)
  );

  isOpen(id: string): boolean {
    return this.expanded().has(id);
  }

  toggle(id: string): void {
    this.expanded.update((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  expandAll(): void {
    this.expanded.set(new Set(this.content().sections.map((section) => section.id)));
  }

  collapseAll(): void {
    this.expanded.set(new Set());
  }

  setFilter(key: ViewKey): void {
    this.filter.set(key);
    this.openMatches();
  }

  setQuery(value: string): void {
    this.query.set(value);
    this.openMatches();
  }

  setAttribute(name: string, value: string | null): void {
    this.attributeValues.update((current) => {
      const { [name]: _removed, ...rest } = current;
      return value === null ? rest : { ...rest, [name]: value };
    });
    this.openMatches();
  }

  /** Al buscar o filtrar se abren las secciones con resultados para que se vean y se localicen. */
  private openMatches(): void {
    if (!this.filtering()) return;
    const open = new Set(this.expanded());
    const visit = (nodes: readonly SectionNode[]): void => {
      for (const node of nodes) {
        if (node.matches > 0) open.add(node.section.id);
        visit(node.children);
      }
    };
    visit(this.tree());
    this.expanded.set(open);
  }

  resetFilters(): void {
    this.query.set('');
    this.filter.set('all');
    this.attributeValues.set({});
  }

  /** Abiertas al inicio: primer nivel y, si la URL trae ?section=, el camino hasta esa sección. */
  private initialExpanded(): ReadonlySet<string> {
    const content = this.content();
    const open = new Set(childSections(content, null).map((section) => section.id));
    const requested = this.route.snapshot.queryParamMap.get('section');
    if (requested !== null) for (const node of sectionPath(content, requested)) open.add(node.id);
    return open;
  }

  quantityOf(id: string): number {
    return this.quantities().get(id) ?? 0;
  }

  pendingOf(id: string): number {
    return this.pendingQuantities().get(id) ?? 0;
  }

  /** Estado visual: lo físico manda; «cambiado» solo cuando aún no se tiene ningún ejemplar. */
  stateOf(id: string): CardState {
    if (this.quantityOf(id) > 0) return 'owned';
    return this.pendingOf(id) > 0 ? 'exchanged' : 'missing';
  }

  linksOf(id: string): readonly StickerTradeLink[] {
    return this.store.linksBySticker().get(id) ?? [];
  }

  /** Texto accesible/emergente con todas las operaciones del cromo. */
  describe(id: string): string {
    return this.itemsOf(id)
      .map((item) => `${item.name} (${item.direction === 'give' ? 'entrego' : 'recibo'})`)
      .join(', ');
  }

  itemsOf(id: string): readonly StickerPendingItem[] {
    return this.store.pendingItemsBySticker().get(id) ?? [];
  }

  /** Cambio donde se anotará el cromo: el elegido, el primero del álbum o «nuevo» si no hay ninguno. */
  readonly effectiveTargetId = computed(() => {
    const trades = this.albumTrades();
    const target = this.targetTradeId();
    if (target === NEW_TRADE || trades.length === 0) return NEW_TRADE;
    return trades.find((trade) => trade.id === target)?.id ?? trades[0].id;
  });

  /** Texto de aviso cuando las unidades comprometidas impiden reducir la cantidad. */
  private committedMessage(id: string): string {
    const parts = this.store.giveCommitments(id).map((c) => `${c.name} ×${c.count}`);
    const total = this.store.givingQuantities().get(id) ?? 0;
    const title = this.stickers().find((sticker) => sticker.id === id)?.title ?? 'Este cromo';
    return (
      `${title}: no se puede reducir. ${total} ${total === 1 ? 'ejemplar está comprometido' : 'ejemplares están comprometidos'} ` +
      `en entregas pendientes (${parts.join(', ')}). Quita antes esa entrega en «Cambios de este álbum».`
    );
  }

  change(id: string, delta: 1 | -1, event?: Event): void {
    this.act(id, event, () => {
      if (!this.store.change(id, delta)) this.notice.set({ id, text: this.committedMessage(id) });
    });
  }

  /** Asociaciones pendientes de un sentido concreto (cada una con su propio `itemId`). */
  private itemsOfDirection(id: string, direction: TradeDirection): readonly StickerPendingItem[] {
    return this.itemsOf(id).filter((item) => item.direction === direction);
  }

  /** Lo que muestra la hoja según para qué se abrió: ✕ solo recepciones, ✓ solo entregas, «Cambiar» todo. */
  itemsFor(open: { id: string; mode: 'cambiar' | 'miss' | 'have' }): readonly StickerPendingItem[] {
    if (open.mode === 'miss') return this.itemsOfDirection(open.id, 'receive');
    if (open.mode === 'have') return this.itemsOfDirection(open.id, 'give');
    return this.itemsOf(open.id);
  }

  missLabel(id: string, title: string): string {
    if (this.itemsOfDirection(id, 'receive').length > 0) return `Quitar de los cambios la recepción de ${title}`;
    if (this.confirmMissingId() === id) return `Confirmar: quitar los ${this.quantityOf(id)} ejemplares de ${title}`;
    return `Me falta ${title}`;
  }

  haveLabel(id: string, title: string): string {
    return this.itemsOfDirection(id, 'give').length > 0 ? `Quitar de los cambios la entrega de ${title}` : `Lo tengo ${title}`;
  }

  /**
   * Retira la asociación de un sentido desde una franja. Con una sola, la quita directamente; con varias, abre
   * una selección para elegir cuál (nunca elige una por su cuenta). No toca ninguna cantidad.
   */
  private retireFromStrip(id: string, direction: TradeDirection, event: Event | undefined): boolean {
    const items = this.itemsOfDirection(id, direction);
    if (items.length === 0) return false;
    this.act(id, event, () => {
      if (items.length === 1) {
        this.store.removePendingItem(items[0].tradeId, items[0].itemId);
        this.sheet.set(null);
      } else {
        this.sheet.set({ id, mode: direction === 'receive' ? 'miss' : 'have' });
      }
    });
    return true;
  }

  /**
   * ✕ «Me falta»: si hay recepciones pendientes, retira esa asociación (sin tocar cantidades ni entregas).
   * Si no las hay, marca faltante: con 0 o 1 ejemplar lo deja en 0, con varios pide confirmación, y se rechaza si
   * hay unidades comprometidas en entregas.
   */
  markMissing(id: string, event?: Event): void {
    if (this.retireFromStrip(id, 'receive', event)) return;
    if (this.quantityOf(id) > 1 && (this.store.givingQuantities().get(id) ?? 0) === 0 && this.confirmMissingId() !== id) {
      this.confirmMissingId.set(id);
      return;
    }
    this.act(id, event, () => {
      if (!this.store.markMissing(id)) this.notice.set({ id, text: this.committedMessage(id) });
    });
  }

  /**
   * ✓ «Lo tengo»: si hay entregas pendientes, retira esa asociación (sin tocar cantidades ni recepciones).
   * Si no las hay, pasa de 0 a 1 ejemplar.
   */
  markOwned(id: string, event?: Event): void {
    if (this.retireFromStrip(id, 'give', event)) return;
    this.act(id, event, () => this.store.markOwned(id));
  }

  /**
   * «Cambiar»: sin ejemplares ni cambios, anota el cromo como «recibo» en un toque (en el cambio por defecto).
   * En cualquier otro caso abre o cierra la hoja de cambios del cromo. Nunca borra nada.
   */
  swapButton(id: string, event?: Event): void {
    if (this.quantityOf(id) === 0 && this.itemsOf(id).length === 0) {
      this.act(id, event, () => {
        if (!this.addToTarget(id, 'receive')) this.notice.set({ id, text: 'No se pudo añadir al cambio.' });
      });
      return;
    }
    this.act(id, event, () => {
      const open = this.sheet();
      this.sheet.set(open?.id === id && open.mode === 'cambiar' ? null : { id, mode: 'cambiar' });
    });
  }

  addExchange(id: string, direction: TradeDirection): void {
    this.act(id, undefined, () => {
      if (!this.addToTarget(id, direction)) {
        this.notice.set({ id, text: 'No tienes ejemplares sin ofrecer de este cromo.' });
      }
    });
  }

  /** Confirma la recepción o entrega de una asociación concreta desde la tarjeta. */
  completeItem(tradeId: string, itemId: string): void {
    this.store.completeItem(tradeId, itemId);
  }

  /** Quita solo la asociación indicada; el resto de asociaciones y las cantidades no cambian. */
  removeItem(tradeId: string, itemId: string): void {
    this.store.removePendingItem(tradeId, itemId);
    const open = this.sheet();
    if (open && open.mode !== 'cambiar' && this.itemsFor(open).length === 0) this.sheet.set(null);
  }

  private addToTarget(id: string, direction: TradeDirection): boolean {
    const albumId = this.albumId();
    if (!albumId) return false;
    if (direction === 'give' && this.store.availableToGive(id) < 1) return false;
    const target = this.effectiveTargetId();
    const fresh = target === NEW_TRADE;
    const tradeId = fresh ? this.store.createTrade(albumId, this.newTradeName()) : target;
    if (fresh) this.newTradeName.set('');
    this.targetTradeId.set(tradeId);
    return this.store.addToTrade(tradeId, id, direction);
  }

  /** Ejecuta la acción y devuelve el foco al mismo botón de la tarjeta (o a su sustituto) tras el render. */
  private act(id: string, event: Event | undefined, action: () => void): void {
    const button = event?.currentTarget instanceof HTMLButtonElement ? event.currentTarget : null;
    const kind = button?.dataset['action'];

    this.confirmMissingId.set(null);
    this.notice.set(null);
    if (this.sheet()?.id !== id) this.sheet.set(null);
    action();

    if (kind) {
      afterNextRender(() => this.restoreFocus(id, kind), { injector: this.injector });
    }
  }

  private restoreFocus(id: string, kind: string): void {
    const card = this.host.nativeElement.querySelector(`li[data-id="${CSS.escape(id)}"]`);
    const pick = (selector: string): HTMLButtonElement | null => {
      const button = card?.querySelector<HTMLButtonElement>(selector) ?? null;
      return button && !button.disabled ? button : null;
    };
    (pick(`[data-action="${kind}"]`) ?? pick('[data-action="inc"]'))?.focus();
    if (!card) this.host.nativeElement.querySelector<HTMLButtonElement>('.views .view[aria-pressed="true"]')?.focus();
  }
}
