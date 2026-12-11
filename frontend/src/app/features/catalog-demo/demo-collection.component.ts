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
import { DemoCollectionStore, StickerTradeLink, TradeDirection } from './demo-collection-store';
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
            <p class="confirm-msg" role="alert">{{ current.text }}</p>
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
              <label class="field">
                <span>Los cromos «Cambiado» se anotan en</span>
                <select [value]="targetTradeId() ?? ''" (change)="targetTradeId.set($any($event.target).value || null)">
                  @for (trade of albumTrades(); track trade.id) {
                    <option [value]="trade.id" [selected]="trade.id === targetTradeId()">{{ trade.name }}</option>
                  }
                  <option value="__new" [selected]="targetTradeId() === '__new'">Cambio nuevo</option>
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
                    <div class="art" [style.opacity]="quantityOf(sticker.id) === 0 ? 0.4 : 1">
                      <span class="art-code" aria-hidden="true">{{ sticker.visibleCode ?? '–' }}</span>
                    </div>
                    @if (linksOf(sticker.id).length > 0) {
                      <button
                        type="button"
                        class="swap-info"
                        [attr.title]="describe(sticker.id)"
                        [attr.aria-label]="describe(sticker.id)"
                        [attr.aria-expanded]="infoId() === sticker.id"
                        (click)="toggleInfo(sticker.id)"
                      >
                        <span aria-hidden="true">⇄</span>
                        @for (link of linksOf(sticker.id); track link.tradeId + link.direction) {
                          <span class="swap-dot" aria-hidden="true" [style.background]="link.color"></span>
                        }
                      </button>
                    }
                    <p class="meta">
                      <span class="num">{{ sticker.visibleCode ?? '–' }}</span>
                      <span class="name">{{ sticker.title }}</span>
                    </p>
                    <div class="actions">
                      <button
                        type="button"
                        class="act miss"
                        data-action="miss"
                        [attr.aria-pressed]="stateOf(sticker.id) === 'missing'"
                        [attr.aria-label]="confirmMissingId() === sticker.id ? 'Confirmar: quitar los ' + quantityOf(sticker.id) + ' ejemplares de ' + sticker.title : 'Me falta ' + sticker.title"
                        [class.confirm]="confirmMissingId() === sticker.id"
                        (click)="markMissing(sticker.id, $event)"
                      >
                        ✕
                      </button>
                      <button
                        type="button"
                        class="act swap"
                        data-action="swap"
                        [attr.aria-pressed]="linksOf(sticker.id).length > 0"
                        [attr.aria-expanded]="infoId() === sticker.id"
                        [attr.title]="linksOf(sticker.id).length > 0 ? describe(sticker.id) : null"
                        [attr.aria-label]="(quantityOf(sticker.id) === 0 && linksOf(sticker.id).length === 0 ? 'Marcar como cambiado: ' : 'Ver o añadir cambios de: ') + sticker.title"
                        (click)="exchangeButton(sticker.id, $event)"
                      >
                        Cambiado
                      </button>
                      <button
                        type="button"
                        class="act have"
                        data-action="have"
                        [attr.aria-pressed]="quantityOf(sticker.id) > 0"
                        [attr.aria-label]="'Lo tengo ' + sticker.title"
                        (click)="markOwned(sticker.id, $event)"
                      >
                        ✓
                      </button>
                    </div>
                    @if (infoId() === sticker.id) {
                      <div class="swap-panel" role="group" [attr.aria-label]="'Cambios de ' + sticker.title">
                        @for (link of linksOf(sticker.id); track link.tradeId + link.direction) {
                          <p class="swap-line">
                            <span class="swap-dot" aria-hidden="true" [style.background]="link.color"></span>
                            {{ link.name }} · {{ link.direction === 'give' ? 'entrego' : 'recibo' }}
                          </p>
                        }
                        <label class="swap-line swap-target">
                          Añadir a
                          <select [value]="targetTradeId() ?? ''" (change)="targetTradeId.set($any($event.target).value || null)">
                            @for (trade of albumTrades(); track trade.id) {
                              <option [value]="trade.id" [selected]="trade.id === targetTradeId()">{{ trade.name }}</option>
                            }
                            <option value="__new" [selected]="targetTradeId() === '__new'">Cambio nuevo</option>
                          </select>
                        </label>
                        @if (targetTradeId() === '__new' || albumTrades().length === 0) {
                          <label class="swap-line swap-target">
                            Nombre del cambio
                            <input
                              type="text"
                              maxlength="40"
                              autocomplete="off"
                              placeholder="Ej.: Marta"
                              [value]="newTradeName()"
                              (input)="newTradeName.set($any($event.target).value)"
                            />
                          </label>
                        }
                        <div class="swap-choose">
                          <button type="button" class="view" (click)="addExchange(sticker.id, 'receive')">Recibo</button>
                          <button
                            type="button"
                            class="view"
                            [disabled]="store.availableToGive(sticker.id) < 1"
                            (click)="addExchange(sticker.id, 'give')"
                          >
                            Entrego
                          </button>
                        </div>
                        @if (quantityOf(sticker.id) > 0 && store.availableToGive(sticker.id) < 1) {
                          <p class="swap-line">Todos tus ejemplares ya están ofrecidos.</p>
                        }
                        <p class="swap-line hint">Para quitar o completar, usa «Cambios de este álbum».</p>
                      </div>
                    }
                    @if (notice()?.id === sticker.id) {
                      <p class="confirm-msg" role="alert">{{ notice()?.text }}</p>
                    }
                    @if (confirmMissingId() === sticker.id) {
                      <p class="confirm-msg" role="status">
                        Tienes {{ quantityOf(sticker.id) }} ejemplares. Pulsa ✕ otra vez para quitarlos todos, o − para quitar solo uno.
                      </p>
                    }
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
        grid-template-columns: repeat(auto-fill, minmax(9.75rem, 1fr));
        gap: 0.5rem;
        margin: 0.25rem 0;
        padding: 0;
        list-style: none;
      }

      .sticker {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 0.375rem;
        height: 100%;
        padding: 0.375rem;
        color: #202124;
        background: #fff;
        border: 2px solid #5f6368;
        border-radius: 0.75rem;
      }

      .sticker[data-state='missing'] {
        background: var(--missing-bg);
        border-color: var(--missing);
        border-style: dashed;
      }

      .sticker[data-state='owned'] {
        background: var(--owned-bg);
        border-color: var(--owned);
      }

      .sticker[data-state='exchanged'] {
        background: var(--exchanged-bg);
        border-color: var(--exchanged);
        border-style: dotted;
      }

      .art {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        aspect-ratio: 3 / 4;
        max-height: 9rem;
        background: repeating-linear-gradient(45deg, #f1f3f4, #f1f3f4 6px, #e3e5e8 6px, #e3e5e8 12px);
        border-radius: 0.5rem;
        transition: opacity 0.15s;
      }

      .art-code {
        font-size: 1.5rem;
        font-weight: 800;
        color: #3c4043;
      }

      .swap-info {
        position: absolute;
        inset-block-start: 0.5rem;
        inset-inline-end: 0.5rem;
        display: flex;
        align-items: center;
        gap: 0.25rem;
        min-width: 2.5rem;
        height: 2.5rem;
        padding: 0 0.375rem;
        font: inherit;
        font-size: 1.25rem;
        font-weight: 700;
        color: #fff;
        cursor: pointer;
        touch-action: manipulation;
        background: var(--exchanged);
        border: 2px solid #fff;
        border-radius: 999px;
      }

      .swap-dot {
        display: inline-block;
        width: 0.75rem;
        height: 0.75rem;
        vertical-align: -0.0625rem;
        border: 2px solid #fff;
        border-radius: 50%;
      }

      .swap-panel {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        padding: 0.375rem;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 0.5rem;
      }

      .swap-line {
        margin: 0;
        font-size: 0.75rem;
        font-weight: 600;
      }

      .swap-line.hint {
        font-weight: 400;
        color: #3c4043;
      }

      .swap-target {
        display: flex;
        flex-direction: column;
        gap: 0.125rem;
      }

      .swap-target select,
      .swap-target input {
        min-height: 2.5rem;
        font: inherit;
        font-weight: 400;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
      }

      .swap-choose {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.25rem;
      }

      .swap-choose .view {
        padding: 0 0.25rem;
        font-size: 0.8125rem;
      }

      .view:disabled {
        color: #80868b;
        cursor: not-allowed;
        border-color: #bdc1c6;
      }

      .confirm-msg {
        margin: 0;
        font-size: 0.75rem;
        font-weight: 600;
        color: var(--missing);
      }

      .act.miss.confirm {
        color: #fff;
        background: #7f1513;
        border-color: #7f1513;
      }

      .swap-pop {
        position: absolute;
        inset-block-start: 3.25rem;
        inset-inline: 0.5rem;
        z-index: 2;
        margin: 0;
        padding: 0.375rem 0.5rem;
        list-style: none;
        font-size: 0.8125rem;
        font-weight: 600;
        color: #fff;
        text-align: start;
        background: #202124;
        border-radius: 0.375rem;
      }

      .meta {
        display: flex;
        flex-direction: column;
        margin: 0;
        line-height: 1.2;
      }

      .num {
        font-size: 0.8125rem;
        font-weight: 800;
      }

      .name {
        font-size: 0.8125rem;
        overflow-wrap: anywhere;
      }

      .actions {
        display: grid;
        grid-template-columns: 2.5rem 1fr 2.5rem;
        gap: 0.25rem;
        margin-block-start: auto;
      }

      .act {
        min-height: 2.75rem;
        padding: 0;
        font: inherit;
        font-weight: 700;
        color: #202124;
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 2px solid #5f6368;
        border-radius: 0.5rem;
      }

      .act.swap {
        font-size: 0.6875rem;
      }

      .act.miss[aria-pressed='true'] {
        color: #fff;
        background: var(--missing);
        border-color: var(--missing);
      }

      .act.have[aria-pressed='true'] {
        color: #fff;
        background: var(--owned);
        border-color: var(--owned);
      }

      .act.swap[aria-pressed='true'] {
        color: #fff;
        background: var(--exchanged);
        border-color: var(--exchanged);
      }

      .qty {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      .qty output {
        min-width: 1.5rem;
        font-weight: 700;
        text-align: center;
      }

      .step {
        width: 2.75rem;
        height: 2.5rem;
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

      @media (min-width: 40rem) {
        .summary {
          grid-template-columns: repeat(4, 1fr);
        }

        .grid {
          grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr));
        }

        .search-row {
          grid-template-columns: 2fr 1fr 1fr;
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
  readonly infoId = signal<string | null>(null);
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
      this.infoId.set(null);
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
    return this.linksOf(id)
      .map((link) => `${link.name} (${link.direction === 'give' ? 'entrego' : 'recibo'})`)
      .join(', ');
  }

  toggleInfo(id: string): void {
    this.infoId.update((current) => (current === id ? null : id));
  }

  /** Nombre de la operación en la que se anotarán los cromos nuevos. */
  targetName(): string {
    const trades = this.albumTrades();
    const chosen = trades.find((trade) => trade.id === this.targetTradeId()) ?? trades[0];
    return chosen && this.targetTradeId() !== NEW_TRADE ? `«${chosen.name}»` : 'un cambio nuevo';
  }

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

  /**
   * ✕: con 0 o 1 ejemplar lo deja en 0. Con varios pide confirmación (segunda pulsación) para no perder
   * unidades por error; − sigue permitiendo quitar solo una. Si hay entregas pendientes, no se permite.
   */
  markMissing(id: string, event?: Event): void {
    if (this.quantityOf(id) > 1 && (this.store.givingQuantities().get(id) ?? 0) === 0 && this.confirmMissingId() !== id) {
      this.confirmMissingId.set(id);
      return;
    }
    this.act(id, event, () => {
      if (!this.store.markMissing(id)) this.notice.set({ id, text: this.committedMessage(id) });
    });
  }

  markOwned(id: string, event?: Event): void {
    this.act(id, event, () => this.store.markOwned(id));
  }

  /**
   * «Cambiado»: sin ejemplares ni cambios, anota el cromo como «recibo». En cualquier otro caso solo abre el
   * detalle (operaciones asociadas y, si hay ejemplares, las acciones «Recibo» y «Entrego»). Nunca borra nada.
   */
  exchangeButton(id: string, event?: Event): void {
    if (this.quantityOf(id) === 0 && this.linksOf(id).length === 0) {
      this.act(id, event, () => this.addToTarget(id, 'receive'));
      return;
    }
    this.act(id, event, () => this.toggleInfo(id));
  }

  addExchange(id: string, direction: TradeDirection): void {
    this.act(id, undefined, () => {
      if (!this.addToTarget(id, direction)) {
        this.notice.set({ id, text: 'No tienes ejemplares sin ofrecer de este cromo.' });
      } else {
        this.infoId.set(null);
      }
    });
  }

  private addToTarget(id: string, direction: TradeDirection): boolean {
    const albumId = this.albumId();
    if (!albumId) return false;
    const trades = this.albumTrades();
    const wantsNew = this.targetTradeId() === NEW_TRADE;
    const fresh = wantsNew || trades.length === 0;
    const chosen = wantsNew ? undefined : (trades.find((trade) => trade.id === this.targetTradeId()) ?? trades[0]);
    if (direction === 'give' && this.store.availableToGive(id) < 1) return false;
    const tradeId = chosen?.id ?? this.store.createTrade(albumId, fresh ? this.newTradeName() : '');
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
