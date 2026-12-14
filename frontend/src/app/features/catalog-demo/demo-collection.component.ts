import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  untracked
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthSessionService } from '../../core/auth/auth-session.service';
import { CatalogStore } from './catalog-store';
import { demoCategories, demoCollectionKinds } from './demo-albums';
import {
  DemoAlbumContent,
  DemoSection,
  DemoSticker,
  childSections,
  childStickers,
  sectionPath,
  stickerIdsInSubtree
} from './demo-stickers';
import { DemoCollectionStore, StickerPending } from './demo-collection-store';
import { DemoFavoritesStore } from './demo-favorites-store';
import { getDemoAlbumPages } from './demo-album-pages';
import { DemoAlbumBookComponent } from './demo-album-book.component';
import { DemoStickerFaceComponent } from './demo-sticker-face.component';
import { DemoListExportModalComponent, ExportList } from './demo-list-export-modal.component';
import { CoverComponent } from '../../shared/ui/cover/cover.component';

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
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'menuOpen.set(false)'
  },
  imports: [
    RouterLink,
    NgTemplateOutlet,
    CoverComponent,
    DemoAlbumBookComponent,
    DemoStickerFaceComponent,
    DemoListExportModalComponent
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
              </div>
              <div class="menu-wrap">
                <button
                  type="button"
                  class="menu-btn"
                  aria-label="Opciones del álbum"
                  aria-haspopup="menu"
                  [attr.aria-expanded]="menuOpen()"
                  (click)="menuOpen.set(!menuOpen())"
                >
                  <span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>
                </button>
                @if (menuOpen()) {
                  <div class="menu" role="menu" aria-label="Opciones del álbum">
                    <button type="button" role="menuitem" (click)="favorites.toggle(currentAlbum.id); menuOpen.set(false)">
                      {{ isFavorite() ? 'Quitar de favoritos' : 'Añadir a favoritos' }}
                    </button>
                    @if (isEditable()) {
                      <button type="button" role="menuitem" (click)="quickOpen.set(!quickOpen()); menuOpen.set(false)">
                        {{ quickOpen() ? 'Cerrar marcado rápido' : 'Marcado rápido' }}
                      </button>
                      <button type="button" role="menuitem" class="danger" (click)="store.removeAlbum(currentAlbum.id); menuOpen.set(false)">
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
          <app-demo-album-book [pages]="pages()" [ownedIds]="ownedIds()" [extras]="extras()" [obtainedIds]="obtainedIds()" [isEditable]="isEditable()" [pendingOf]="pendingFn" (owned)="markOwned($event.stickerId, $event.event)" (missing)="markMissing($event.stickerId, $event.event)" (changeExtras)="change($event.stickerId, $event.delta, $event.event)" (swap)="conseguir($event.stickerId, $event.event)" />
        } @else {
          <div class="toolbar">
            <div class="search-row">
              <label class="field search">
                <span class="kr-visually-hidden">Buscar por número o nombre</span>
                <input
                  type="search"
                  autocomplete="off"
                  placeholder="Buscar número o nombre..."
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

            @if (isEditable()) {
            <div class="views chips" role="group" aria-label="Filtrar cromos">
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
                  <app-demo-sticker-face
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

        @if (listModal(); as which) {
          <app-demo-list-export-modal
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
        <p>No existe un álbum con ese identificador en el catálogo de demostración.</p>
      }

      @if (showTop()) {
        <button type="button" class="to-top" aria-label="Subir arriba" (click)="scrollTop()">
          <span aria-hidden="true">↑</span>
        </button>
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
        gap: 0.75rem;
        margin-block-end: 0.75rem;
      }

      .cover-box {
        flex: none;
        width: 4.5rem;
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
        width: 2.5rem;
        height: 2.5rem;
        padding: 0;
        color: var(--kr-blue-900, #0b1f4d);
        cursor: pointer;
        touch-action: manipulation;
        background: #f5f7fb;
        border: 1.5px solid #9fb1d6;
        border-radius: 0.75rem;
        transition: background-color 0.15s, border-color 0.15s;
      }

      .menu-btn .dots {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }

      .menu-btn .dots i {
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
          width: 2.25rem;
          height: 2.25rem;
        }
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
        border-block-start: 1px solid #e3e8f2;
        border-radius: 0 0 0.5rem 0.5rem;
      }

      .chips {
        flex-wrap: nowrap;
        overflow-x: auto;
        scrollbar-width: none;
      }

      .chips::-webkit-scrollbar {
        display: none;
      }

      .chips .view {
        flex: none;
        white-space: nowrap;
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

      .to-top {
        position: fixed;
        inset-inline-end: 1rem;
        bottom: calc(64px + env(safe-area-inset-bottom) + 16px);
        z-index: 20;
        width: 44px;
        height: 44px;
        font: inherit;
        font-size: 1.25rem;
        color: #fff;
        cursor: pointer;
        background: #1d4fd7;
        border: 0;
        border-radius: 50%;
        box-shadow: 0 4px 12px rgba(15, 27, 51, 0.3);
      }

      @media (min-width: 48rem) {
        .to-top {
          display: none;
        }

        .cover-box {
          width: 6rem;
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
          color: transparent;
          appearance: none;
          -webkit-appearance: none;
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
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.75rem;
        margin: 0.25rem 0;
        padding: 0;
        list-style: none;
      }

      .grid > li {
        min-width: 0;
      }

      @media (min-width: 40rem) {
        .grid {
          grid-template-columns: repeat(auto-fill, minmax(11.5rem, 1fr));
          gap: 1rem;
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
export class DemoCollectionComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected readonly store = inject(DemoCollectionStore);
  private readonly catalog = inject(CatalogStore);
  private readonly auth = inject(AuthSessionService);
  private readonly router = inject(Router);
  protected readonly favorites = inject(DemoFavoritesStore);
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
    return `${label(demoCategories, album.category)} · ${label(demoCollectionKinds, album.kind)}`;
  });
  /** Menú «⋯» de opciones del álbum. */
  readonly menuOpen = signal(false);
  /** Ventana de listados abierta (y con qué lista), o `null`. */
  protected readonly listModal = signal<ExportList | null>(null);
  /** Botón «Subir arriba»: visible tras desplazarse más de 350 px (solo se muestra en móvil por CSS). */
  protected readonly showTop = signal(false);
  readonly content = computed<DemoAlbumContent>(() => {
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
      this.listModal.set(null);
      this.selected.set(this.emptySet);
      this.quickMessage.set(null);
      if (this.filter() !== 'all') this.filter.set('all');
    });
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    // Un único listener pasivo; la señal solo cambia al cruzar el umbral, así que no hay trabajo por cada evento.
    afterNextRender(() => {
      const update = (): void => this.showTop.set(window.scrollY > 350);
      window.addEventListener('scroll', update, { passive: true });
      update();
      destroyRef.onDestroy(() => window.removeEventListener('scroll', update));
    });
  }

  /** Visitante: pide registro. Con sesión: asocia el álbum. */
  protected associate(albumId: string): void {
    if (!this.auth.isAuthenticated()) {
      void this.router.navigate(['/entrar'], { queryParams: { modo: 'registro' } });
      return;
    }
    this.store.addAlbum(albumId);
  }

  protected onDocumentClick(event: Event): void {
    if (!this.menuOpen()) return;
    const target = event.target;
    if (target instanceof Node && this.host.nativeElement.querySelector('.menu-wrap')?.contains(target)) return;
    this.menuOpen.set(false);
  }

  protected scrollTop(): void {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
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
