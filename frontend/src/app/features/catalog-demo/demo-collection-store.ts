import { Injectable, computed, signal } from '@angular/core';
import { demoStickerId } from './demo-stickers';

/** `receive`: lo recibo y aún no lo tengo. `give`: lo entrego y mientras no se confirme sigue en mi poder. */
export type TradeDirection = 'receive' | 'give';
/** `done` significa recibido (si `receive`) o entregado (si `give`). */
export type TradeItemStatus = 'pending' | 'done';

export interface DemoTradeItem {
  readonly id: string;
  readonly stickerId: string;
  readonly direction: TradeDirection;
  readonly status: TradeItemStatus;
}

/** Vínculo de un cromo con una operación concreta, para identificarla (nombre y color) desde la colección. */
/** Resultado de recibir/entregar: ítems completados y los que siguen pendientes (p. ej. por falta de ejemplares). */
export interface SettleResult {
  readonly completed: number;
  readonly pending: number;
}

/** Un ítem pendiente concreto de un cromo (uno por asociación, sin agrupar), para gestionarlo desde su tarjeta. */
export interface StickerPendingItem extends StickerTradeLink {
  readonly itemId: string;
}

export interface StickerTradeLink {
  readonly tradeId: string;
  readonly name: string;
  readonly color: string;
  readonly direction: TradeDirection;
}

export interface DemoTrade {
  readonly id: string;
  readonly albumId: string;
  /** Normalmente el nombre (sintético) de la persona con quien se hace el cambio. */
  readonly name: string;
  /** Color propio de la operación; se muestra en el panel y en los cromos afectados. */
  readonly color: string;
  readonly items: readonly DemoTradeItem[];
}

const TRADE_COLORS = ['#00796b', '#ad1457', '#3949ab', '#6d4c41', '#558b2f', '#00838f', '#e65100', '#6a1b9a'] as const;

function seedTrades(): readonly DemoTrade[] {
  const trade = (
    id: string,
    albumId: string,
    name: string,
    color: string,
    receive: readonly string[],
    give: readonly string[]
  ): DemoTrade => ({
    id,
    albumId,
    name,
    color,
    items: [
      ...receive.map((key) => ({ key, direction: 'receive' as const })),
      ...give.map((key) => ({ key, direction: 'give' as const }))
    ].map(({ key, direction }, index) => ({
      id: `${id}-item-${index + 1}`,
      stickerId: demoStickerId(albumId, key),
      direction,
      status: 'pending' as const
    }))
  });
  return [
    trade('seed-1', 'demo-album-a', 'Marta', TRADE_COLORS[0], ['k03', 'k07'], ['k10']),
    trade('seed-2', 'demo-album-a', 'Pablo', TRADE_COLORS[1], ['k05', 'k18'], ['k10']),
    trade('seed-3', 'demo-album-b', 'Elena', TRADE_COLORS[2], ['intro-2', 'one-2'], ['two-3']),
    trade('seed-4', 'demo-album-c', 'Iván', TRADE_COLORS[3], ['ga-2', 'gb1a-1'], ['gc-3'])
  ];
}

/** Ejemplares iniciales de los cromos que se entregan en los intercambios de ejemplo (deben poseerse). */
function seedQuantities(): ReadonlyMap<string, number> {
  return new Map([
    [demoStickerId('demo-album-a', 'k10'), 2],
    [demoStickerId('demo-album-b', 'two-3'), 1],
    [demoStickerId('demo-album-c', 'gc-3'), 2]
  ]);
}

/**
 * Cantidades personales de demostración, compartidas entre pantallas mientras la aplicación siga abierta.
 * Solo vive en memoria: no hay persistencia. Las claves son ids de cromo, únicos entre álbumes.
 * Es el punto que más adelante sustituirá el acceso a datos reales.
 */
@Injectable({ providedIn: 'root' })
export class DemoCollectionStore {
  private readonly state = signal<ReadonlyMap<string, number>>(seedQuantities());
  readonly quantities = this.state.asReadonly();

  /**
   * Intercambios de demostración: única fuente de las unidades «cambiadas». Nada de lo derivado
   * (`pendingQuantities`, `givingQuantities`, `linksBySticker`) se guarda por separado.
   */
  private readonly tradeState = signal<readonly DemoTrade[]>(seedTrades());
  readonly trades = this.tradeState.asReadonly();
  private nextId = 1;

  /** Unidades que recibiré por id de cromo. Aún no están en mi poder: no cuentan como conseguidas. */
  readonly pendingQuantities = computed(() => this.pendingBy('receive'));
  /** Unidades que entrego por id de cromo. Siguen contando en `quantities` hasta confirmar la entrega. */
  readonly givingQuantities = computed(() => this.pendingBy('give'));

  private pendingBy(direction: TradeDirection): ReadonlyMap<string, number> {
    const map = new Map<string, number>();
    for (const trade of this.tradeState()) {
      for (const item of trade.items) {
        if (item.status === 'pending' && item.direction === direction) {
          map.set(item.stickerId, (map.get(item.stickerId) ?? 0) + 1);
        }
      }
    }
    return map;
  }

