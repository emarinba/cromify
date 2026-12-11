import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { demoAlbums } from './demo-albums';
import { DemoCollectionStore, DemoTrade, SettleResult, TradeDirection } from './demo-collection-store';
import { DemoSticker, getDemoAlbumContent } from './demo-stickers';

interface ItemView {
  readonly id: string;
  readonly sticker: DemoSticker | undefined;
  readonly stickerId: string;
}

interface TradeView {
  readonly trade: DemoTrade;
  readonly toReceive: readonly ItemView[];
  readonly received: readonly ItemView[];
  readonly toGive: readonly ItemView[];
  readonly given: readonly ItemView[];
  readonly pendingCount: number;
  readonly total: number;
}

interface AlbumGroup {
  readonly albumId: string;
  readonly title: string;
  readonly active: readonly TradeView[];
  readonly done: readonly TradeView[];
}

/**
 * Gestión de intercambios: botón + panel modal. Con `albumId` muestra solo los de ese álbum («Cambios de este álbum»);
 * sin él, todos agrupados por álbum («Cambios en marcha»). Ambos usan los mismos datos y operaciones del store.
 */
@Component({
  selector: 'app-demo-trades',
  standalone: true,
  template: `
    <button type="button" class="open" (click)="show()">
      {{ label() }}
      <span
        class="badge"
        [attr.title]="badgeText()"
        [attr.aria-label]="badgeText()"
        >{{ pendingTotal() }}</span
      >
    </button>

    <dialog #dialog class="panel" [attr.aria-labelledby]="headingId" (click)="backdrop($event)">
      <div class="inner">
      <div class="head">
        <h3 [id]="headingId">{{ label() }}</h3>
        <button type="button" class="close" (click)="hide()">Cerrar</button>
      </div>

      @if (albumId(); as id) {
        <form class="new" (submit)="create($event, id)">
          <label>
            <span>Nuevo cambio con…</span>
            <input #nameInput type="text" autocomplete="off" maxlength="40" placeholder="Nombre de la persona" />
          </label>
          <button type="submit" class="primary">Crear cambio</button>
        </form>
      }

      @if (albumId(); as id) {
        @if (albumTrades().length > 0) {
          <form class="new add" (submit)="addItem($event, id)">
            <label>
              <span>Añadir cromo a</span>
              <select [value]="effectiveTradeId()" (change)="addTradeId.set($any($event.target).value)">
                @for (trade of albumTrades(); track trade.id) {
                  <option [value]="trade.id" [selected]="trade.id === effectiveTradeId()">{{ trade.name }}</option>
                }
              </select>
            </label>
            <label>
              <span>Sentido</span>
              <select [value]="addDirection()" (change)="addDirection.set($any($event.target).value)">
                <option value="receive" [selected]="addDirection() === 'receive'">Recibo</option>
                <option value="give" [selected]="addDirection() === 'give'">Entrego</option>
              </select>
            </label>
            <label>
              <span>Cromo</span>
              <select [value]="addStickerId()" (change)="addStickerId.set($any($event.target).value)">
                @for (sticker of albumStickers(); track sticker.id) {
                  <option [value]="sticker.id" [selected]="sticker.id === effectiveStickerId()">
                    {{ sticker.visibleCode ?? '–' }} · {{ sticker.title }}
                  </option>
                }
              </select>
            </label>
            <button type="submit" class="primary">Añadir</button>
          </form>
        }
      }

      @if (message(); as current) {
        <p class="message" role="status">{{ current }}</p>
      }

      @if (groups().length === 0) {
        <p class="empty">No hay cambios en marcha.</p>
      }

      @for (group of groups(); track group.albumId) {
        <section class="group" [attr.aria-label]="group.title">
          @if (!albumId()) {
            <h4>{{ group.title }}</h4>
          }
          @if (group.active.length === 0) {
            <p class="empty">No hay cambios en marcha en este álbum.</p>
          }
          @for (view of group.active; track view.trade.id) {
            <article class="trade" [style.--trade]="view.trade.color">
              <header>
                <h5>
                  <span class="dot" aria-hidden="true"></span>
                  {{ view.trade.name }}
                </h5>
                <p class="count">{{ view.pendingCount }} pendientes de {{ view.total }}</p>
              </header>

              @if (view.toReceive.length + view.received.length > 0) {
                <div class="part">
                  <h6>Cromos que recibo</h6>
                  @if (view.toReceive.length > 1) {
                    <button type="button" class="primary" (click)="report(view.trade.name, 'receive', store.receiveAll(view.trade.id))">
                      Marcar todo como recibido
                    </button>
                  }
                  <ul>
                    @for (item of view.toReceive; track item.id) {
                      <li>
                        <span class="what">
                          <strong>{{ item.sticker?.visibleCode ?? '–' }}</strong> {{ item.sticker?.title }}
                        </span>
                        <span class="status">Pendiente de recibir</span>
                        <button
                          type="button"
                          (click)="complete(view.trade.id, item.id)"
                          [attr.aria-label]="'Marcar como recibido ' + item.sticker?.title + ' de ' + view.trade.name"
                        >
                          Recibido
                        </button>
                        <button
                          type="button"
                          class="remove"
                          (click)="remove(view.trade.id, item.id)"
                          [attr.aria-label]="'Quitar de este cambio ' + item.sticker?.title + ' (' + view.trade.name + ')'"
                        >
                          Quitar de este cambio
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

              @if (view.toGive.length + view.given.length > 0) {
                <div class="part">
                  <h6>Cromos que entrego</h6>
                  @if (view.toGive.length > 1) {
                    <button type="button" class="primary" (click)="report(view.trade.name, 'give', store.deliverAll(view.trade.id))">
                      Confirmar todas las entregas
                    </button>
                  }
                  <ul>
                    @for (item of view.toGive; track item.id) {
                      <li>
                        <span class="what">
                          <strong>{{ item.sticker?.visibleCode ?? '–' }}</strong> {{ item.sticker?.title }}
                        </span>
                        <span class="status" [class.warn]="shortage(item.stickerId)">
                          {{
                            quantityOf(item.stickerId) === 0
                              ? 'No se puede entregar: sin ejemplares'
                              : shortage(item.stickerId)
                                ? 'Faltan ejemplares para todas las entregas'
                                : 'Pendiente de entregar'
                          }}
                        </span>
                        <button
                          type="button"
                          [disabled]="quantityOf(item.stickerId) === 0"
                          (click)="complete(view.trade.id, item.id)"
                          [attr.aria-label]="'Confirmar entrega de ' + item.sticker?.title + ' a ' + view.trade.name"
                        >
                          Entregado
                        </button>
                        <button
                          type="button"
                          class="remove"
                          (click)="remove(view.trade.id, item.id)"
                          [attr.aria-label]="'Quitar de este cambio ' + item.sticker?.title + ' (' + view.trade.name + ')'"
                        >
                          Quitar de este cambio
                        </button>
                      </li>
                    }
                    @for (item of view.given; track item.id) {
                      <li class="done">
                        <span class="what">
                          <strong>{{ item.sticker?.visibleCode ?? '–' }}</strong> {{ item.sticker?.title }}
                        </span>
                        <span class="status">✓ Entregado</span>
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
                  {{ view.trade.name }} · {{ view.total }} cromos completados
                </p>
              }
            </details>
          }
        </section>
      }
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
        padding: 1rem;
      }

      .panel::backdrop {
        background: rgba(0, 0, 0, 0.5);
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
        margin-block: 0.75rem;
        padding: 0.75rem;
        border: 1px solid #bdc1c6;
        border-inline-start: 8px solid var(--trade);
        border-radius: 0.5rem;
      }

      .trade header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem 1rem;
      }

      .trade h5 {
        flex: 1 1 8rem;
        margin: 0;
        font-size: 1.0625rem;
      }

      .dot {
        display: inline-block;
        width: 0.75rem;
        height: 0.75rem;
        margin-inline-end: 0.25rem;
        background: var(--trade);
        border-radius: 50%;
      }

      .count {
        margin: 0;
        color: #3c4043;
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
        flex-wrap: wrap;
        align-items: center;
        gap: 0.25rem 0.75rem;
        padding-block: 0.25rem;
        border-block-start: 1px solid #e8eaed;
      }

      .what {
        flex: 1 1 8rem;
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
export class DemoTradesComponent {
  protected readonly store = inject(DemoCollectionStore);
  /** Si se indica, solo se muestran los intercambios de ese álbum. */
  readonly albumId = input<string | null>(null);
  readonly label = input('Cambios en marcha');

  private static counter = 0;
  protected readonly headingId = `trades-heading-${DemoTradesComponent.counter++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  private readonly opener = signal<HTMLElement | null>(null);

  private readonly scoped = computed(() => {
    const id = this.albumId();
    return this.store.trades().filter((trade) => !id || trade.albumId === id);
  });

  protected readonly pendingTotal = computed(() =>
    this.scoped().reduce((sum, trade) => sum + trade.items.filter((item) => item.status === 'pending').length, 0)
  );

  /** Qué cuenta la insignia: ítems pendientes (recibir y entregar), del álbum o de todos. */
  protected badgeText(): string {
    const n = this.pendingTotal();
    return `${n} ${n === 1 ? 'cromo pendiente' : 'cromos pendientes'} de recibir o entregar ${
      this.albumId() ? 'en este álbum' : 'en todos los álbumes'
    }`;
  }

  protected readonly groups = computed<readonly AlbumGroup[]>(() => {
    const scopedId = this.albumId();
    const trades = this.scoped();
    const albums = scopedId ? demoAlbums.filter((album) => album.id === scopedId) : demoAlbums;
    return albums
      .map((album) => {
        const stickers = new Map(getDemoAlbumContent(album.id).stickers.map((sticker) => [sticker.id, sticker]));
        const views = trades
          .filter((trade) => trade.albumId === album.id)
          .map<TradeView>((trade) => {
            const lookup = (direction: 'receive' | 'give', status: 'pending' | 'done'): ItemView[] =>
              trade.items
                .filter((item) => item.direction === direction && item.status === status)
                .map((item) => ({ id: item.id, stickerId: item.stickerId, sticker: stickers.get(item.stickerId) }));
            const toReceive = lookup('receive', 'pending');
            const toGive = lookup('give', 'pending');
            return {
              trade,
              toReceive,
              received: lookup('receive', 'done'),
              toGive,
              given: lookup('give', 'done'),
              pendingCount: toReceive.length + toGive.length,
              total: trade.items.length
            };
          });
        return {
          albumId: album.id,
          title: album.title,
          active: views.filter((view) => view.pendingCount > 0 || view.total === 0),
          done: views.filter((view) => view.pendingCount === 0 && view.total > 0)
        };
      })
      .filter((group) => scopedId !== null || group.active.length > 0 || group.done.length > 0);
  });

  protected readonly message = signal<string | null>(null);
  protected readonly addTradeId = signal<string | null>(null);
  protected readonly addDirection = signal<TradeDirection>('receive');
  protected readonly addStickerId = signal<string | null>(null);

  protected readonly albumTrades = computed(() => {
    const id = this.albumId();
    return this.store.trades().filter((trade) => trade.albumId === id);
  });
  protected readonly albumStickers = computed(() => {
    const id = this.albumId();
    return id ? getDemoAlbumContent(id).stickers : [];
  });
  protected readonly effectiveTradeId = computed(() => {
    const trades = this.albumTrades();
    return trades.find((trade) => trade.id === this.addTradeId())?.id ?? trades[0]?.id ?? '';
  });
  protected readonly effectiveStickerId = computed(() => {
    const stickers = this.albumStickers();
    return stickers.find((sticker) => sticker.id === this.addStickerId())?.id ?? stickers[0]?.id ?? '';
  });

  /** Hay más unidades ofrecidas del cromo que ejemplares físicos. */
  protected shortage(stickerId: string): boolean {
    return (this.store.givingQuantities().get(stickerId) ?? 0) > this.quantityOf(stickerId);
  }

  protected complete(tradeId: string, itemId: string): void {
    this.message.set(null);
    this.store.completeItem(tradeId, itemId);
  }

  protected remove(tradeId: string, itemId: string): void {
    this.message.set(null);
    this.store.removePendingItem(tradeId, itemId);
  }

  protected report(name: string, direction: TradeDirection, result: SettleResult): void {
    const total = result.completed + result.pending;
    const verb = direction === 'give' ? 'entregados' : 'recibidos';
    if (total === 0) {
      this.message.set(null);
    } else if (result.pending === 0) {
      this.message.set(`${name}: ${result.completed} ${verb}.`);
    } else {
      this.message.set(
        `${name}: ${result.completed} de ${total} ${verb}. ${result.pending} siguen pendientes por falta de ejemplares.`
      );
    }
  }

  protected addItem(event: Event, albumId: string): void {
    event.preventDefault();
    const tradeId = this.effectiveTradeId();
    const stickerId = this.effectiveStickerId();
    if (!tradeId || !stickerId || !albumId) return;
    const added = this.store.addToTrade(tradeId, stickerId, this.addDirection());
    this.message.set(added ? null : 'No tienes ejemplares sin ofrecer de ese cromo.');
  }

  protected quantityOf(stickerId: string): number {
    return this.store.quantities().get(stickerId) ?? 0;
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

  create(event: Event, albumId: string): void {
    event.preventDefault();
    const input = this.nameInput()?.nativeElement;
    this.message.set(null);
    this.store.createTrade(albumId, input?.value ?? '');
    if (input) {
      input.value = '';
      input.focus();
    }
  }
}
