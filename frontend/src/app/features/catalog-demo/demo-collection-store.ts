import { Injectable, computed, signal } from '@angular/core';
import { demoStickerId } from './demo-stickers';

/**
 * La posesión del ejemplar del álbum y los repetidos son dos datos independientes:
 * - Lo tengo / Me falta: `ownedIds` (el ejemplar del álbum vale 1 o 0).
 * - Repetidos: `extras` (ejemplares adicionales, siempre > 0 cuando hay entrada).
 * - Conseguido: logrado mediante un cambio, pendiente de recibir. Se deriva de los cambios; no cuenta como posesión.
 * Cantidad total de ejemplares = ejemplar del álbum (0 o 1) + repetidos.
 * Un cromo solo puede estar en un cambio pendiente a la vez, y solo si no se posee.
 */
export type TradeItemStatus = 'pending' | 'received';

export interface DemoTradeItem {
  readonly id: string;
  readonly stickerId: string;
  readonly status: TradeItemStatus;
}

export interface DemoTrade {
  readonly id: string;
  readonly albumId: string;
  /** Normalmente el nombre (sintético) de la persona con quien se hace el cambio. */
  readonly name: string;
  /** Color propio de la operación; identifica cambios simultáneos. */
  readonly color: string;
  readonly items: readonly DemoTradeItem[];
}

/** Operación a la que pertenece un cromo conseguido pendiente de recibir. */
export interface StickerPending {
  readonly itemId: string;
  readonly tradeId: string;
  readonly name: string;
  readonly color: string;
}

/** Resultado de recibir: ítems completados y los que siguen pendientes. */
export interface SettleResult {
  readonly completed: number;
  readonly pending: number;
}

const TRADE_COLORS = ['#00796b', '#ad1457', '#3949ab', '#6d4c41', '#558b2f', '#00838f', '#6a1b9a', '#5d4037'] as const;

function seedTrades(): readonly DemoTrade[] {
  const trade = (id: string, albumId: string, name: string, color: string, keys: readonly string[]): DemoTrade => ({
    id,
    albumId,
    name,
    color,
    items: keys.map((key, index) => ({
      id: `${id}-item-${index + 1}`,
      stickerId: demoStickerId(albumId, key),
      status: 'pending' as const
    }))
  });
  return [
    trade('seed-1', 'demo-album-a', 'Marta', TRADE_COLORS[0], ['k03', 'k07']),
    trade('seed-2', 'demo-album-a', 'Pablo', TRADE_COLORS[1], ['k05', 'k18']),
    trade('seed-3', 'demo-album-b', 'Elena', TRADE_COLORS[2], ['intro-2', 'one-2']),
    trade('seed-4', 'demo-album-c', 'Iván', TRADE_COLORS[3], ['ga-2', 'gb1a-1'])
  ];
}

/**
 * Posesión personal de demostración, compartida entre pantallas mientras la aplicación siga abierta.
 * Solo vive en memoria: no hay persistencia. Las claves son ids de cromo, únicos entre álbumes.
 * Es el punto que más adelante sustituirá el acceso a datos reales.
 */
@Injectable({ providedIn: 'root' })
export class DemoCollectionStore {
  /** Cromos de los que se tiene el ejemplar del álbum («Lo tengo»). */
  private readonly ownedState = signal<ReadonlySet<string>>(
    new Set([
      demoStickerId('demo-album-a', 'k10'),
      demoStickerId('demo-album-b', 'two-3'),
      demoStickerId('demo-album-c', 'gc-3')
    ])
  );
  readonly ownedIds = this.ownedState.asReadonly();

  /** Repetidos (ejemplares adicionales) por cromo. Solo se guardan valores > 0. */
  private readonly extrasState = signal<ReadonlyMap<string, number>>(
    new Map([
      [demoStickerId('demo-album-a', 'k10'), 1],
      [demoStickerId('demo-album-c', 'gc-3'), 1]
    ])
  );
  readonly extras = this.extrasState.asReadonly();