  /** Operaciones pendientes de cada cromo (una entrada por operación y sentido; no se pisan entre sí). */
  readonly linksBySticker = computed<ReadonlyMap<string, readonly StickerTradeLink[]>>(() => {
    const map = new Map<string, StickerTradeLink[]>();
    for (const trade of this.tradeState()) {
      for (const item of trade.items) {
        if (item.status !== 'pending') continue;
        const links = map.get(item.stickerId) ?? [];
        if (!links.some((link) => link.tradeId === trade.id && link.direction === item.direction)) {
          links.push({ tradeId: trade.id, name: trade.name, color: trade.color, direction: item.direction });
        }
        map.set(item.stickerId, links);
      }
    }
    return map;
  });

  /** Ítems pendientes de cada cromo, uno por asociación (no se agrupan), con su operación, color y sentido. */
  readonly pendingItemsBySticker = computed<ReadonlyMap<string, readonly StickerPendingItem[]>>(() => {
    const map = new Map<string, StickerPendingItem[]>();
    for (const trade of this.tradeState()) {
      for (const item of trade.items) {
        if (item.status !== 'pending') continue;
        const list = map.get(item.stickerId) ?? [];
        list.push({
          itemId: item.id,
          tradeId: trade.id,
          name: trade.name,
          color: trade.color,
          direction: item.direction
        });
        map.set(item.stickerId, list);
      }
    }
    return map;
  });

  /** Ids de los cromos con al menos una asociación pendiente (recibo o entrego), sin contar unidades. */
  readonly exchangedStickerIds = computed<ReadonlySet<string>>(() => new Set(this.linksBySticker().keys()));

  /**
   * Crea un intercambio vacío y devuelve su id. El nombre es único dentro del álbum (si falta o ya existe, se
   * distingue con un número) y el color es el menos usado de la paleta; los colores existentes no cambian.
   */
  createTrade(albumId: string, name: string): string {
    const id = `trade-${this.nextId++}`;
    const list = this.tradeState();
    const taken = new Set(list.filter((trade) => trade.albumId === albumId).map((trade) => trade.name.toLowerCase()));
    const base = name.trim();
    let unique = base;
    if (!unique || taken.has(unique.toLowerCase())) {
      let n = base ? 2 : list.filter((trade) => trade.albumId === albumId).length + 1;
      const label = (value: number): string => (base ? `${base} (${value})` : `Cambio ${value}`);
      while (taken.has(label(n).toLowerCase())) n++;
      unique = label(n);
    }
    const usage = new Map<string, number>(TRADE_COLORS.map((color) => [color, 0]));
    for (const trade of list) usage.set(trade.color, (usage.get(trade.color) ?? 0) + 1);
    const color = TRADE_COLORS.reduce((best, current) => ((usage.get(current) ?? 0) < (usage.get(best) ?? 0) ? current : best));
    this.tradeState.update((current) => [...current, { id, albumId, name: unique, color, items: [] }]);
    return id;
  }

  /** Cuántos ejemplares de un cromo siguen disponibles para ofrecer (poseídos menos ya ofrecidos). */
  availableToGive(stickerId: string): number {
    return (this.state().get(stickerId) ?? 0) - (this.givingQuantities().get(stickerId) ?? 0);
  }

  /**
   * Operaciones a las que el cromo está comprometido como entrega, con las unidades de cada una.
   * Suma todos los ítems `give` pendientes de todos los intercambios.
   */
  giveCommitments(stickerId: string): readonly { tradeId: string; name: string; count: number }[] {
    const result: { tradeId: string; name: string; count: number }[] = [];
    for (const trade of this.tradeState()) {
      const count = trade.items.filter(
        (item) => item.stickerId === stickerId && item.direction === 'give' && item.status === 'pending'
      ).length;
      if (count > 0) result.push({ tradeId: trade.id, name: trade.name, count });
    }
    return result;
  }

  /**
   * Añade el cromo a una operación con el sentido indicado. El sentido nunca se deduce de la cantidad:
   * se puede recibir un cromo que ya se posee. Ofrecer exige tener ejemplares sin comprometer.
   * Devuelve si se añadió (false si la operación no existe o no hay ejemplares).
   */
  addToTrade(tradeId: string, stickerId: string, direction: TradeDirection): boolean {
    if (!this.tradeState().some((trade) => trade.id === tradeId)) return false;
    if (direction === 'give' && this.availableToGive(stickerId) < 1) return false;
    const itemId = `item-${this.nextId++}`;
    this.tradeState.update((list) =>
      list.map((trade) =>
        trade.id === tradeId
          ? {
              ...trade,
              items: [...trade.items, { id: itemId, stickerId, direction, status: 'pending' as const }]
            }
          : trade
      )
    );
    return true;
  }

