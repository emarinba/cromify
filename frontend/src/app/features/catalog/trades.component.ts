import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { CatalogStore } from './catalog-store';
import { CollectionStore, Trade, TRADE_COLORS } from './collection-store';
import { Sticker } from './stickers';

interface ItemView {
  readonly id: string;
  readonly sticker: Sticker | undefined;
}

interface TradeView {
  readonly trade: Trade;
  readonly pending: readonly ItemView[];
  readonly received: readonly ItemView[];
  readonly total: number;
}

interface AlbumGroup {
  readonly albumId: string;
  readonly title: string;
  readonly active: readonly TradeView[];
  readonly done: readonly TradeView[];
}

/**
 * Cambios pendientes: botón + panel modal. Con `albumId` muestra solo los de ese álbum («Cambios de este álbum»);
 * sin él, todos agrupados por álbum («Cambios en marcha»). Ambos usan los mismos datos y operaciones del store.
 * Aquí se consulta y se confirma la recepción de los cromos «Conseguidos»; marcarlos se hace desde la colección.
 */
@Component({
  selector: 'app-trades',
  standalone: true,
  host: { '[style.display]': "showTrigger() ? 'inline-block' : 'contents'" },
  template: `
    @if (showTrigger()) {
      <button type="button" class="open" (click)="show()">
        {{ label() }}
        <span class="badge" [attr.title]="badgeText()" [attr.aria-label]="badgeText()">{{ pendingTotal() }}</span>
      </button>
    }

    <dialog #dialog class="panel" [attr.aria-labelledby]="headingId" (click)="backdrop($event)">
      <div class="inner">
        <div class="head">
          <h3 [id]="headingId">{{ label() }}</h3>
          <button type="button" class="close" (click)="hide()">Cerrar</button>
        </div>

        @if (message(); as current) {
          <p class="message" role="status">{{ current }}</p>
        }

        <div class="list">
        @if (groups().length === 0) {
          <p class="empty">{{ albumId() ? 'Sin cambios pendientes en este álbum.' : 'No hay cambios en marcha.' }}</p>
        }

        @for (group of groups(); track group.albumId) {
          <section class="group" [attr.aria-label]="group.title">
            @if (!albumId()) {
              <h4>{{ group.title }}</h4>
            }
            @for (view of group.active; track view.trade.id) {
              <article class="trade" [style.--trade]="view.trade.color" [class.is-open]="isOpen(view.trade.id)">
                <header class="band">
                  <button
                    type="button"
                    class="toggle"
                    [attr.aria-expanded]="isOpen(view.trade.id)"
                    [attr.aria-controls]="'trade-body-' + view.trade.id"
                    (click)="toggleOpen(view.trade.id)"
                  >
                    <span class="dot" aria-hidden="true"></span>
                    <span class="tname">{{ view.trade.name }}</span>
                    <span class="count">
                      <strong>{{ view.pending.length }}</strong>
                      {{ view.pending.length === 1 ? 'cromo' : 'cromos' }}@if (view.received.length > 0) {
                        · {{ view.received.length }} {{ view.received.length === 1 ? 'recibido' : 'recibidos' }}
                      }
                    </span>
                    <svg class="chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6" /></svg>
                  </button>
                  @if (view.pending.length > 0) {
                    <button
                      type="button"
                      class="recv"
                      (click)="receiveAll(view.trade)"
                      [attr.aria-label]="'Marcar recibido el cambio ' + view.trade.name"
                    >
                      Marcar recibido
                    </button>
                  }
                </header>
                @if (isOpen(view.trade.id)) {
                  <div class="body" [id]="'trade-body-' + view.trade.id">
                    <div class="actions">
                      <button type="button" (click)="startEdit(view.trade)" [attr.aria-expanded]="editingId() === view.trade.id">
                        Editar
                      </button>
                      <button
                        type="button"
                        class="remove"
                        (click)="cancel(view.trade)"
                        [attr.aria-label]="'Cancelar el cambio con ' + view.trade.name + ' y liberar sus cromos'"
                      >
                        {{ view.total === 0 ? 'Eliminar cambio' : 'Cancelar cambio' }}
                      </button>
                    </div>
                    @if (editingId() === view.trade.id) {
                      <div class="edit">
                        <label>
                          <span class="kr-visually-hidden">Nombre del cambio</span>
                          <input
                            type="text"
                            maxlength="40"
                            [value]="editName()"
                            (input)="editName.set($any($event.target).value)"
                          />
                        </label>
                        <div class="swatches" role="radiogroup" aria-label="Color del cambio">
                          @for (color of colors; track color) {
                            <button
                              type="button"
                              role="radio"
                              class="swatch"
                              [style.background]="color"
                              [attr.aria-checked]="editColor() === color"
                              [attr.aria-label]="'Color ' + color"
                              (click)="editColor.set(color)"
                            ></button>
                          }
                        </div>
                        <button type="button" class="primary" (click)="saveEdit(view.trade)">Guardar</button>
                        <button type="button" (click)="editingId.set(null)">Cancelar</button>
                      </div>
                    }
                    @if (view.total === 0) {
                      <p class="empty">Todavía no hay cromos en este cambio.</p>
                    }
                    <ul>
                      @for (item of view.pending; track item.id) {
                        <li>
                          <span class="what">
                            <strong>{{ item.sticker?.visibleCode ?? '–' }}</strong> {{ item.sticker?.title }}
                          </span>
                          <button
                            type="button"
                            class="ico ico--ok"
                            title="Lo tengo"
                            (click)="receive(view.trade.id, item.id)"
                            [attr.aria-label]="'Marcar como recibido ' + item.sticker?.title + ' de ' + view.trade.name"
                          >
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                          </button>
                          <button
                            type="button"
                            class="ico ico--no"
                            title="Quitar cambio"
                            (click)="remove(view.trade.id, item.id)"
                            [attr.aria-label]="'Quitar cambio de ' + item.sticker?.title + ' (' + view.trade.name + ')'"
                          >
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" /></svg>
                          </button>
                        </li>
                      }
                      @for (item of view.received; track item.id) {
                        <li class="done">
                          <span class="what">
                            <strong>{{ item.sticker?.visibleCode ?? '–' }}</strong> {{ item.sticker?.title }}
                          </span>
                          <span class="status">✓ Recibido</span>
                        </li>
                      }
                    </ul>
                  </div>
                }
              </article>
            }
            @if (group.done.length > 0) {
              <details class="finished">
                <summary>Completados ({{ group.done.length }})</summary>
                @for (view of group.done; track view.trade.id) {
                  <p class="finished-item" [style.--trade]="view.trade.color">
                    <span class="dot" aria-hidden="true"></span>
                    {{ view.trade.name }} · {{ view.total }} cromos recibidos
                  </p>
                }
              </details>
            }
          </section>
        }
        </div>
      </div>
    </dialog>
  `,
  styles: [
    `
      :host {
        display: inline-block;
      }

      button {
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

      .primary {
        color: #fff;
        background: #1a3d7c;
        border-color: #1a3d7c;
      }

      .badge {
        display: inline-block;
        min-width: 1.5rem;
        margin-inline-start: 0.375rem;
        padding: 0 0.375rem;
        font-size: 0.875rem;
        text-align: center;
        background: #e8eaed;
        border-radius: 999px;
      }

      .panel {
        width: min(42rem, calc(100vw - 1rem));
        max-height: calc(100dvh - 1rem);
        padding: 0;
        color: #202124;
        border: 1px solid #5f6368;
        border-radius: 0.75rem;
      }

      .inner {
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        padding: 1rem;
      }

      /* Tamaño fijo: cabecera arriba, y la lista de cambios ocupa el resto con scroll interno. */
      .panel[open] {
        display: flex;
        flex-direction: column;
        height: min(36rem, 80vh);
        overflow: hidden;
      }

      .head,
      .message {
        flex-shrink: 0;
      }

      .list {
        flex: 1 1 0;
        min-height: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
      }

      .panel::backdrop {
        background: rgba(0, 0, 0, 0.5);
      }

      /* Móvil: bottom sheet pegado al borde inferior y a los laterales. */
      @media (max-width: 47.99rem) {
        .panel,
        .panel[open] {
          width: 100%;
          max-width: 100%;
          height: 80dvh;
          max-height: 85dvh;
          margin: auto 0 0;
          border-radius: 1.5rem 1.5rem 0 0;
        }
      }

      .head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
      }

      .head h3 {
        margin: 0;
      }

      .new {
        display: flex;
        flex-wrap: wrap;
        align-items: end;
        gap: 0.5rem;
        margin-block: 1rem;
      }

      .new label {
        display: flex;
        flex: 1 1 12rem;
        flex-direction: column;
        gap: 0.25rem;
        font-weight: 600;
      }

      .new input {
        min-height: 2.75rem;
        padding: 0 0.75rem;
        font: inherit;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
      }

      .empty {
        color: #3c4043;
      }

      .group h4 {
        margin: 1.25rem 0 0.5rem;
      }

      .trade {
        margin-block: 0.5rem;
        overflow: hidden;
        background: #fff;
        border: 1px solid #dfe3ea;
        border-inline-start: 5px solid var(--trade);
        border-radius: 0.75rem;
        box-shadow: 0 1px 2px rgba(15, 27, 51, 0.06);
      }

      /* Cabecera compacta: alternar plegado (nombre, nº de cromos y chevron) y acción de recibir el cambio entero. */
      .band {
        display: flex;
        gap: 0.25rem;
        align-items: center;
        padding-inline-end: 0.5rem;
        background: #fff7ed;
        background: color-mix(in srgb, var(--trade) 10%, #fff);
      }

      .trade.is-open .band {
        border-block-end: 1px solid #dfe3ea;
      }

      .toggle {
        display: flex;
        flex: 1;
        gap: 0.5rem;
        align-items: center;
        min-width: 0;
        min-height: 3rem;
        padding: 0 0.5rem 0 0.75rem;
        text-align: start;
        cursor: pointer;
        background: transparent;
        border: 0;
        border-radius: 0;
      }

      .toggle:hover {
        background: rgba(15, 27, 51, 0.06);
      }

      .toggle .tname {
        flex: 0 1 auto;
        min-width: 0;
        font-size: 1rem;
        font-weight: 700;
      }

      .toggle .count {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        font-size: 0.8125rem;
        color: #3c4043;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .chev {
        flex: none;
        box-sizing: content-box;
        margin-inline-start: auto;
        padding: 0.25rem;
        color: #1d4fd7;
        background: #fff;
        border: 1px solid #cfd5df;
        border-radius: 50%;
        transition: transform 150ms ease, background-color 150ms ease;
      }

      .toggle:hover .chev {
        background: #e7eefd;
        border-color: #1d4fd7;
      }

      .toggle[aria-expanded='true'] .chev {
        transform: rotate(180deg);
      }

      .recv {
        flex: none;
        min-height: 2.25rem;
        padding: 0 0.75rem;
        font-size: 0.8125rem;
        font-weight: 700;
        color: #fff;
        background: #16a34a;
        border-color: #16a34a;
      }

      .recv:hover {
        background: #15803d;
      }

      .body {
        padding: 0.5rem 0.75rem 0.75rem;
      }

      .toggle:focus-visible,
      .recv:focus-visible,
      .ico:focus-visible {
        outline: 3px solid #1d4fd7;
        outline-offset: -3px;
      }

      .ico {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        width: 2.25rem;
        min-width: 2.25rem;
        height: 2.25rem;
        min-height: 2.25rem;
        padding: 0;
        border-radius: 0.5rem;
      }

      .ico--ok {
        color: #fff;
        background: #16a34a;
        border-color: #16a34a;
      }

      .ico--ok:hover {
        background: #15803d;
      }

      .ico--no {
        color: #b91c1c;
        background: #fef2f2;
        border-color: #ef4444;
      }

      .ico--no:hover {
        background: #fee2e2;
      }

      @media (prefers-reduced-motion: reduce) {
        .chev {
          transition: none;
        }
      }

      .edit {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        align-items: center;
        margin-block-start: 0.5rem;
      }

      .edit input {
        min-height: 2.75rem;
        padding: 0 0.75rem;
        font: inherit;
        border: 1px solid #5f6368;
        border-radius: 0.5rem;
      }

      .swatches {
        display: flex;
        gap: 0.375rem;
      }

      .swatch {
        width: 1.75rem;
        min-height: 1.75rem;
        height: 1.75rem;
        padding: 0;
        border: 2px solid #fff;
        border-radius: 50%;
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.25);
      }

      .swatch[aria-checked='true'] {
        box-shadow: 0 0 0 2px #fff, 0 0 0 4px #202124;
      }

      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }

      .actions button {
        min-height: 2.25rem;
        padding: 0 0.875rem;
        font-size: 0.875rem;
      }

      .actions .remove {
        color: #b91c1c;
        border-color: #fca5a5;
      }

      .dot {
        flex: none;
        display: inline-block;
        width: 0.75rem;
        height: 0.75rem;
        margin-inline-end: 0.25rem;
        background: var(--trade);
        border-radius: 50%;
      }

      .part {
        margin-block-start: 0.75rem;
      }

      .part h6 {
        margin: 0 0 0.25rem;
        font-size: 0.9375rem;
      }

      .trade ul {
        margin: 0.5rem 0 0;
        padding: 0;
        list-style: none;
      }

      .trade li {
        display: flex;
        gap: 0.5rem;
        align-items: center;
        padding-block: 0.375rem;
        border-block-start: 1px solid #eef0f4;
      }

      .trade li:first-child {
        border-block-start: 0;
      }

      .what {
        flex: 1 1 auto;
        min-width: 0;
        overflow-wrap: anywhere;
      }

      .status {
        font-size: 0.875rem;
        font-weight: 600;
      }

      .warn {
        color: #c5221f;
      }

      .message {
        padding: 0.5rem 0.75rem;
        font-weight: 600;
        background: #fff1cc;
        border-radius: 0.375rem;
      }

      .new select {
        min-height: 2.75rem;
        padding: 0 0.5rem;
        font: inherit;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
      }

      .done {
        color: #3c4043;
      }

      .finished {
        margin-block-start: 0.75rem;
      }

      .finished-item {
        margin: 0.25rem 0;
      }
    `
  ]
})
export class TradesComponent {
  protected readonly store = inject(CollectionStore);
  private readonly catalog = inject(CatalogStore);
  /** Si se indica, solo se muestran los intercambios de ese álbum. */
  readonly albumId = input<string | null>(null);
  readonly label = input('Cambios en marcha');
  /** `false` para abrirlo solo desde fuera con `show()` (p. ej. desde un menú). */
  readonly showTrigger = input(true);