  /** Total de ejemplares = ejemplar del álbum (0 o 1) + repetidos. Derivado, solo para mostrar o calcular. */
  readonly quantities = computed<ReadonlyMap<string, number>>(() => {
    const total = new Map<string, number>(this.extrasState());
    for (const id of this.ownedState()) total.set(id, (total.get(id) ?? 0) + 1);
    return total;
  });

  /** Intercambios de demostración: única fuente de los cromos «Conseguidos» (pendientes de recibir). */
  private readonly tradeState = signal<readonly DemoTrade[]>(seedTrades());
  readonly trades = this.tradeState.asReadonly();
  private nextId = 1;

  /** Cromo → su cambio pendiente. Como mucho uno por cromo. */
  readonly pendingBySticker = computed<ReadonlyMap<string, StickerPending>>(() => {
    const map = new Map<string, StickerPending>();
    for (const trade of this.tradeState()) {
      for (const item of trade.items) {
        if (item.status !== 'pending') continue;
        map.set(item.stickerId, { itemId: item.id, tradeId: trade.id, name: trade.name, color: trade.color });
      }
    }
    return map;
  });

  /** Ids de cromos en estado «Conseguido». */
  readonly obtainedIds = computed<ReadonlySet<string>>(() => new Set(this.pendingBySticker().keys()));

  /**
   * Crea un intercambio vacío y devuelve su id. El nombre es único dentro del álbum (si falta o ya existe, se
   * distingue con un número) y el color es el menos usado de la paleta; los colores existentes no cambian.
   */
  createTrade(albumId: string, name: string): string {
    const id = `trade-${this.nextId++}`;
    const list = this.tradeState();
    const inAlbum = list.filter((trade) => trade.albumId === albumId);
    const taken = new Set(inAlbum.map((trade) => trade.name.toLowerCase()));
    const base = name.trim();
    let unique = base;
    if (!unique || taken.has(unique.toLowerCase())) {
      let n = base ? 2 : inAlbum.length + 1;
      const label = (value: number): string => (base ? `${base} (${value})` : `Cambio ${value}`);
      while (taken.has(label(n).toLowerCase())) n++;
      unique = label(n);
    }
    const usage = new Map<string, number>(TRADE_COLORS.map((color) => [color, 0]));
    for (const trade of list) usage.set(trade.color, (usage.get(trade.color) ?? 0) + 1);
    const color = TRADE_COLORS.reduce((best, current) =>
      (usage.get(current) ?? 0) < (usage.get(best) ?? 0) ? current : best
    );
    this.tradeState.update((current) => [...current, { id, albumId, name: unique, color, items: [] }]);
    return id;
  }

  /**
   * Pasa un cromo de «Me falta» a «Conseguido» dentro de una operación. Solo es posible si no se posee ni está ya
   * en otro cambio pendiente, y el cromo pertenece al álbum del cambio. Devuelve si se registró.
   */
  obtain(tradeId: string, stickerId: string): boolean {
    const trade = this.tradeState().find((t) => t.id === tradeId);
    if (!trade) return false;
    // Verificar que el cromo pertenece al álbum del cambio (stickerId = `${albumId}:st:${key}`)
    if (!stickerId.startsWith(trade.albumId + ':st:')) return false;
    if (this.ownedState().has(stickerId) || this.pendingBySticker().has(stickerId)) return false;
    const itemId = `item-${this.nextId++}`;
    this.tradeState.update((list) =>
      list.map((current) =>
        current.id === tradeId
          ? { ...current, items: [...current.items, { id: itemId, stickerId, status: 'pending' as const }] }
          : current
      )
    );
    return true;
  }

