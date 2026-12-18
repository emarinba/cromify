import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthSessionService } from '../../core/auth/auth-session.service';
import { CatalogStore } from './catalog-store';
import { albumCategories, collectionKinds } from './albums';
import {
  AlbumContent,
  Section,
  Sticker,
  childSections,
  childStickers,
  sectionPath,
  stickerIdsInSubtree
} from './stickers';
import { BulkPrevious, CollectionStore, StickerPending, TRADE_COLORS } from './collection-store';
import { ToastService } from '../../shared/toast/toast.service';
import { TradesComponent } from './trades.component';
import { FavoritesStore } from './favorites-store';
import { getAlbumPages } from './album-pages';
import { AlbumBookComponent } from './album-book.component';
import { StickerFaceComponent } from './sticker-face.component';
import { ListExportModalComponent, ExportList } from './list-export-modal.component';
import { CoverComponent } from '../../shared/ui/cover/cover.component';
import { ShareLinkModalComponent } from '../shared-collection/share-link-modal.component';

const NEW_TRADE = '__new';

/** Nombres de los colores de la paleta, para las etiquetas accesibles. */
const COLOR_NAMES: Readonly<Record<string, string>> = {
  '#F97316': 'naranja',
  '#2563EB': 'azul',
  '#7C3AED': 'morado',
  '#DB2777': 'rosa',
  '#0D9488': 'turquesa',
  '#D97706': 'ámbar',
  '#4F46E5': 'índigo'
};

/** `status` = Marcado rápido (Lo tengo / Me falta). `trade` = Marcar cambios (Cambiado, con nombre y color). */
type QuickKind = 'status' | 'trade';

type ViewKey = 'all' | 'missing' | 'owned' | 'duplicates' | 'obtained';
/** Estados excluyentes: me falta, lo tengo, conseguido (por cambio, pendiente de recibir). */
type CardState = 'missing' | 'owned' | 'obtained';

/** Nodo ya filtrado de la jerarquía: lo que se pinta en cada acordeón. */
/** Grupo del marcado rápido: una sección (o la raíz) con sus cromos propios y los de toda su subsección. */
interface QuickGroup {
  readonly id: string;
  readonly title: string;
  readonly depth: number;
  readonly stickers: readonly Sticker[];
  readonly subtreeIds: readonly string[];
}

interface SectionNode {
  readonly section: Section;
  readonly depth: number;
  readonly children: readonly SectionNode[];
  /** Cromos propios de la sección que superan búsqueda y filtros. */
  readonly stickers: readonly Sticker[];
  /** Progreso de toda la subsección, independiente de filtros. */
  readonly owned: number;
  readonly total: number;
  readonly percent: number;
  readonly obtained: number;
  /** Cromos de toda la subsección que superan búsqueda y filtros. */
  readonly matches: number;
}