  private static counter = 0;
  protected readonly headingId = `trades-heading-${TradesComponent.counter++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly opener = signal<HTMLElement | null>(null);
  protected readonly message = signal<string | null>(null);
  /** Cambios desplegados: todos empiezan plegados. */
  private readonly openIds = signal<ReadonlySet<string>>(new Set());

  protected isOpen(id: string): boolean {
    return this.openIds().has(id);
  }

  protected toggleOpen(id: string): void {
    this.openIds.update((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  private readonly scoped = computed(() => {
    const id = this.albumId();
    return this.store.trades().filter((trade) => !id || trade.albumId === id);
  });

  protected readonly pendingTotal = computed(() =>
    this.scoped().reduce((sum, trade) => sum + trade.items.filter((item) => item.status === 'pending').length, 0)
  );
  protected readonly doneTotal = computed(() =>
    this.scoped().reduce((sum, trade) => sum + trade.items.filter((item) => item.status === 'received').length, 0)
  );

  /** Qué cuenta la insignia: cromos conseguidos pendientes de recibir, del álbum o de todos. */
  protected badgeText(): string {
    const n = this.pendingTotal();
    return `${n} ${n === 1 ? 'cromo conseguido pendiente' : 'cromos conseguidos pendientes'} de recibir ${
      this.albumId() ? 'en este álbum' : 'en todos los álbumes'
    }`;
  }

  protected readonly groups = computed<readonly AlbumGroup[]>(() => {
    const scopedId = this.albumId();
    const trades = this.scoped();
    const all = this.catalog.albums();
    const albums = scopedId ? all.filter((album) => album.id === scopedId) : all;
    return albums
      .map((album) => {
        const stickers = new Map(this.catalog.contentFor(album.id).stickers.map((sticker) => [sticker.id, sticker]));
        const views = trades
          .filter((trade) => trade.albumId === album.id)
          .sort((a, b) => a.name.localeCompare(b.name, 'es'))
          .map<TradeView>((trade) => {
            const lookup = (status: 'pending' | 'received'): ItemView[] =>
              trade.items
                .filter((item) => item.status === status)
                .map((item) => ({ id: item.id, sticker: stickers.get(item.stickerId) }));
            const pending = lookup('pending');
            return { trade, pending, received: lookup('received'), total: trade.items.length };
          });
        return {
          albumId: album.id,
          title: album.title,
          active: views.filter((view) => view.pending.length > 0 || view.total === 0),
          done: views.filter((view) => view.pending.length === 0 && view.total > 0)
        };
      })
      .filter((group) => group.active.length > 0 || group.done.length > 0);
  });

  protected receive(tradeId: string, itemId: string): void {
    this.message.set(null);
    this.store.receiveItem(tradeId, itemId);
  }

  protected receiveAll(trade: Trade): void {
    const result = this.store.receiveAll(trade.id);
    this.message.set(`${trade.name}: ${result.completed} ${result.completed === 1 ? 'cromo recibido' : 'cromos recibidos'}.`);
  }

  protected readonly colors = TRADE_COLORS;
  protected readonly editingId = signal<string | null>(null);
  protected readonly editName = signal('');
  protected readonly editColor = signal('');

  protected startEdit(trade: Trade): void {
    if (this.editingId() === trade.id) {
      this.editingId.set(null);
      return;
    }
    this.editName.set(trade.name);
    this.editColor.set(trade.color);
    this.editingId.set(trade.id);
  }

  protected saveEdit(trade: Trade): void {
    const done = this.store.updateTrade(trade.id, { name: this.editName(), color: this.editColor() });
    this.message.set(
      done || (this.editName().trim() === trade.name && this.editColor() === trade.color)
        ? null
        : 'Ese nombre ya existe en el álbum o está vacío.'
    );
    if (done || !this.message()) this.editingId.set(null);
  }

  protected cancel(trade: Trade): void {
    const released = this.store.releaseTrade(trade.id);
    this.message.set(
      released > 0
        ? `${trade.name}: ${released} ${released === 1 ? 'cromo liberado' : 'cromos liberados'}, vuelven a «Me falta».`
        : `${trade.name}: cambio eliminado.`
    );
  }

  protected remove(tradeId: string, itemId: string): void {
    this.message.set(null);
    this.store.removePendingItem(tradeId, itemId);
  }

  show(): void {
    this.message.set(null);
    this.opener.set(document.activeElement instanceof HTMLElement ? document.activeElement : null);
    this.dialog().nativeElement.showModal();
  }

  hide(): void {
    this.dialog().nativeElement.close();
    this.opener()?.focus();
  }

  /** Un clic en el fondo (fuera del contenido) cierra el panel. */
  backdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.hide();
  }
}
