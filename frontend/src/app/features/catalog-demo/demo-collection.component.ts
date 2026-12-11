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
import { DemoCollectionStore, StickerPending } from './demo-collection-store';
import { DemoFavoritesStore } from './demo-favorites-store';
import { getDemoAlbumPages } from './demo-album-pages';
import { DemoAlbumBookComponent } from './demo-album-book.component';
import { DemoTradesComponent } from './demo-trades.component';

const NEW_TRADE = '__new';

type ViewKey = 'all' | 'missing' | 'owned' | 'duplicates' | 'obtained';
/** Estados excluyentes: me falta, lo tengo, conseguido (por cambio, pendiente de recibir). */
type CardState = 'missing' | 'owned' | 'obtained';

/** Nodo ya filtrado de la jerarquía: lo que se pinta en cada acordeón. */
/** Grupo del marcado rápido: una sección (o la raíz) con sus cromos propios y los de toda su subsección. */
interface QuickGroup {
  readonly id: string;
  readonly title: string;
  readonly depth: number;
  readonly stickers: readonly DemoSticker[];
  readonly subtreeIds: readonly string[];
}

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
  readonly obtained: number;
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
        <a class="back-link" routerLink="/">Volver al catálogo</a>
        <h2 id="collection-heading">{{ isEditable() ? 'Mi colección' : 'Colección' }}: {{ currentAlbum.title }}</h2>
        <p class="note">Demostración: los cambios se conservan solo mientras la aplicación siga abierta y no se guardan.</p>
        <div class="album-actions">
          @if (isEditable()) {
            <p class="badge-added" role="status">✓ Asociado a mi cuenta</p>
            <button type="button" class="mini" (click)="store.removeAlbum(currentAlbum.id)">Quitar de mis colecciones</button>
          } @else {
            <button type="button" class="mini primary" (click)="store.addAlbum(currentAlbum.id)">Asociar álbum</button>
          }
          <button type="button" class="mini" [attr.aria-pressed]="isFavorite()" (click)="favorites.toggle(currentAlbum.id)">
            {{ isFavorite() ? '★ Quitar de favoritos' : '☆ Marcar como favorito' }}
          </button>
        </div>
        @if (!isEditable()) {
          <div class="associate-banner" role="status">
            <p>Estás consultando este álbum. Asócialo para marcar tus cromos, repetidos y cambios.</p>
          </div>
        }
        @if (isEditable()) {
          <p><a [routerLink]="['/albums', currentAlbum.id, 'missing']">Ver qué cromos faltan a otros coleccionistas</a></p>
        }

        @if (isEditable()) {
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
        }

        @if (isEditable()) {
        <div class="summary" role="group" aria-label="Resumen de progreso">
          <p><strong>{{ owned() }}</strong> los tengo</p>
          <p><strong>{{ missing() }}</strong> me faltan</p>
          <p><strong>{{ duplicates() }}</strong> repetidos</p>
          <p><strong>{{ obtainedCount() }}</strong> conseguidos</p>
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
        }

        <div class="top-actions">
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
          @if (isEditable()) {
            <button type="button" class="view" [attr.aria-pressed]="quickOpen()" (click)="quickOpen.set(!quickOpen())">
              Marcado rápido
            </button>
            <app-demo-trades [albumId]="currentAlbum.id" label="Cambios de este álbum" />
          }
        </div>

        @if (quickOpen() && isEditable()) {
          <section class="quick" aria-labelledby="quick-heading">
            <h3 id="quick-heading">Marcado rápido</h3>
            <p class="note">Toca los números de los cromos y aplica la acción a toda la selección. Los cromos conseguidos no se modifican.</p>
            @for (group of quickGroups(); track group.id) {
              <div class="q-group" [style.--depth]="group.depth">
                <div class="q-head">
                  <span class="q-title">{{ group.title }}</span>
                  <button type="button" class="mini" (click)="toggleGroup(group)">
                    {{ groupFullySelected(group) ? 'Quitar la sección' : 'Toda la sección' }}
                  </button>
                </div>
                <div class="q-chips">
                  @for (sticker of group.stickers; track sticker.id) {
                    <button
                      type="button"
                      class="qchip"
                      [attr.data-state]="stateOf(sticker.id)"
                      [attr.aria-pressed]="selected().has(sticker.id)"
                      [disabled]="!isEditable() || stateOf(sticker.id) === 'obtained'"
                      [attr.aria-label]="(sticker.visibleCode ?? sticker.title) + ': ' + stateName(sticker.id)"
                      (click)="toggleSelected(sticker.id)"
                    >
                      {{ sticker.visibleCode ?? sticker.title }}
                    </button>
                  }
                </div>
              </div>
            }
            <div class="q-bar" role="group" aria-label="Acciones sobre la selección">
              <p class="q-count" role="status" aria-live="polite">
                {{ selected().size }} {{ selected().size === 1 ? 'seleccionado' : 'seleccionados' }}
              </p>
              <button type="button" class="mini primary" [disabled]="!isEditable() || selected().size === 0" (click)="applyQuick('have')">Lo tengo</button>
              <button type="button" class="mini danger" [disabled]="!isEditable() || selected().size === 0" (click)="applyQuick('missing')">Me falta</button>
              <button type="button" class="mini" [disabled]="selected().size === 0" (click)="selected.set(emptySet)">Limpiar</button>
              <button type="button" class="mini" (click)="quickOpen.set(false)">Cerrar</button>
            </div>
            @if (quickMessage(); as text) {
              <p class="msg-ok" role="status">{{ text }}</p>
            }
          </section>
        }

        @if (mode() === 'album' && pages().length > 0) {
          <app-demo-album-book [pages]="pages()" [ownedIds]="ownedIds()" [extras]="extras()" [obtainedIds]="obtainedIds()" [isEditable]="isEditable()" (quantityChange)="change($event.id, $event.delta)" (owned)="markOwned($event)" (missing)="markMissing($event)" />
        } @else {
          <div class="toolbar">
            @if (isEditable()) {
              <div class="config" role="group" aria-label="Cambio donde se anotan los cromos conseguidos">
                <label class="field">
                  <span>Cromos conseguidos en el cambio con</span>
                  <select [value]="effectiveTargetId()" (change)="targetTradeId.set($any($event.target).value)">
                  @for (trade of albumTrades(); track trade.id) {
                    <option [value]="trade.id" [selected]="trade.id === effectiveTargetId()">{{ trade.name }}</option>
                  }
                  <option value="__new" [selected]="effectiveTargetId() === '__new'">+ Cambio nuevo</option>
                </select>
              </label>
              @if (effectiveTargetId() === '__new') {
                <label class="field">
                  <span>Nombre del cambio (opcional)</span>
                  <input
                    type="text"
                    maxlength="40"
                    autocomplete="off"
                    placeholder="Ej.: Marta"
                    [value]="newTradeName()"
                    (input)="newTradeName.set($any($event.target).value)"
                  />
                </label>
              } @else {
                <span class="swatch" aria-hidden="true" [style.background]="targetColor()"></span>
              }
              </div>
            }

            @if (isEditable()) {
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
            }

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
                      @if (isEditable()) {
                        {{ node.owned }}/{{ node.total }} · {{ node.percent }}%
                        @if (node.obtained > 0) {
                          · {{ node.obtained }} {{ node.obtained === 1 ? 'conseguido' : 'conseguidos' }}
                        }
                      } @else {
                        {{ node.total }} {{ node.total === 1 ? 'cromo' : 'cromos' }}
                      }
                      @if (filtering()) {
                        · <strong>{{ node.matches }} {{ node.matches === 1 ? 'resultado' : 'resultados' }}</strong>
                      }
                    </span>
                    @if (isEditable()) {
                      <span class="acc-bar" aria-hidden="true"><span [style.width.%]="node.percent"></span></span>
                    }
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
                  <div class="sticker" [class.neutral]="!isEditable()" [attr.data-state]="isEditable() ? stateOf(sticker.id) : 'catalog'">
                    @if (isEditable()) {
                    <button
                      type="button"
                      class="strip miss"
                      data-action="miss"
                      [disabled]="!isEditable()"
                      [attr.aria-pressed]="stateOf(sticker.id) === 'missing'"
                      [attr.aria-label]="missLabel(sticker.id, sticker.title)"
                      (click)="markMissing(sticker.id, $event)"
                    >
                      <span aria-hidden="true">✕</span>
                    </button>
                    }

                    <div class="body">
                      <div class="art" [style.opacity]="!isEditable() || stateOf(sticker.id) === 'owned' ? 1 : 0.4">
                        <span class="art-code" aria-hidden="true">{{ sticker.visibleCode ?? '–' }}</span>
                      </div>

                      <p class="meta">
                        <span class="num">{{ sticker.visibleCode ?? '–' }}</span>
                        @if (pendingOf(sticker.id); as pending) {
                          <span class="dot" role="img" [style.background]="pending.color" [attr.title]="'Cambio con ' + pending.name" [attr.aria-label]="'Cambio con ' + pending.name"></span>
                        }
                        <span class="name">{{ sticker.title }}</span>
                      </p>

                      @if (isEditable()) {
                      <div class="qty">
                        <button
                          type="button"
                          class="step"
                          data-action="dec"
                          [disabled]="!isEditable() || stateOf(sticker.id) === 'obtained' || extraOf(sticker.id) === 0"
                          [attr.aria-label]="'Quitar un repetido de ' + sticker.title"
                          (click)="change(sticker.id, -1, $event)"
                        >
                          −
                        </button>
                        <output [attr.aria-label]="'Repetidos de ' + sticker.title">{{ extraOf(sticker.id) }}</output>
                        <button
                          type="button"
                          class="step"
                          data-action="inc"
                          [disabled]="!isEditable() || stateOf(sticker.id) !== 'owned'"
                          [attr.aria-label]="'Añadir un repetido de ' + sticker.title"
                          (click)="change(sticker.id, 1, $event)"
                        >
                          +
                        </button>
                      </div>
                      }
                      @if (isEditable() && stateOf(sticker.id) !== 'owned') {
                        <button
                          type="button"
                          class="swap"
                          data-action="swap"
                          [class.active]="stateOf(sticker.id) === 'obtained'"
                          [attr.aria-pressed]="stateOf(sticker.id) === 'obtained'"
                          [disabled]="!isEditable() || stateOf(sticker.id) === 'obtained'"
                          [attr.aria-label]="swapLabel(sticker.id, sticker.title)"
                          (click)="conseguir(sticker.id, $event)"
                        >
                          {{ stateOf(sticker.id) === 'obtained' ? 'Conseguido' : 'Conseguir' }}
                        </button>
                      }
                    </div>

                    @if (isEditable()) {
                    <button
                      type="button"
                      class="strip have"
                      data-action="have"
                      [disabled]="!isEditable()"
                      [attr.aria-pressed]="stateOf(sticker.id) === 'owned'"
                      [attr.aria-label]="haveLabel(sticker.id, sticker.title)"
                      (click)="markOwned(sticker.id, $event)"
                    >
                      <span aria-hidden="true">✓</span>
                    </button>
                    }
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
        --obtained: #e65100;
        --obtained-bg: #fff3e6;
      }

      .back-link {
        display: inline-block;
        margin-block-end: 1rem;
      }

      .album-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
        margin-block: 0.5rem;
      }

      .badge-added {
        margin: 0;
        padding: 0.125rem 0.625rem;
        font-size: 0.875rem;
        font-weight: 700;
        color: #0b6b3a;
        border: 1px solid #0b6b3a;
        border-radius: 999px;
      }

      .associate-banner {
        margin-block: 0.5rem;
        padding: 0.5rem 1rem;
        color: #1a3d7c;
        background: #e8f0fe;
        border: 1px solid #1a3d7c;
        border-radius: 0.375rem;
      }

      .associate-banner p {
        margin: 0;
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
        grid-template-columns: 2.25rem minmax(0, 1fr) 2.25rem;
        height: 100%;
        overflow: hidden;
        color: #202124;
        background: #fff;
        border: 2px solid #bdc1c6;
        border-radius: 0.875rem;
      }

      .sticker.neutral {
        grid-template-columns: minmax(0, 1fr);
      }

      .sticker[data-state='missing'] {
        background: var(--missing-bg);
        border-color: #f0b4b1;
      }

      .sticker[data-state='owned'] {
        background: var(--owned-bg);
        border-color: #a8d5b8;
      }

      .sticker[data-state='obtained'] {
        background: var(--obtained-bg);
        border-color: var(--obtained);
      }

      .strip {
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 100%;
        padding: 0;
        font: inherit;
        font-size: 1.25rem;
        font-weight: 600;
        color: #fff;
        cursor: pointer;
        touch-action: manipulation;
        border: 0;
        border-radius: 0;
        opacity: 0.22;
        transition: opacity 0.15s;
      }

      .strip[aria-pressed='true'] {
        opacity: 1;
      }

      .strip:hover,
      .strip:focus-visible {
        opacity: 0.7;
      }

      .strip[aria-pressed='true']:hover {
        opacity: 1;
      }

      .strip.miss {
        background: var(--missing);
      }

      .strip.have {
        background: var(--owned);
      }

      .body {
        display: grid;
        grid-template-areas: 'art' 'meta' 'action';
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
        align-items: center;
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

      .dot {
        display: inline-block;
        width: 0.75rem;
        height: 0.75rem;
        border: 2px solid #fff;
        border-radius: 50%;
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.3);
      }

      .qty {
        grid-area: action;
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
        font-size: 1.375rem;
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
        grid-area: action;
        min-height: 2.75rem;
        padding: 0 0.5rem;
        font: inherit;
        font-size: 0.9375rem;
        font-weight: 700;
        color: var(--obtained);
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 2px solid var(--obtained);
        border-radius: 0.625rem;
      }

      .swap.active {
        color: #fff;
        background: var(--obtained);
      }

      .msg {
        grid-column: 1 / -1;
        margin: 0;
        font-size: 0.75rem;
        font-weight: 600;
        color: #8a1c19;
      }

      .msg-ok {
        margin: 0.5rem 0 0;
        font-weight: 600;
        color: #0b3d22;
      }

      .config {
        display: flex;
        flex-wrap: wrap;
        align-items: end;
        gap: 0.5rem 0.75rem;
        padding: 0.5rem 0.75rem;
        background: var(--obtained-bg);
        border: 1px solid var(--obtained);
        border-radius: 0.5rem;
      }

      .config .field {
        flex: 1 1 12rem;
      }

      .swatch {
        width: 1.5rem;
        height: 2.75rem;
        border-radius: 0.375rem;
      }

      .quick {
        margin-block-start: 1rem;
        padding: 0.75rem;
        border: 1px solid #5f6368;
        border-radius: 0.5rem;
      }

      .quick h3 {
        margin: 0;
      }

      .q-group {
        margin-block-start: 0.75rem;
        margin-inline-start: calc(var(--depth, 0) * 0.75rem);
      }

      .q-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
      }

      .q-title {
        font-weight: 700;
      }

      .q-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.375rem;
        margin-block-start: 0.375rem;
      }

      .qchip {
        min-width: 2.75rem;
        max-width: 9rem;
        min-height: 2.5rem;
        padding: 0 0.625rem;
        overflow: hidden;
        font: inherit;
        font-weight: 600;
        color: #202124;
        text-overflow: ellipsis;
        white-space: nowrap;
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 2px dashed var(--missing);
        border-radius: 0.5rem;
      }

      .qchip[data-state='owned'] {
        background: var(--owned-bg);
        border: 2px solid var(--owned);
      }

      .qchip[data-state='obtained'] {
        color: #9a4a00;
        background: var(--obtained-bg);
        border: 2px solid var(--obtained);
        cursor: not-allowed;
      }

      .qchip[aria-pressed='true'] {
        color: #fff;
        background: #1a3d7c;
        border: 2px solid #1a3d7c;
      }

      .q-bar {
        position: sticky;
        inset-block-end: 0;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
        margin-block-start: 0.75rem;
        padding: 0.5rem;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 0.5rem;
      }

      .q-count {
        flex: 1 1 10rem;
        margin: 0;
        font-weight: 600;
      }

      .mini {
        min-height: 2.5rem;
        padding: 0 0.75rem;
        font: inherit;
        font-size: 0.875rem;
        font-weight: 600;
        color: #202124;
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 0.5rem;
      }

      .mini.primary {
        color: #fff;
        background: var(--owned);
        border-color: var(--owned);
      }

      .mini.danger {
        color: #fff;
        background: var(--missing);
        border-color: var(--missing);
      }

      .mini:disabled {
        color: #fff;
        cursor: not-allowed;
        background: #9aa0a6;
        border-color: #9aa0a6;
      }

      @container (min-width: 17rem) {
        .body {
          grid-template-columns: 6rem minmax(0, 1fr);
          grid-template-areas: 'art meta' 'art action';
          align-items: start;
        }

        .art {
          grid-row: 1 / 3;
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
  protected readonly favorites = inject(DemoFavoritesStore);
  protected readonly isFavorite = computed(() => {
    const album = this.album();
    return !!album && this.favorites.favoriteAlbumIds().has(album.id);
  });
  /** El parámetro se observa: Angular reutiliza el componente si solo cambia `albumId`. */
  private readonly albumId = toSignal(this.route.paramMap.pipe(map((params) => params.get('albumId'))), {
    initialValue: this.route.snapshot.paramMap.get('albumId')
  });
  readonly album = computed(() => demoAlbums.find((item) => item.id === this.albumId()));
  /** `true` si el álbum está asociado al usuario y puede editarse. */
  protected readonly isEditable = computed(() => {
    const album = this.album();
    return !!album && this.store.addedAlbumIds().has(album.id);
  });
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
    { key: 'obtained', label: 'Conseguidos' }
  ];
  readonly filter = signal<ViewKey>('all');
  readonly query = signal('');
  readonly order = signal<'asc' | 'desc'>('asc');
  /** Valor elegido por propiedad (p. ej. Rareza → «Brillante»). Ausente = todas. */
  readonly attributeValues = signal<Readonly<Record<string, string>>>({});

  /** Secciones abiertas. Por defecto, las de primer nivel. */
  readonly expanded = signal<ReadonlySet<string>>(this.initialExpanded());
  /** Cambio donde «Conseguir» anota los cromos; `null` = el primero del álbum, o uno nuevo si no hay. */
  readonly targetTradeId = signal<string | null>(null);
  /** Nombre opcional para el cambio nuevo que se creará con el siguiente «Conseguir». */
  readonly newTradeName = signal('');

  /** Marcado rápido: panel abierto, cromos seleccionados y resultado de la última aplicación. */
  readonly quickOpen = signal(false);
  readonly emptySet: ReadonlySet<string> = new Set<string>();
  readonly selected = signal<ReadonlySet<string>>(this.emptySet);
  readonly quickMessage = signal<string | null>(null);

  readonly mode = signal<'collection' | 'album'>('collection');
  readonly pages = computed(() => {
    const album = this.album();
    return album ? getDemoAlbumPages(album.id, this.stickers()) : [];
  });

  /**
   * Datos personales hacia la vista. En modo consulta (álbum sin asociar) se sustituyen por conjuntos vacíos:
   * así ningún contador, filtro, estado ni cambio pendiente puede reflejar datos anteriores del usuario.
   */
  private readonly noOwned: ReadonlySet<string> = new Set<string>();
  private readonly noExtras: ReadonlyMap<string, number> = new Map<string, number>();
  protected readonly ownedIds = computed(() => (this.isEditable() ? this.store.ownedIds() : this.noOwned));
  protected readonly extras = computed(() => (this.isEditable() ? this.store.extras() : this.noExtras));
  protected readonly obtainedIds = computed(() => (this.isEditable() ? this.store.obtainedIds() : this.noOwned));

  readonly albumTrades = computed(() => {
    const id = this.albumId();
    return this.store.trades().filter((trade) => trade.albumId === id);
  });

  /** Cambio elegido, el primero del álbum o «nuevo» si no hay ninguno. */
  readonly effectiveTargetId = computed(() => {
    const trades = this.albumTrades();
    const target = this.targetTradeId();
    if (target === NEW_TRADE || trades.length === 0) return NEW_TRADE;
    return trades.find((trade) => trade.id === target)?.id ?? trades[0].id;
  });
  readonly targetColor = computed(
    () => this.albumTrades().find((trade) => trade.id === this.effectiveTargetId())?.color ?? 'transparent'
  );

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
      this.newTradeName.set('');
      this.selected.set(this.emptySet);
      this.quickMessage.set(null);
      this.expanded.set(this.initialExpanded());
    });
  });

  /** Al pasar a modo consulta: cierra el marcado rápido, limpia la selección y quita filtros personales. */
  private readonly leaveManagement = effect(() => {
    if (this.isEditable()) return;
    untracked(() => {
      this.quickOpen.set(false);
      this.selected.set(this.emptySet);
      this.quickMessage.set(null);
      if (this.filter() !== 'all') this.filter.set('all');
    });
  });

  readonly owned = computed(() => {
    const owned = this.ownedIds();
    return this.stickers().filter((sticker) => owned.has(sticker.id)).length;
  });
  /** Cromos conseguidos por cambio, pendientes de recibir. No cuentan como posesión. */
  readonly obtainedCount = computed(() => {
    const obtained = this.obtainedIds();
    return this.stickers().filter((sticker) => obtained.has(sticker.id)).length;
  });
  /** Me faltan: ni se tienen ni están conseguidos. Los tres estados suman el total. */
  readonly missing = computed(() => this.stickers().length - this.owned() - this.obtainedCount());
  readonly duplicates = computed(() => {
    const extras = this.extras();
    let extra = 0;
    for (const sticker of this.stickers()) extra += extras.get(sticker.id) ?? 0;
    return extra;
  });
  readonly percent = computed(() =>
    this.stickers().length === 0 ? 0 : Math.round((this.owned() / this.stickers().length) * 100)
  );

  /** Contadores de las pastillas sobre todo el álbum (no dependen de la sección abierta). */
  readonly counts = computed<Record<ViewKey, number>>(() => {
    const owned = this.ownedIds();
    const extras = this.extras();
    const obtained = this.obtainedIds();
    const all = this.stickers();
    const counts = { all: all.length, missing: 0, owned: 0, duplicates: 0, obtained: 0 };
    for (const sticker of all) {
      if (owned.has(sticker.id)) counts.owned++;
      else if (obtained.has(sticker.id)) counts.obtained++;
      else counts.missing++;
      if ((extras.get(sticker.id) ?? 0) > 0) counts.duplicates++;
    }
    return counts;
  });

  readonly filtering = computed(
    () => this.filter() !== 'all' || this.query().trim() !== '' || Object.keys(this.attributeValues()).length > 0
  );

  private readonly matcher = computed(() => {
    const owned = this.ownedIds();
    const extras = this.extras();
    const obtained = this.obtainedIds();
    const filter = this.filter();
    const term = this.query().trim().toLowerCase();
    const attributes = Object.entries(this.attributeValues());
    return (sticker: DemoSticker): boolean => {
      if (filter === 'missing' && (owned.has(sticker.id) || obtained.has(sticker.id))) return false;
      if (filter === 'owned' && !owned.has(sticker.id)) return false;
      if (filter === 'duplicates' && (extras.get(sticker.id) ?? 0) < 1) return false;
      if (filter === 'obtained' && !obtained.has(sticker.id)) return false;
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
    const ownedSet = this.ownedIds();
    const obtained = this.obtainedIds();
    const filtering = this.filtering();
    const build = (parentId: string | null, depth: number): SectionNode[] =>
      childSections(content, parentId)
        .map((section): SectionNode => {
          const children = build(section.id, depth + 1);
          const stickers = this.ordered(childStickers(content, section.id));
          const ids = stickerIdsInSubtree(content, section.id);
          const owned = ids.filter((id) => ownedSet.has(id)).length;
          return {
            section,
            depth,
            children,
            stickers,
            owned,
            total: ids.length,
            percent: ids.length === 0 ? 0 : Math.round((owned / ids.length) * 100),
            obtained: ids.filter((id) => obtained.has(id)).length,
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

  extraOf(id: string): number {
    return this.extras().get(id) ?? 0;
  }

  /** Cambio pendiente del cromo (si está «Conseguido»). */
  pendingOf(id: string): StickerPending | undefined {
    return this.isEditable() ? this.store.pendingBySticker().get(id) : undefined;
  }

  /** Estado excluyente: «conseguido» (pendiente de recibir) solo existe si no se tiene el ejemplar del álbum. */
  stateOf(id: string): CardState {
    if (this.obtainedIds().has(id)) return 'obtained';
    return this.ownedIds().has(id) ? 'owned' : 'missing';
  }

  stateName(id: string): string {
    const state = this.stateOf(id);
    return state === 'owned' ? 'Lo tengo' : state === 'obtained' ? 'Conseguido' : 'Me falta';
  }

  missLabel(id: string, title: string): string {
    return this.stateOf(id) === 'obtained' ? `Volver a «Me falta»: ${title}` : `Me falta ${title}`;
  }

  haveLabel(id: string, title: string): string {
    return this.stateOf(id) === 'obtained' ? `Recibido, lo tengo: ${title}` : `Lo tengo ${title}`;
  }

  swapLabel(id: string, title: string): string {
    const pending = this.pendingOf(id);
    return pending
      ? `Conseguido en el cambio con ${pending.name}, pendiente de recibir: ${title}`
      : `Conseguir ${title}`;
  }

  /** −/+ solo tocan los repetidos; nunca la posesión del ejemplar del álbum ni las recepciones. */
  change(id: string, delta: 1 | -1, event?: Event): void {
    this.act(id, event, () => void (delta === 1 ? this.store.addExtra(id) : this.store.removeExtra(id)));
  }

  /** ✕ «Me falta»: desde «Conseguido» retira el cambio; desde «Lo tengo» deja el ejemplar del álbum como faltante. No toca repetidos. */
  markMissing(id: string, event?: Event): void {
    const state = this.stateOf(id);
    if (state === 'missing') return;
    this.act(id, event, () => (state === 'obtained' ? this.store.unobtain(id) : void this.store.markMissing(id)));
  }

  /** ✓ «Lo tengo»: desde «Me falta» marca el ejemplar del álbum; desde «Conseguido» confirma la recepción. No añade repetidos. */
  markOwned(id: string, event?: Event): void {
    const state = this.stateOf(id);
    if (state === 'owned') return;
    this.act(id, event, () => (state === 'obtained' ? this.store.receiveSticker(id) : void this.store.markOwned(id)));
  }

  /**
   * «Conseguir»: registra el cromo directamente en el cambio configurado arriba (sin elegir nada en la tarjeta).
   * Si ya está conseguido, no hace nada: para retirarlo existen ✕ y las acciones del panel de cambios.
   */
  conseguir(id: string, event?: Event): void {
    this.act(id, event, () => {
      const albumId = this.albumId();
      if (!albumId || this.stateOf(id) !== 'missing') return;
      const target = this.effectiveTargetId();
      const fresh = target === NEW_TRADE;
      const tradeId = fresh ? this.store.createTrade(albumId, this.newTradeName()) : target;
      if (fresh) this.newTradeName.set('');
      this.targetTradeId.set(tradeId);
      this.store.obtain(tradeId, id);
    });
  }

  // ---- Marcado rápido -------------------------------------------------------------------------------------

  /** Grupos del marcado rápido en el orden y la jerarquía del álbum (raíz y luego cada sección con su nivel). */
  readonly quickGroups = computed<readonly QuickGroup[]>(() => {
    const content = this.content();
    const groups: QuickGroup[] = [];
    const rootStickers = childStickers(content, null);
    if (rootStickers.length > 0) {
      groups.push({
        id: 'root',
        title: content.sections.length > 0 ? 'Cromos generales' : 'Cromos',
        depth: 0,
        stickers: rootStickers,
        subtreeIds: rootStickers.map((sticker) => sticker.id)
      });
    }
    const visit = (parentId: string | null, depth: number): void => {
      for (const section of childSections(content, parentId)) {
        groups.push({
          id: section.id,
          title: section.code ? `${section.title} (${section.code})` : section.title,
          depth,
          stickers: childStickers(content, section.id),
          subtreeIds: stickerIdsInSubtree(content, section.id)
        });
        visit(section.id, depth + 1);
      }
    };
    visit(null, 0);
    return groups;
  });

  /** Los conseguidos no se pueden seleccionar: así el marcado rápido nunca toca cambios pendientes. */
  private selectable(ids: readonly string[]): string[] {
    const obtained = this.obtainedIds();
    return ids.filter((id) => !obtained.has(id));
  }

  toggleSelected(id: string): void {
    if (!this.isEditable()) return;
    if (this.stateOf(id) === 'obtained') return;
    this.quickMessage.set(null);
    this.selected.update((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  groupFullySelected(group: QuickGroup): boolean {
    const ids = this.selectable(group.subtreeIds);
    const selected = this.selected();
    return ids.length > 0 && ids.every((id) => selected.has(id));
  }

  /** Selecciona (o deselecciona) todos los cromos seleccionables de la sección y sus subsecciones. */
  toggleGroup(group: QuickGroup): void {
    const ids = this.selectable(group.subtreeIds);
    const all = this.groupFullySelected(group);
    this.quickMessage.set(null);
    this.selected.update((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (all) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  }

  /** Aplica la acción solo a la selección. Los cromos conseguidos nunca se tocan. */
  applyQuick(action: 'have' | 'missing'): void {
    if (!this.isEditable()) return;
    let changed = 0;
    for (const id of this.selected()) {
      if (this.stateOf(id) === 'obtained') continue;
      if (action === 'have' ? this.store.markOwned(id) : this.store.markMissing(id)) changed++;
    }
    const total = this.selected().size;
    this.selected.set(this.emptySet);
    const label = action === 'have' ? 'Lo tengo' : 'Me falta';
    this.quickMessage.set(
      `${changed} ${changed === 1 ? 'cromo marcado' : 'cromos marcados'} como «${label}»` +
        (changed < total ? ` (${total - changed} ya estaban así).` : '.')
    );
  }

  /** Ejecuta la acción y devuelve el foco al mismo botón de la tarjeta (o a su sustituto) tras el render. */
  private act(id: string, event: Event | undefined, action: () => void): void {
    if (!this.isEditable()) return;
    const button = event?.currentTarget instanceof HTMLButtonElement ? event.currentTarget : null;
    const kind = button?.dataset['action'];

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
    (pick(`[data-action="${kind}"]`) ?? pick('[data-action="inc"]') ?? pick('[data-action="swap"]'))?.focus();
    if (!card) this.host.nativeElement.querySelector<HTMLButtonElement>('.views .view[aria-pressed="true"]')?.focus();
  }
}