  /**
   * Quita de una operación un ítem pendiente concreto. Solo elimina esa asociación: no cambia cantidades,
   * ni otros ítems, ni la operación (aunque quede vacía).
   */
  removePendingItem(tradeId: string, itemId: string): void {
    this.tradeState.update((list) =>
      list.map((trade) =>
        trade.id === tradeId && trade.items.some((item) => item.id === itemId && item.status === 'pending')
          ? { ...trade, items: trade.items.filter((item) => item.id !== itemId) }
          : trade
      )
    );
  }

  /** Completa un ítem: recibido (+1 ejemplar) o entregado (−1 ejemplar, si hay). */
  completeItem(tradeId: string, itemId: string): SettleResult {
    return this.settle(tradeId, (item) => item.id === itemId);
  }

  /** Marca como recibidos todos los cromos pendientes de recibir de la operación. */
  receiveAll(tradeId: string): SettleResult {
    return this.settle(tradeId, (item) => item.direction === 'receive');
  }

  /**
   * Confirma las entregas pendientes de la operación que tengan ejemplares. Devuelve cuántas se completaron
   * y cuántas siguen pendientes, para no presentar una operación parcial como completa.
   */
  deliverAll(tradeId: string): SettleResult {
    return this.settle(tradeId, (item) => item.direction === 'give');
  }

  /**
   * Única vía de recepción y entrega: cambia el estado de los ítems y las cantidades físicas en una sola
   * operación. Una entrega sin ejemplares físicos no se completa (el ítem sigue pendiente).
   */
  private settle(tradeId: string, match: (item: DemoTradeItem) => boolean): SettleResult {
    const trade = this.tradeState().find((current) => current.id === tradeId);
    if (!trade) return { completed: 0, pending: 0 };
    let requested = 0;
    const stock = new Map(this.state());
    const done = new Set<string>();
    for (const item of trade.items) {
      if (item.status !== 'pending' || !match(item)) continue;
      requested++;
      const quantity = stock.get(item.stickerId) ?? 0;
      if (item.direction === 'receive') {
        stock.set(item.stickerId, quantity + 1);
      } else if (quantity > 0) {
        if (quantity === 1) stock.delete(item.stickerId);
        else stock.set(item.stickerId, quantity - 1);
      } else {
        continue;
      }
      done.add(item.id);
    }
    const result: SettleResult = { completed: done.size, pending: requested - done.size };
    if (done.size === 0) return result;
    this.state.set(stock);
    this.tradeState.update((list) =>
      list.map((current) =>
        current.id === tradeId
          ? {
              ...current,
              items: current.items.map((item) => (done.has(item.id) ? { ...item, status: 'done' as const } : item))
            }
          : current
      )
    );
    return result;
  }

  /** Pone a 0 los ejemplares del cromo. Se rechaza si hay unidades comprometidas en entregas pendientes. */
  markMissing(id: string): boolean {
    if ((this.givingQuantities().get(id) ?? 0) > 0) return false;
    this.state.update((current) => {
      if (!current.has(id)) return current;
      const next = new Map(current);
      next.delete(id);
      return next;
    });
    return true;
  }

  /** Marca el cromo como conseguido: si no tenía ninguno, pasa a 1; si ya tenía, no cambia. */
  markOwned(id: string): void {
    this.state.update((current) => (current.has(id) ? current : new Map(current).set(id, 1)));
  }

  private withDelta(current: ReadonlyMap<string, number>, id: string, delta: 1 | -1): ReadonlyMap<string, number> {
    const next = new Map(current);
    const quantity = Math.max(0, (next.get(id) ?? 0) + delta);
    if (quantity === 0) {
      next.delete(id);
    } else {
      next.set(id, quantity);
    }
    return next;
  }

  /** Álbumes incorporados a Mi espacio. Es independiente de las cantidades: retirar un álbum no las borra. */
  private readonly added = signal<ReadonlySet<string>>(new Set());
  readonly addedAlbumIds = this.added.asReadonly();

  /** Álbumes cuyos faltantes el usuario ha decidido compartir. Por defecto, ninguno. Independiente de las cantidades. */
  private readonly sharing = signal<ReadonlySet<string>>(new Set());
  readonly sharingAlbumIds = this.sharing.asReadonly();

  setSharingMissing(albumId: string, enabled: boolean): void {
    this.sharing.update((current) => {
      if (current.has(albumId) === enabled) return current;
      const next = new Set(current);
      if (enabled) {
        next.add(albumId);
      } else {
        next.delete(albumId);
      }
      return next;
    });
  }

  addAlbum(albumId: string): void {
    this.added.update((current) => {
      if (current.has(albumId)) return current;
      return new Set(current).add(albumId);
    });
  }

  removeAlbum(albumId: string): void {
    this.added.update((current) => {
      if (!current.has(albumId)) return current;
      const next = new Set(current);
      next.delete(albumId);
      return next;
    });
  }

  /** Cambia en ±1 los ejemplares. No permite bajar de las unidades comprometidas en entregas pendientes. */
  change(id: string, delta: 1 | -1): boolean {
    if (delta < 0 && (this.state().get(id) ?? 0) - 1 < (this.givingQuantities().get(id) ?? 0)) return false;
    this.state.update((current) => this.withDelta(current, id, delta));
    return true;
  }
}