@Component({
  selector: 'app-collection',
  standalone: true,
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'onEscape()'
  },
  imports: [
    RouterLink,
    NgTemplateOutlet,
    CoverComponent,
    AlbumBookComponent,
    StickerFaceComponent,
    ListExportModalComponent,
    ShareLinkModalComponent,
    TradesComponent
  ],
  template: `
    <section aria-labelledby="collection-heading">
      @if (album(); as currentAlbum) {
        <a class="back-link" routerLink="/catalogo">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg>
          Volver al catálogo
        </a>
        <header class="head">
          <div class="cover-box">
            <app-cover [title]="currentAlbum.title" [coverUrl]="currentAlbum.coverUrl" [priority]="true" />
          </div>
          <div class="head-main">
            <div class="title-row">
              <div class="title-text">
                <h1 id="collection-heading">{{ currentAlbum.title }}</h1>
                <p class="subtitle">{{ caption() }}</p>
                @if (currentAlbum.description) {
                  <p class="subtitle desc">{{ currentAlbum.description }}</p>
                }
                @if (isEditable() && obtainedCount() > 0) {
                  <button type="button" class="pending-pill" (click)="openTrades()">
                    <span class="pending-dot" aria-hidden="true"></span>
                    {{ obtainedCount() === 1 ? '1 cambio pendiente' : obtainedCount() + ' cambios pendientes' }}
                  </button>
                }
              </div>
              <div class="menu-wrap">
                <button
                  type="button"
                  class="menu-btn"
                  aria-label="Más opciones del álbum"
                  aria-haspopup="menu"
                  [attr.aria-expanded]="menuOpen()"
                  (click)="toggleMenu()"
                >
                  <span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>
                  <span class="menu-label">Más</span>
                </button>
                @if (menuOpen()) {
                  <div class="menu" role="menu" aria-label="Opciones del álbum">
                    <button type="button" role="menuitem" (click)="toggleFavorite(currentAlbum.id)">
                      {{ isFavorite() ? 'Quitar de favoritos' : 'Añadir a favoritos' }}
                    </button>
                    @if (isEditable()) {
                      <button type="button" role="menuitem" (click)="openQuick('status')">
                        Marcado rápido
                      </button>
                      <button type="button" role="menuitem" (click)="openQuick('trade')">
                        Marcar cambios
                      </button>
                      <button type="button" role="menuitem" (click)="openTrades()">
                        Ver cambios{{ obtainedCount() > 0 ? ' (' + obtainedCount() + ')' : '' }}
                      </button>
                      <hr class="menu-sep" />
                      @if (confirmClear()) {
                        <div class="menu-confirm" role="group" aria-label="Confirmar desmarcar todo el álbum">
                          <p>¿Desmarcar todo el álbum? También se pondrán a 0 los repetidos.</p>
                          <div class="menu-confirm-actions">
                            <button type="button" role="menuitem" (click)="confirmClear.set(false)">Cancelar</button>
                            <button type="button" role="menuitem" class="danger-solid" (click)="clearAlbum()">Desmarcar todo</button>
                          </div>
                        </div>
                      } @else {
                        <button type="button" role="menuitem" [disabled]="!canMark(albumIds())" (click)="markAlbum()">
                          Marcar todo el álbum
                        </button>
                        <button type="button" role="menuitem" [disabled]="!canClear(albumIds())" (click)="confirmClear.set(true)">
                          Desmarcar todo el álbum
                        </button>
                      }
                      <hr class="menu-sep" />
                      <button type="button" role="menuitem" class="danger" (click)="removeAlbum(currentAlbum.id)">
                        Quitar de mis colecciones
                      </button>
                    }
                  </div>
                }
              </div>
            </div>

            @if (isEditable()) {
              <div class="stats" role="group" aria-label="Resumen de progreso">
                <div class="progress">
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
                  <span class="pct">{{ percent() }}%</span>
                </div>
                <ul class="legend">
                  <li><span class="dot have" aria-hidden="true"></span><strong>{{ owned() }}</strong> tengo</li>
                  <li><span class="dot miss" aria-hidden="true"></span><strong>{{ missing() }}</strong> faltan</li>
                  <li><span class="dot dup" aria-hidden="true"></span><strong>{{ counts().duplicates }}</strong> repes</li>
                  <li><span class="dot swap" aria-hidden="true"></span><strong>{{ obtainedCount() }}</strong> cambiados</li>
                </ul>
              </div>
            } @else {
              <div class="head-actions">
                <button type="button" class="kr-btn kr-btn--primary" (click)="associate(currentAlbum.id)">
                  <span aria-hidden="true">+</span> Asociar álbum
                </button>
              </div>
            }
          </div>
        </header>

        <div class="tabs" role="group" aria-label="Vista del álbum">
          <button type="button" class="tab" [attr.aria-pressed]="mode() === 'collection'" (click)="mode.set('collection')">
            Colección
          </button>
          @if (pages().length > 0) {
            <button type="button" class="tab" [attr.aria-pressed]="mode() === 'album'" (click)="mode.set('album')">
              Álbum físico
            </button>
          }
          @if (isEditable()) {
            <button type="button" class="tab" aria-haspopup="dialog" (click)="listModal.set('missing')">Listas</button>
            <button type="button" class="tab" aria-haspopup="dialog" (click)="shareOpen.set(true)">Compartir</button>
          }
        </div>

        @if (quickOpen() && isEditable()) {
          <div class="quick-backdrop" (click)="onQuickBackdrop($event)">
          <section class="quick" role="dialog" aria-modal="true" aria-labelledby="quick-heading">
            <header class="quick-top">
              <h3 id="quick-heading">{{ quickKind() === 'trade' ? 'Marcar cambios' : 'Marcado rápido' }}</h3>
              <button type="button" class="quick-x" aria-label="Cerrar" (click)="closeQuick()"><span aria-hidden="true">✕</span></button>
            </header>
            @if (quickKind() === 'trade') {
              <p class="note">
                Elige el cambio, toca los cromos que te faltan y márcalos como «Cambiado». Los que ya tienes o están en otro cambio no se pueden elegir.
              </p>
              <div class="t-pick" role="group" aria-label="Cambio donde marcar los cromos">
                <div class="t-chips">
                  @for (trade of albumTrades(); track trade.id) {
                    <button
                      type="button"
                      class="t-chip"
                      [style.--trade]="trade.color"
                      [attr.aria-pressed]="effectiveTargetId() === trade.id"
                      (click)="targetTradeId.set(trade.id)"
                    >
                      <i aria-hidden="true"></i>
                      <span>{{ trade.name }}</span>
                    </button>
                  }
                  <button
                    type="button"
                    class="t-chip t-new"
                    [attr.aria-pressed]="effectiveTargetId() === newTradeValue"
                    (click)="targetTradeId.set(newTradeValue)"
                  >
                    + Nuevo cambio
                  </button>
                </div>
                @if (effectiveTargetId() === newTradeValue) {
                  <div class="t-form">
                    <label class="t-name">
                      <span class="kr-visually-hidden">Nombre del cambio</span>
                      <input
                        type="text"
                        maxlength="40"
                        autocomplete="off"
                        placeholder="Nombre (p. ej. Carlos)"
                        [value]="newTradeName()"
                        (input)="newTradeName.set($any($event.target).value)"
                      />
                    </label>
                    <div class="t-colors" role="radiogroup" aria-label="Color del cambio">
                      @for (color of tradeColors; track color) {
                        <button
                          type="button"
                          role="radio"
                          class="swatch"
                          [style.--c]="color"
                          [attr.aria-checked]="effectiveNewColor() === color"
                          [attr.aria-label]="'Color ' + colorName(color)"
                          (click)="newTradeColor.set(color)"
                        ></button>
                      }
                    </div>
                  </div>
                  @if (typedExisting(); as existing) {
                    <p class="note t-hint">Ya existe «{{ existing.name }}»: los cromos se añadirán a ese cambio.</p>
                  }
                }
              </div>
            } @else {
              <p class="note">Toca los números de los cromos y aplica la acción a toda la selección. Los cromos cambiados no se modifican.</p>
            }
            <div class="q-tools">
              <button type="button" class="mini" [attr.aria-pressed]="rangeMode()" (click)="toggleRange()">Rango</button>
              <span class="q-tip">
                {{ rangeMode() ? 'Toca el primer y el último cromo del tramo.' : 'Activa «Rango» para elegir un tramo de una vez.' }}
              </span>
            </div>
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
                      [disabled]="chipDisabled(sticker.id)"
                      [attr.aria-label]="(sticker.visibleCode ?? sticker.title) + ': ' + stateName(sticker.id)"
                      (click)="toggleSelected(sticker.id, $event)"
                    >
                      {{ sticker.visibleCode ?? sticker.title }}
                    </button>
                  }
                </div>
              </div>
            }
            @if (quickMessage(); as text) {
              <p class="msg-ok" role="status">{{ text }}</p>
            }
            <div class="q-bar" role="group" aria-label="Acciones sobre la selección">
              <p class="q-count" role="status" aria-live="polite">
                <strong>{{ selected().size }}</strong>
                <span class="q-count-text">{{ selected().size === 1 ? 'seleccionado' : 'seleccionados' }}</span>
              </p>
              @if (quickKind() === 'trade') {
                <button type="button" class="mini primary swapbtn" [disabled]="selected().size === 0" (click)="applyTrade()">
                  <span class="bdot" [style.background]="barTradeColor()" aria-hidden="true"></span>
                  <span class="blabel">Marcar cambiado</span>
                </button>
              } @else {
                <button type="button" class="mini primary" [disabled]="selected().size === 0" (click)="applyQuick('have')">Lo tengo</button>
                <button type="button" class="mini danger" [disabled]="selected().size === 0" (click)="applyQuick('missing')">Me falta</button>
              }
              <button type="button" class="mini" [disabled]="selected().size === 0" (click)="clearSelection()">Limpiar</button>
              <button type="button" class="mini" (click)="closeQuick()">Cancelar</button>
            </div>
          </section>
          </div>
        }

        @if (mode() === 'album' && pages().length > 0) {
          <app-album-book [pages]="pages()" [ownedIds]="ownedIds()" [extras]="extras()" [obtainedIds]="obtainedIds()" [isEditable]="isEditable()" [pendingOf]="pendingFn" (owned)="markOwned($event.stickerId, $event.event)" (missing)="markMissing($event.stickerId, $event.event)" (changeExtras)="change($event.stickerId, $event.delta, $event.event)" (swap)="conseguir($event.stickerId, $event.event)" />
        } @else {
          <div class="toolbar">
            <div class="search-row">
              <label class="field search">
                <span class="kr-visually-hidden">Buscar por número o nombre</span>
                <input
                  type="search"
                  autocomplete="off"
                  placeholder="Buscar #145 o nombre..."
                  [value]="query()"
                  (input)="setQuery($any($event.target).value)"
                />
                @if (query()) {
                  <button type="button" class="clear-search" aria-label="Borrar búsqueda" (click)="setQuery('')">
                    <span aria-hidden="true">✕</span>
                  </button>
                }
              </label>
              <label class="order">
                <span class="kr-visually-hidden">Ordenar</span>
                <svg class="order-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7 4v16" /><path d="m3 16 4 4 4-4" /><path d="M17 20V4" /><path d="m13 8 4-4 4 4" /></svg>
                <select [value]="order()" (change)="order.set($any($event.target).value)">
                  <option value="asc">Orden del álbum</option>
                  <option value="desc">Orden inverso</option>
                </select>
              </label>
            </div>

            <div class="filter-strip">
            @if (isEditable()) {
            <div class="views" role="group" aria-label="Filtrar cromos">
              @for (view of views; track view.key) {
                <button
                  type="button"
                  class="view"
                  [attr.aria-pressed]="filter() === view.key"
                  (click)="setFilter(view.key)"
                >
                  {{ view.label }}@if (view.key !== 'all') { ({{ counts()[view.key] }}) }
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
            </div>
          </div>

          <div class="results-row">
            <p class="results" role="status" aria-live="polite">
              @if (filtering()) {
                {{ visibleTotal() }} cromos coinciden con la búsqueda y los filtros
              } @else {
                {{ stickers().length }} cromos en el álbum
              }
            </p>
            @if (content().sections.length > 0) {
              <div class="expand-links" role="group" aria-label="Secciones">
                <button type="button" class="exp-btn" (click)="expandAll()">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6" /></svg>
                  Expandir todo
                </button>
                <button type="button" class="exp-btn" (click)="collapseAll()">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 15 6-6 6 6" /></svg>
                  Contraer todo
                </button>
              </div>
            }
          </div>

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
                <h3 class="acc-head" [class.open]="isOpen(node.section.id)">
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
                  @if (isEditable()) {
                    <div class="menu-wrap sec-menu-wrap">
                      <button
                        type="button"
                        class="sec-menu-btn"
                        [attr.aria-label]="'Opciones de la sección ' + node.section.title"
                        aria-haspopup="menu"
                        [attr.aria-expanded]="sectionMenu() === node.section.id"
                        (click)="toggleSectionMenu(node.section.id)"
                      >
                        <span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>
                      </button>
                      @if (sectionMenu() === node.section.id) {
                        <div class="menu menu--compact" role="menu" [attr.aria-label]="'Opciones de ' + node.section.title">
                          <button type="button" role="menuitem" [disabled]="!canMark(sectionIds(node))" (click)="markSection(node)">
                            Marcar toda la sección
                          </button>
                          <button type="button" role="menuitem" [disabled]="!canClear(sectionIds(node))" (click)="clearSection(node)">
                            Desmarcar toda la sección
                          </button>
                        </div>
                      }
                    </div>
                  }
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
                  <app-sticker-face
                    [sticker]="sticker"
                    [state]="isEditable() ? stateOf(sticker.id) : 'catalog'"
                    [interactive]="isEditable()"
                    [compact]="false"
                    [dimmed]="isEditable() && stateOf(sticker.id) !== 'owned'"
                    [pending]="pendingOf(sticker.id)"
                    [extras]="extraOf(sticker.id)"
                    (missing)="markMissing(sticker.id, $event.event)"
                    (owned)="markOwned(sticker.id, $event.event)"
                    (changeExtras)="change(sticker.id, $event.delta, $event.event)"
                    (swap)="conseguir(sticker.id, $event.event)"
                  />
                </li>
              }
            </ul>
          </ng-template>
        }

        @if (isEditable()) {
          <app-trades [albumId]="currentAlbum.id" label="Cambios de este álbum" [showTrigger]="false" />
        }

        @if (shareOpen() && isEditable()) {
          <app-share-link-modal [albumId]="currentAlbum.id" [albumTitle]="currentAlbum.title" (closed)="shareOpen.set(false)" />
        }

        @if (listModal(); as which) {
          <app-list-export-modal
            [albumTitle]="currentAlbum.title"
            [content]="content()"
            [ownedIds]="ownedIds()"
            [obtainedIds]="obtainedIds()"
            [extras]="extras()"
            [initialList]="which"
            (closed)="listModal.set(null)"
          />
        }
      } @else {
        <a class="back-link" routerLink="/catalogo">Volver al catálogo</a>
        <h1 id="collection-heading">Álbum no encontrado</h1>
        <p>No existe un álbum con ese identificador en el catálogo.</p>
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
        display: inline-flex;
        align-items: center;
        gap: 0.375rem;
        min-height: 2.5rem;
        margin-block-end: 1rem;
        padding: 0 0.875rem 0 0.625rem;
        font-size: 0.9375rem;
        font-weight: 600;
        color: var(--kr-blue-700, #1740b8);
        text-decoration: none;
        background: var(--kr-blue-100, #e7eefd);
        border: 1px solid #c3d3f7;
        border-radius: 999px;
        transition: background-color 0.15s, transform 0.15s;
      }

      .back-link:hover {
        background: #d5e1fb;
      }

      .back-link:hover svg {
        transform: translateX(-2px);
      }

      .back-link svg {
        transition: transform 0.15s;
      }

      .head {
        display: flex;
        align-items: flex-start;
        width: 100%;
        gap: 0.75rem;
        margin-block-end: 0.75rem;
      }

      .cover-box {
        flex: none;
        flex-shrink: 0;
        width: 6.5rem;
      }

      .head-main {
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: 0.25rem;
        min-width: 0;
      }

      .head h1 {
        margin: 0;
        font-size: 1.25rem;
        line-height: 1.3;
        overflow-wrap: anywhere;
      }

      .subtitle {
        margin: 0;
        font-size: 0.8125rem;
        color: var(--kr-muted, #51607d);
      }

      .head-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
        margin-block-start: 0.5rem;
      }

      .stats {
        display: flex;
        flex-direction: column;
        gap: 0.375rem;
        margin-block-start: 0.25rem;
      }

      .progress {
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }

      .progress .bar {
        flex: 1;
        max-width: 22rem;
      }

      .pct {
        font-size: 0.8125rem;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }

      .legend {
        display: flex;
        flex-wrap: wrap;
        gap: 0.125rem 0.75rem;
        margin: 0;
        padding: 0;
        font-size: 0.8125rem;
        color: var(--kr-muted, #51607d);
        list-style: none;
      }

      .legend li {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        white-space: nowrap;
      }

      .legend strong {
        color: var(--kr-ink, #0f1b33);
        font-variant-numeric: tabular-nums;
      }

      .dot {
        width: 0.5rem;
        height: 0.5rem;
        border-radius: 50%;
      }

      .dot.have {
        background: var(--owned);
      }

      .dot.miss {
        background: var(--missing);
      }

      .dot.dup {
        background: #1d4ed8;
      }

      .dot.swap {
        background: #ea580c;
      }

      .bar {
        height: 0.5rem;
        overflow: hidden;
        background: #e8eaed;
        border-radius: 0.25rem;
      }

      .fill {
        display: block;
        height: 100%;
        background: var(--owned);
      }

      .title-row {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 0.5rem;
      }

      .title-text {
        min-width: 0;
      }

      .menu-wrap {
        position: relative;
        flex: none;
      }

      .menu-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        min-width: 2.5rem;
        height: 2.5rem;
        padding: 0 0.75rem;
        font: inherit;
        font-size: 0.9375rem;
        font-weight: 600;
        color: var(--kr-blue-900, #0b1f4d);
        cursor: pointer;
        touch-action: manipulation;
        background: #f5f7fb;
        border: 1.5px solid #9fb1d6;
        border-radius: 0.75rem;
        transition: background-color 0.15s, border-color 0.15s;
      }

      .menu-btn .dots,
      .sec-menu-btn .dots {
        display: flex;
        flex-direction: row;
        gap: 0.25rem;
      }

      .menu-btn .dots i,
      .sec-menu-btn .dots i {
        width: 0.3125rem;
        height: 0.3125rem;
        background: currentColor;
        border-radius: 50%;
      }

      .menu-btn:hover {
        background: #e7eefd;
        border-color: var(--kr-blue-600, #1d4fd7);
      }

      .menu-btn:active {
        background: #d5e1fb;
      }

      .menu-btn[aria-expanded='true'] {
        color: #fff;
        background: var(--kr-blue-600, #1d4fd7);
        border-color: var(--kr-blue-600, #1d4fd7);
      }

      @media (min-width: 48rem) {
        .menu-btn {
          height: 2.25rem;
        }
      }

      /* Por debajo de 360 px solo queda el icono ⋯. */
      @media (max-width: 22.49rem) {
        .menu-btn .menu-label {
          display: none;
        }

        .menu-btn {
          padding: 0;
          width: 2.5rem;
        }
      }

      .pending-pill {
        display: inline-flex;
        gap: 0.375rem;
        align-items: center;
        min-height: 2rem;
        margin-block-start: 0.5rem;
        padding: 0 0.75rem;
        font: inherit;
        font-size: 0.8125rem;
        font-weight: 700;
        color: #9a3412;
        cursor: pointer;
        touch-action: manipulation;
        background: #ffedd5;
        border: 1.5px solid #f97316;
        border-radius: 999px;
      }

      .pending-pill:hover {
        background: #fed7aa;
      }

      .pending-dot {
        width: 0.5rem;
        height: 0.5rem;
        background: #f97316;
        border-radius: 50%;
      }

      .menu-sep {
        width: 100%;
        height: 1px;
        margin: 0.25rem 0;
        background: #e3e8f2;
        border: 0;
      }

      .menu button:disabled {
        color: #8a93a6;
        cursor: not-allowed;
        background: none;
      }

      .menu-confirm {
        padding: 0.5rem 0.5rem 0.25rem;
      }

      .menu-confirm p {
        margin: 0 0 0.5rem;
        font-size: 0.875rem;
        line-height: 1.4;
        color: var(--kr-ink, #0f1b33);
      }

      .menu-confirm-actions {
        display: flex;
        gap: 0.5rem;
      }

      .menu-confirm-actions button {
        flex: 1;
        padding-inline: 0.5rem;
        text-align: center;
        border: 1px solid #e3e8f2;
      }

      .menu button.danger-solid {
        color: #fff;
        background: #c02626;
        border-color: #c02626;
      }

      .menu button.danger-solid:hover,
      .menu button.danger-solid:focus-visible {
        background: #a31f1f;
      }

      .menu--compact {
        min-width: 12.5rem;
      }

      .sec-menu-wrap {
        display: flex;
        align-items: center;
        padding-inline-end: 0.25rem;
      }

      .sec-menu-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.75rem;
        height: 2.75rem;
        padding: 0;
        color: #3c4043;
        cursor: pointer;
        touch-action: manipulation;
        background: none;
        border: 0;
        border-radius: 0.5rem;
      }

      .sec-menu-btn:hover,
      .sec-menu-btn[aria-expanded='true'] {
        color: var(--kr-blue-900, #0b1f4d);
        background: #e7eefd;
      }

      .menu {
        position: absolute;
        inset-block-start: 100%;
        right: 0;
        z-index: 30;
        display: flex;
        flex-direction: column;
        min-width: 13.5rem;
        max-width: calc(100vw - 2rem);
        padding: 0.25rem;
        background: #fff;
        border: 1px solid #e3e8f2;
        border-radius: 0.75rem;
        box-shadow: 0 8px 20px -6px rgba(15, 27, 51, 0.25);
      }

      .menu button {
        min-height: 2.75rem;
        padding: 0 0.75rem;
        font: inherit;
        font-size: 0.9375rem;
        color: var(--kr-ink, #0f1b33);
        text-align: start;
        cursor: pointer;
        background: none;
        border: 0;
        border-radius: 0.5rem;
      }

      .menu button:hover,
      .menu button:focus-visible {
        background: #f5f7fb;
      }

      .menu button.danger {
        color: #c02626;
      }

      .toolbar > * {
        min-width: 0;
        max-width: 100%;
      }

      /* PC: los grupos de filtros conservan su disposición (la tira no genera caja). */
      .filter-strip {
        display: contents;
      }

      /* Móvil: todos los filtros en una única fila deslizable. */
      @media (max-width: 47.99rem) {
        .toolbar .filter-strip {
          display: flex !important;
          flex-direction: row !important;
          flex-wrap: nowrap !important;
          align-items: center;
          gap: 0.375rem;
          width: 100%;
          max-width: 100%;
          min-width: 0;
          overflow-x: auto;
          overflow-y: hidden;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
          -ms-overflow-style: none;
          padding-inline-end: 1.5rem;
          -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 2rem), transparent);
          mask-image: linear-gradient(to right, #000 calc(100% - 2rem), transparent);
        }

        .toolbar .filter-strip::-webkit-scrollbar {
          display: none;
        }

        /* Los grupos intermedios no crean caja: sus botones entran en la misma fila. */
        .toolbar .filter-strip > .views {
          display: contents;
        }

        .toolbar .filter-strip .view {
          flex: 0 0 auto;
          min-height: 2.25rem;
          padding: 0.3125rem 0.625rem;
          font-size: 0.75rem;
          white-space: nowrap;
        }

        .toolbar .filter-strip .attr-name {
          flex: 0 0 auto;
          font-size: 0.75rem;
          white-space: nowrap;
        }
      }

      .search {
        position: relative;
      }

      .search input {
        padding-inline-end: 2.75rem;
      }

      .clear-search {
        position: absolute;
        inset-block-end: 0;
        inset-inline-end: 0;
        width: 2.75rem;
        height: 2.75rem;
        font: inherit;
        color: #5f6368;
        cursor: pointer;
        background: none;
        border: 0;
      }

      @media (min-width: 48rem) {
        .cover-box {
          width: 8.75rem;
        }

        .head {
          gap: 1.25rem;
        }

        .head h1 {
          font-size: 1.75rem;
        }
      }

      .tabs {
        display: flex;
        gap: 0.25rem;
        margin-block: 0.5rem 0.75rem;
        padding: 0.25rem;
        background: #e7eaf2;
        border-radius: 0.875rem;
      }

      .tab {
        flex: 1 1 0;
        min-height: 2.5rem;
        padding: 0 0.5rem;
        font: inherit;
        font-size: 0.9375rem;
        color: var(--kr-ink, #0f1b33);
        cursor: pointer;
        touch-action: manipulation;
        background: none;
        border: 0;
        border-radius: 0.625rem;
      }

      .tab[aria-pressed='true'] {
        font-weight: 600;
        color: #1740b8;
        background: #fff;
        box-shadow: 0 1px 3px rgba(15, 27, 51, 0.15);
      }

      @media (min-width: 48rem) {
        .tabs {
          display: inline-flex;
        }

        .tab {
          flex: none;
          min-width: 8rem;
        }
      }

      .toolbar {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        min-width: 0;
        max-width: 100%;
        gap: 0.75rem;
        margin-block-start: 1rem;
      }

      .views {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
      }

      .results-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.25rem 1rem;
        margin-block-start: 1rem;
      }

      .results-row .results {
        margin: 0;
      }

      .expand-links {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin-inline-start: auto;
      }

      .exp-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        min-height: 2.5rem;
        padding: 0 0.75rem 0 0.5rem;
        font: inherit;
        font-size: 0.875rem;
        font-weight: 600;
        color: var(--kr-blue-700, #1740b8);
        white-space: nowrap;
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 1px solid #9fb1d6;
        border-radius: 999px;
      }

      .exp-btn:hover {
        background: var(--kr-blue-100, #e7eefd);
        border-color: var(--kr-blue-600, #1d4fd7);
      }

      @media (max-width: 29rem) {
        .results-row .results {
          flex: 1 1 100%;
        }

        .expand-links {
          flex: 1 1 100%;
          margin-inline-start: 0;
        }

        .exp-btn {
          flex: 1 1 0;
          justify-content: center;
        }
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
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: end;
        gap: 0.5rem;
      }

      .order {
        position: relative;
        display: flex;
        align-items: center;
      }

      .order-icon {
        position: absolute;
        inset-inline-start: 0.625rem;
        color: var(--kr-blue-700, #1740b8);
        pointer-events: none;
      }

      .order select {
        width: 100%;
        min-height: 2.75rem;
        padding: 0 0.625rem 0 2.125rem;
        font: inherit;
        font-size: 0.875rem;
        color: #202124;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
      }

      @media (max-width: 29rem) {
        .order select {
          width: 2.75rem;
          padding: 0;
          padding-right: 0 !important;
          color: transparent;
          background-image: none !important;
        }

        .order select option {
          color: #202124;
        }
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
        display: flex;
        align-items: stretch;
        margin: 0;
        font-size: 1rem;
        background: #f8f9fa;
        border-radius: 0.5rem;
      }

      .acc-head.open {
        border-end-start-radius: 0;
        border-end-end-radius: 0;
        border-block-end: 1px solid #bdc1c6;
      }

      .acc-button {
        display: grid;
        grid-template-columns: 1.5rem 1fr;
        gap: 0.125rem 0.25rem;
        align-items: center;
        flex: 1;
        min-width: 0;
        min-height: 2.75rem;
        padding: 0.5rem 0.75rem;
        font: inherit;
        text-align: start;
        color: #202124;
        cursor: pointer;
        touch-action: manipulation;
        background: transparent;
        border: 0;
        border-radius: 0.5rem;
      }

      .acc-button[aria-expanded='true'] {
        border-end-start-radius: 0;
        border-end-end-radius: 0;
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
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.5rem;
        margin: 0.25rem 0;
        padding: 0;
        list-style: none;
      }

      .grid > li {
        min-width: 0;
        scroll-margin-block: 5rem;
        border-radius: 0.875rem;
      }

      @media (min-width: 40rem) {
        .grid {
          grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
          gap: 0.75rem;
        }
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

      .quick-backdrop {
        position: fixed;
        inset: 0;
        z-index: 100;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0.75rem;
        background: rgba(15, 27, 51, 0.55);
      }

      .quick {
        box-sizing: border-box;
        width: min(38rem, 100%);
        max-height: 90vh;
        padding: 0 1rem 0.75rem;
        overflow-y: auto;
        overscroll-behavior: contain;
        background: #fff;
        border-radius: 1rem;
        box-shadow: 0 16px 40px -8px rgba(15, 27, 51, 0.45);
      }

      .quick-top {
        position: sticky;
        top: 0;
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding-block: 0.875rem 0.5rem;
        background: #fff;
      }

      .quick h3 {
        margin: 0;
      }

      .quick-x {
        flex: none;
        width: 2.75rem;
        height: 2.75rem;
        font: inherit;
        color: inherit;
        cursor: pointer;
        background: none;
        border: 1px solid #5f6368;
        border-radius: 50%;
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

      .qchip:disabled[data-state='owned'] {
        cursor: not-allowed;
        opacity: 0.55;
      }

      .q-tools {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
        margin-block-start: 0.75rem;
      }

      .q-tools .mini[aria-pressed='true'] {
        color: #fff;
        background: #1a3d7c;
        border-color: #1a3d7c;
      }

      .q-tip {
        font-size: 0.8125rem;
        color: #3c4043;
      }

      .t-pick {
        margin-block-start: 0.5rem;
        padding: 0.5rem;
        background: #fff7ed;
        border: 1px solid #fdba74;
        border-radius: 0.75rem;
      }

      .t-chips {
        display: flex;
        flex-wrap: nowrap;
        gap: 0.375rem;
        padding-block-end: 0.125rem;
        overflow-x: auto;
        scrollbar-width: none;
      }

      .t-chips::-webkit-scrollbar {
        display: none;
      }

      .t-chip {
        display: inline-flex;
        flex: none;
        gap: 0.375rem;
        align-items: center;
        max-width: 11rem;
        min-height: 2.5rem;
        padding: 0 0.75rem;
        font: inherit;
        font-size: 0.875rem;
        font-weight: 600;
        color: #202124;
        white-space: nowrap;
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 1.5px solid #9aa0a6;
        border-radius: 999px;
      }

      .t-chip i {
        flex: none;
        width: 0.75rem;
        height: 0.75rem;
        background: var(--trade);
        border-radius: 50%;
      }

      .t-chip span {
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .t-chip[aria-pressed='true'] {
        border-color: var(--trade, #1a3d7c);
        box-shadow: inset 0 0 0 1.5px var(--trade, #1a3d7c);
      }

      .t-new[aria-pressed='true'] {
        color: #fff;
        background: #1a3d7c;
        border-color: #1a3d7c;
        box-shadow: none;
      }

      .t-form {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
        margin-block-start: 0.5rem;
      }

      .t-name {
        flex: 1 1 11rem;
        min-width: 0;
      }

      .t-name input {
        box-sizing: border-box;
        width: 100%;
        min-height: 2.5rem;
        padding: 0 0.75rem;
        font: inherit;
        color: #202124;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 0.5rem;
      }

      .t-colors {
        display: flex;
        gap: 0.375rem;
      }

      .swatch {
        flex: none;
        width: 1.75rem;
        height: 1.75rem;
        padding: 0;
        cursor: pointer;
        touch-action: manipulation;
        background: var(--c);
        border: 2px solid #fff;
        border-radius: 50%;
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.25);
      }

      .swatch[aria-checked='true'] {
        box-shadow: 0 0 0 2px #fff, 0 0 0 4px #202124;
      }

      .t-hint {
        margin: 0.375rem 0 0;
        font-size: 0.8125rem;
      }

      /* Barra de acciones: pegada al fondo del popup; todos los botones en una sola línea. */
      .q-bar {
        position: sticky;
        bottom: 0;
        z-index: 3;
        display: flex;
        flex-wrap: nowrap;
        gap: 0.375rem;
        align-items: center;
        box-sizing: border-box;
        margin-block-start: 0.75rem;
        padding: 0.375rem;
        background: #fff;
        border: 1px solid #9fb1d6;
        border-radius: 0.875rem;
        box-shadow: 0 8px 24px -6px rgba(15, 27, 51, 0.35);
      }

      .q-count {
        display: flex;
        flex: none;
        gap: 0.25rem;
        align-items: baseline;
        margin: 0;
        padding-inline: 0.375rem;
        font-size: 0.875rem;
        font-weight: 600;
        white-space: nowrap;
      }

      .q-count strong {
        min-width: 1.25rem;
        font-size: 1rem;
        text-align: center;
        font-variant-numeric: tabular-nums;
      }

      .q-bar .mini {
        flex: 1 1 0;
        min-width: 0;
        padding: 0 0.5rem;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .swapbtn {
        display: inline-flex;
        gap: 0.375rem;
        align-items: center;
        justify-content: center;
      }

      .bdot {
        flex: none;
        width: 0.75rem;
        height: 0.75rem;
        border: 2px solid #fff;
        border-radius: 50%;
      }

      .blabel {
        overflow: hidden;
        text-overflow: ellipsis;
      }

      @media (max-width: 29.99rem) {
        .q-count-text {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }

        .q-count {
          padding-inline: 0.125rem;
        }

        .q-bar .mini {
          padding: 0 0.25rem;
          font-size: 0.75rem;
        }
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


      @media (min-width: 40rem) {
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
export class CollectionComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected readonly store = inject(CollectionStore);
  private readonly catalog = inject(CatalogStore);
  private readonly auth = inject(AuthSessionService);
  private readonly router = inject(Router);
  protected readonly favorites = inject(FavoritesStore);
  protected readonly isFavorite = computed(() => {
    const album = this.album();
    return !!album && this.favorites.favoriteAlbumIds().has(album.id);
  });
  /** El parámetro se observa: Angular reutiliza el componente si solo cambia `albumId`. */
  private readonly albumId = toSignal(this.route.paramMap.pipe(map((params) => params.get('albumId'))), {
    initialValue: this.route.snapshot.paramMap.get('albumId')
  });
  readonly album = computed(() => this.catalog.albumById(this.albumId()));
  /** `true` si el álbum está asociado al usuario y puede editarse. */
  protected readonly isEditable = computed(() => {
    const album = this.album();
    return !!album && this.auth.isAuthenticated() && this.store.addedAlbumIds().has(album.id);
  });
  /** «Deportes · Cromos». */
  protected readonly caption = computed(() => {
    const album = this.album();
    if (!album) return '';
    const label = (list: readonly { id: string; label: string }[], id: string): string =>
      list.find((item) => item.id === id)?.label ?? id;
    return [
      label(albumCategories, album.category),
      label(collectionKinds, album.kind),
      album.publisher,
      album.seasonYear
    ]
      .filter(Boolean)
      .join(' · ');
  });
  /** Menú «⋯ Más» de opciones del álbum. */
  readonly menuOpen = signal(false);
  /** Sección con su menú «⋯» abierto (solo uno a la vez, y nunca junto al global). */
  protected readonly sectionMenu = signal<string | null>(null);
  /** Paso de confirmación para «Desmarcar todo el álbum». */
  protected readonly confirmClear = signal(false);
  private readonly toast = inject(ToastService);
  /** Ventana de listados abierta (y con qué lista), o `null`. */
  protected readonly listModal = signal<ExportList | null>(null);
  protected readonly shareOpen = signal(false);
  readonly content = computed<AlbumContent>(() => {
    const album = this.album();
    return album ? this.catalog.contentFor(album.id) : { sections: [], stickers: [] };
  });
  readonly stickers = computed(() => this.content().stickers);

  readonly views: readonly { key: ViewKey; label: string }[] = [
    { key: 'all', label: 'Todos' },
    { key: 'missing', label: 'Me faltan' },
    { key: 'owned', label: 'Lo tengo' },
    { key: 'duplicates', label: 'Repetidos' },
    { key: 'obtained', label: 'Cambiados' }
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
  /** Qué hace el panel: marcado rápido de posesión o marcado de cromos como «Cambiado». */
  readonly quickKind = signal<QuickKind>('status');
  /** Con «Rango» activo, tocar un cromo selecciona todo el tramo desde el último tocado. */
  readonly rangeMode = signal(false);
  private anchorId: string | null = null;
  /** Color elegido para el cambio nuevo; `null` = el sugerido (el menos usado). */
  readonly newTradeColor = signal<string | null>(null);
  protected readonly newTradeValue = NEW_TRADE;
  protected readonly tradeColors = TRADE_COLORS;
  readonly emptySet: ReadonlySet<string> = new Set<string>();
  readonly selected = signal<ReadonlySet<string>>(this.emptySet);
  readonly quickMessage = signal<string | null>(null);

  readonly mode = signal<'collection' | 'album'>('collection');
  readonly pages = computed(() => {
    const album = this.album();
    return album ? getAlbumPages(album.id, this.stickers()) : [];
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
  protected readonly effectiveNewColor = computed(() => this.newTradeColor() ?? this.store.suggestColor());
  /** Color que muestra el botón «Marcar cambiado»: el del cambio elegido o el del nuevo. */
  protected readonly barTradeColor = computed(() =>
    this.effectiveTargetId() === NEW_TRADE ? this.effectiveNewColor() : this.targetColor()
  );
  /** Si el nombre escrito coincide con un cambio existente del álbum, se reutilizará. */
  protected readonly typedExisting = computed(() => {
    const name = this.newTradeName().trim().toLowerCase();
    return name ? this.albumTrades().find((trade) => trade.name.trim().toLowerCase() === name) : undefined;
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
      this.newTradeColor.set(null);
      this.selected.set(this.emptySet);
      this.anchorId = null;
      this.rangeMode.set(false);
      this.quickMessage.set(null);
      this.listModal.set(null);
      this.menuOpen.set(false);
      this.expanded.set(this.initialExpanded());
    });
  });

  /** Al pasar a modo consulta: cierra el marcado rápido, limpia la selección y quita filtros personales. */
  private readonly leaveManagement = effect(() => {
    if (this.isEditable()) return;
    untracked(() => {
      this.quickOpen.set(false);
      this.rangeMode.set(false);
      this.anchorId = null;
      this.listModal.set(null);
      this.selected.set(this.emptySet);
      this.quickMessage.set(null);
      if (this.filter() !== 'all') this.filter.set('all');
    });
  });

  /** Visitante: pide registro. Con sesión: asocia el álbum. */
  protected associate(albumId: string): void {
    if (!this.auth.isAuthenticated()) {
      void this.router.navigate(['/entrar'], { queryParams: { modo: 'registro' } });
      return;
    }
    this.store.addAlbum(albumId);
    this.toast.show('Álbum añadido a tus colecciones');
  }

  protected onDocumentClick(event: Event): void {
    if (!this.menuOpen() && this.sectionMenu() === null) return;
    const target = event.target;
    if (target instanceof Element && target.closest('.menu-wrap')) return;
    this.closeMenus();
  }

  private closeMenus(): void {
    this.menuOpen.set(false);
    this.sectionMenu.set(null);
    this.confirmClear.set(false);
  }

  private readonly trades = viewChild(TradesComponent);

  /** Abre el panel de cambios filtrado por este álbum. */
  protected openTrades(): void {
    this.closeMenus();
    this.trades()?.show();
  }

  protected toggleMenu(): void {
    const open = !this.menuOpen();
    this.closeMenus();
    this.menuOpen.set(open);
  }

  protected toggleSectionMenu(id: string): void {
    const open = this.sectionMenu() !== id;
    this.closeMenus();
    this.sectionMenu.set(open ? id : null);
  }

  protected toggleFavorite(albumId: string): void {
    const adding = !this.favorites.favoriteAlbumIds().has(albumId);
    this.favorites.toggle(albumId);
    this.closeMenus();
    this.toast.show(adding ? 'Añadido a favoritos' : 'Quitado de favoritos');
  }

  protected removeAlbum(albumId: string): void {
    this.store.removeAlbum(albumId);
    this.closeMenus();
    this.toast.show('Álbum quitado de tus colecciones', {
      actionLabel: 'Deshacer',
      action: () => this.store.addAlbum(albumId)
    });
  }

  protected albumIds(): readonly string[] {
    return this.stickers().map((sticker) => sticker.id);
  }

  protected sectionIds(node: SectionNode): readonly string[] {
    return stickerIdsInSubtree(this.content(), node.section.id);
  }

  /** Hay algún cromo que marcar (los pendientes de recibir no cuentan). */
  protected canMark(ids: readonly string[]): boolean {
    const owned = this.ownedIds();
    const pending = this.obtainedIds();
    return ids.some((id) => !owned.has(id) && !pending.has(id));
  }

  /** Hay algún cromo con ejemplar o repetidos que desmarcar. */
  protected canClear(ids: readonly string[]): boolean {
    const owned = this.ownedIds();
    const extras = this.extras();
    const pending = this.obtainedIds();
    return ids.some((id) => !pending.has(id) && (owned.has(id) || (extras.get(id) ?? 0) > 0));
  }

  protected markAlbum(): void {
    this.bulk(this.albumIds(), 'have', 'del álbum');
  }

  protected clearAlbum(): void {
    this.bulk(this.albumIds(), 'missing', 'del álbum');
  }

  protected markSection(node: SectionNode): void {
    this.bulk(this.sectionIds(node), 'have', `de «${node.section.title}»`);
  }

  protected clearSection(node: SectionNode): void {
    this.bulk(this.sectionIds(node), 'missing', `de «${node.section.title}»`);
  }

  /** Marca o desmarca en lote y ofrece «Deshacer» con las cantidades previas guardadas en memoria. */
  private bulk(ids: readonly string[], action: 'have' | 'missing', scope: string): void {
    this.closeMenus();
    const previous: ReadonlyMap<string, BulkPrevious> = this.store.bulkSet(ids, action);
    if (previous.size === 0) {
      this.toast.show('No había nada que cambiar.');
      return;
    }
    const n = previous.size;
    const noun = n === 1 ? 'cromo' : 'cromos';
    const done =
      action === 'have'
        ? n === 1 ? 'marcado como «Lo tengo»' : 'marcados como «Lo tengo»'
        : n === 1 ? 'desmarcado' : 'desmarcados';
    this.toast.show(
      `${n} ${noun} ${scope} ${done}.`,
      { actionLabel: 'Deshacer', action: () => this.store.restoreBulk(previous) }
    );
  }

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
    const raw = this.query().trim().toLowerCase();
    // «#145» y «145» son lo mismo; un número busca ese cromo exacto (145, «LIG-145», «k03» → 3...) y también el texto.
    const term = raw.startsWith('#') ? raw.slice(1).trim() : raw;
    const wanted = /^\d+$/.test(term) ? Number(term) : null;
    const codeNumber = (code: string): number | null => {
      const digits = code.match(/(\d+)\D*$/);
      return digits ? Number(digits[1]) : null;
    };
    const attributes = Object.entries(this.attributeValues());
    return (sticker: Sticker): boolean => {
      if (filter === 'missing' && (owned.has(sticker.id) || obtained.has(sticker.id))) return false;
      if (filter === 'owned' && !owned.has(sticker.id)) return false;
      if (filter === 'duplicates' && (extras.get(sticker.id) ?? 0) < 1) return false;
      if (filter === 'obtained' && !obtained.has(sticker.id)) return false;
      if (attributes.some(([name, value]) => sticker.attributes?.[name] !== value)) return false;
      if (!term) return true;
      const code = sticker.visibleCode?.toLowerCase() ?? '';
      if (wanted !== null) {
        return code === term || (code !== '' && codeNumber(code) === wanted) || sticker.title.toLowerCase().includes(term);
      }
      return code.includes(term) || sticker.title.toLowerCase().includes(term);
    };
  });

  private ordered(list: readonly Sticker[]): readonly Sticker[] {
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
    // Todas las secciones plegadas al abrir el álbum; solo se despliega el camino de ?section= si viene en la URL.
    const open = new Set<string>();
    const requested = this.route.snapshot.queryParamMap.get('section');
    if (requested !== null) for (const node of sectionPath(content, requested)) open.add(node.id);
    return open;
  }

  extraOf(id: string): number {
    return this.extras().get(id) ?? 0;
  }

  /** Cambio pendiente del cromo (si está «Conseguido»). */
  protected readonly pendingFn = (id: string): StickerPending | undefined => this.pendingOf(id);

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

  /** Cromos del álbum en el orden del panel; sirve para resolver los rangos. */
  private readonly quickOrder = computed(() => this.quickGroups().flatMap((group) => group.stickers.map((sticker) => sticker.id)));

  /**
   * Los cambiados no se pueden seleccionar: así el marcado nunca toca cambios pendientes. En «Marcar cambios»
   * tampoco los que ya se tienen (solo se reservan cromos que faltan).
   */
  private selectable(ids: readonly string[]): string[] {
    const obtained = this.obtainedIds();
    const owned = this.ownedIds();
    const tradeMode = this.quickKind() === 'trade';
    return ids.filter((id) => !obtained.has(id) && !(tradeMode && owned.has(id)));
  }

  protected chipDisabled(id: string): boolean {
    return !this.isEditable() || this.selectable([id]).length === 0;
  }

  /** Abre el panel en ese modo; si ya estaba abierto en el mismo modo, lo cierra. */
  protected openQuick(kind: QuickKind): void {
    this.menuOpen.set(false);
    if (this.quickOpen() && this.quickKind() === kind) {
      this.closeQuick();
      return;
    }
    this.quickKind.set(kind);
    this.selected.set(this.emptySet);
    this.anchorId = null;
    this.quickMessage.set(null);
    this.quickOpen.set(true);
  }

  protected onEscape(): void {
    this.closeMenus();
    if (this.quickOpen()) this.closeQuick();
  }

  protected onQuickBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closeQuick();
  }

  protected closeQuick(): void {
    this.quickOpen.set(false);
    this.selected.set(this.emptySet);
    this.anchorId = null;
    this.rangeMode.set(false);
    this.quickMessage.set(null);
  }

  protected clearSelection(): void {
    this.selected.set(this.emptySet);
    this.anchorId = null;
  }

  protected toggleRange(): void {
    this.rangeMode.update((on) => !on);
    this.anchorId = null;
  }

  protected colorName(color: string): string {
    return COLOR_NAMES[color] ?? color;
  }

  /** Con «Rango» (o Mays + clic) y un cromo de partida, selecciona el tramo; si no, alterna el cromo tocado. */
  toggleSelected(id: string, event?: MouseEvent): void {
    if (!this.isEditable() || this.chipDisabled(id)) return;
    this.quickMessage.set(null);
    const anchor = this.anchorId;
    if ((this.rangeMode() || event?.shiftKey) && anchor !== null && anchor !== id) {
      const order = this.quickOrder();
      const from = order.indexOf(anchor);
      const to = order.indexOf(id);
      if (from >= 0 && to >= 0) {
        const ids = this.selectable(order.slice(Math.min(from, to), Math.max(from, to) + 1));
        this.selected.update((current) => new Set([...current, ...ids]));
        this.anchorId = id;
        return;
      }
    }
    this.selected.update((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
    this.anchorId = id;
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

  /** «Marcar cambiado»: asigna la selección al cambio elegido (o al nuevo, con su nombre y color). */
  applyTrade(): void {
    const albumId = this.albumId();
    if (!this.isEditable() || !albumId) return;
    const ids = this.selectable([...this.selected()]);
    if (ids.length === 0) return;
    const target = this.effectiveTargetId();
    const tradeId =
      target === NEW_TRADE
        ? this.store.getOrCreateTrade(albumId, this.newTradeName(), this.effectiveNewColor())
        : target;
    const result = this.store.markStickersAsTraded(ids, tradeId);
    const name = this.store.trades().find((trade) => trade.id === tradeId)?.name ?? '';
    this.targetTradeId.set(tradeId);
    this.newTradeName.set('');
    this.newTradeColor.set(null);
    this.selected.set(this.emptySet);
    this.anchorId = null;
    this.quickMessage.set(
      `${result.marked} ${result.marked === 1 ? 'cromo marcado' : 'cromos marcados'} como «Cambiado» en «${name}»` +
        (result.skipped > 0 ? ` (${result.skipped} no se pudieron añadir).` : '.')
    );
  }

  /** Aplica la acción solo a la selección. Los cromos cambiados nunca se tocan. */
  applyQuick(action: 'have' | 'missing'): void {
    if (!this.isEditable()) return;
    let changed = 0;
    for (const id of this.selected()) {
      if (this.stateOf(id) === 'obtained') continue;
      if (action === 'have' ? this.store.markOwned(id) : this.store.markMissing(id)) changed++;
    }
    const total = this.selected().size;
    this.selected.set(this.emptySet);
    this.anchorId = null;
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
    const card = this.host.nativeElement.querySelector(`[data-id="${CSS.escape(id)}"]`);
    const pick = (selector: string): HTMLButtonElement | null => {
      const button = card?.querySelector<HTMLButtonElement>(selector) ?? null;
      return button && !button.disabled ? button : null;
    };
    const fallbacks = kind === 'swap'
      ? [pick(`[data-action="${kind}"]`), pick('[data-action="miss"]'), pick('[data-action="inc"]')]
      : [pick(`[data-action="${kind}"]`), pick('[data-action="inc"]'), pick('[data-action="swap"]')];
    fallbacks.find(Boolean)?.focus();
    if (!card) this.host.nativeElement.querySelector<HTMLButtonElement>('.views .view[aria-pressed="true"]')?.focus();
  }
}