  /** Quita un ítem pendiente concreto de una operación. Solo elimina si existe y está en estado pending. Nunca elimina ítems received. */
  removePendingItem(tradeId: string, itemId: string): void {
    this.tradeState.update((list) =>
      list.map((trade) => {
        if (trade.id !== tradeId) return trade;
        const targetItem = trade.items.find((item) => item.id === itemId);
        // Solo eliminar si existe el ítem y está en estado pending
        if (!targetItem || targetItem.status !== 'pending') return trade;
        return { ...trade, items: trade.items.filter((item) => item.id !== itemId) };
      })
    );
  }

  /** «Conseguido» → «Me falta»: retira el cambio pendiente del cromo. No cambia posesión ni repetidos. */
  unobtain(stickerId: string): void {
    const pending = this.pendingBySticker().get(stickerId);
    if (pending) this.removePendingItem(pending.tradeId, pending.itemId);
  }

  /** Confirma la recepción del cromo conseguido: pasa a «Lo tengo» con un ejemplar. */
  receiveSticker(stickerId: string): void {
    const pending = this.pendingBySticker().get(stickerId);
    if (pending) this.settle(pending.tradeId, (item) => item.id === pending.itemId);
  }

  /** Confirma la recepción de un ítem concreto de una operación. */
  receiveItem(tradeId: string, itemId: string): SettleResult {
    return this.settle(tradeId, (item) => item.id === itemId);
  }

  /** Confirma la recepción de todos los cromos pendientes de la operación. */
  receiveAll(tradeId: string): SettleResult {
    return this.settle(tradeId, () => true);
  }

  /**
   * Única vía de recepción: marca los ítems como recibidos y pasa los cromos a «Lo tengo» en la misma operación.
   * No añade repetidos.
   */
  private settle(tradeId: string, match: (item: DemoTradeItem) => boolean): SettleResult {
    const trade = this.tradeState().find((current) => current.id === tradeId);
    if (!trade) return { completed: 0, pending: 0 };
    const received = trade.items.filter((item) => item.status === 'pending' && match(item));
    if (received.length === 0) return { completed: 0, pending: 0 };
    const ids = new Set(received.map((item) => item.id));
    this.ownedState.update((current) => {
      const next = new Set(current);
      for (const item of received) next.add(item.stickerId);
      return next;
    });
    this.tradeState.update((list) =>
      list.map((current) =>
        current.id === tradeId
          ? {
              ...current,
              items: current.items.map((item) => (ids.has(item.id) ? { ...item, status: 'received' as const } : item))
            }
          : current
      )
    );
    return { completed: received.length, pending: 0 };
  }

  /** «Me falta» → «Lo tengo». No toca repetidos. Un cromo conseguido se confirma al recibirlo, no aquí. */
  markOwned(id: string): boolean {
    if (this.ownedState().has(id) || this.pendingBySticker().has(id)) return false;
    this.ownedState.update((current) => new Set(current).add(id));
    return true;
  }

  /** «Lo tengo» → «Me falta». No toca repetidos ni cambios pendientes. */
  markMissing(id: string): boolean {
    if (!this.ownedState().has(id)) return false;
    this.ownedState.update((current) => {
      const next = new Set(current);
      next.delete(id);
      return next;
    });
    return true;
  }

  /** Añade un repetido. Requiere poseer el ejemplar del álbum y que el cromo no esté pendiente de recibir. */
  addExtra(id: string): boolean {
    if (!this.ownedState().has(id) || this.pendingBySticker().has(id)) return false;
    this.extrasState.update((current) => new Map(current).set(id, (current.get(id) ?? 0) + 1));
    return true;
  }

  /** Quita un repetido (nunca el ejemplar del álbum). Bloqueado mientras el cromo está pendiente de recibir. */
  removeExtra(id: string): boolean {
    const count = this.extrasState().get(id) ?? 0;
    if (count === 0 || this.pendingBySticker().has(id)) return false;
    this.extrasState.update((current) => {
      const next = new Map(current);
      if (count === 1) next.delete(id);
      else next.set(id, count - 1);
      return next;
    });
    return true;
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
}
