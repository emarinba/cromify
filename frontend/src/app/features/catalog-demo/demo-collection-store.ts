import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { AuthSessionService } from '../../core/auth/auth-session.service';
import { fetchAll } from '../../core/supabase/fetch-all';
import { supabase } from '../../core/supabase/supabase.client';
import { CatalogStore } from './catalog-store';
import { demoStickerId } from './demo-stickers';

/**
 * La posesión del ejemplar del álbum y los repetidos son dos datos independientes:
 * - Lo tengo / Me falta: `ownedIds` (el ejemplar del álbum vale 1 o 0).
 * - Repetidos: `extras` (ejemplares adicionales, siempre > 0 cuando hay entrada).
 * - Conseguido: logrado mediante un cambio, pendiente de recibir. Se deriva de los cambios; no cuenta como posesión.
 * Cantidad total de ejemplares = ejemplar del álbum (0 o 1) + repetidos.
 * Un cromo solo puede estar en un cambio pendiente a la vez, y solo si no se posee.
 *
 * «Cambiado» en la interfaz = cromo con un ítem `pending` en un cambio (nombre + color); su `tradeId` es el del
 * cambio que lo contiene (`StickerPending.tradeId`).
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
  /** Marca de tiempo (ms) de creación del cambio. */
  readonly createdAt: number;
  readonly items: readonly DemoTradeItem[];
}

/** Operación a la que pertenece un cromo conseguido pendiente de recibir. */
export interface StickerPending {
  readonly itemId: string;
  readonly tradeId: string;
  readonly name: string;
  readonly color: string;
}

/** Resultado de marcar en lote: cromos asignados y cromos omitidos (ya poseídos o ya en un cambio). */
export interface MarkTradedResult {
  readonly marked: number;
  readonly skipped: number;
}

/** Resultado de recibir: ítems completados y los que siguen pendientes. */
export interface SettleResult {
  readonly completed: number;
  readonly pending: number;
}

/** Paleta de distintivos de cambio: colores bien contrastados entre sí. */
export const TRADE_COLORS = ['#F97316', '#2563EB', '#7C3AED', '#DB2777', '#0D9488', '#D97706', '#4F46E5'] as const;

/** Clave de `localStorage` con los cambios (nombre, color y cromos) de cada usuario. */
const TRADES_KEY = 'kromly.trades.v1.';

function newId(prefix: string): string {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}${random}`;
}

function seedTrades(): readonly DemoTrade[] {
  const trade = (id: string, albumId: string, name: string, color: string, keys: readonly string[]): DemoTrade => ({
    id,
    albumId,
    name,
    color,
    createdAt: Date.now(),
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

interface UserStickerRow {
  readonly album_id: string;
  readonly sticker_id: string;
  readonly owned: boolean;
  readonly extras: number;
  readonly swapped: boolean;
}

/**
 * Posesión personal, compartida entre pantallas. Las claves son ids de cromo, únicos entre álbumes.
 *
 * Con Supabase los datos vienen de `user_albums` y `user_stickers` del usuario con sesión. Cada cambio actualiza
 * la señal al instante (optimista) y se guarda después, en orden, con `upsert`/`delete`; si una escritura falla,
 * se vuelve a leer del servidor para recuperar el estado real. Al cerrar sesión se vacía todo. Sin Supabase
 * se usan los datos de demostración en memoria.
 *
 * Los cambios (intercambios) no tienen tabla propia: un cromo «Conseguido» se guarda como `swapped = true`
 * y al recargar se agrupa en un cambio «Cambio pendiente» por álbum.
 */
@Injectable({ providedIn: 'root' })
export class DemoCollectionStore {
  /** Cromos de los que se tiene el ejemplar del álbum («Lo tengo»). */
  private readonly ownedState = signal<ReadonlySet<string>>(
    new Set(
      supabase
        ? []
        : [
            demoStickerId('demo-album-a', 'k10'),
            demoStickerId('demo-album-b', 'two-3'),
            demoStickerId('demo-album-c', 'gc-3')
          ]
    )
  );
  readonly ownedIds = this.ownedState.asReadonly();

  /** Repetidos (ejemplares adicionales) por cromo. Solo se guardan valores > 0. */
  private readonly extrasState = signal<ReadonlyMap<string, number>>(
    new Map(
      supabase
        ? []
        : [
            [demoStickerId('demo-album-a', 'k10'), 1],
            [demoStickerId('demo-album-c', 'gc-3'), 1]
          ]
    )
  );
  readonly extras = this.extrasState.asReadonly();

  /** Total de ejemplares = ejemplar del álbum (0 o 1) + repetidos. Derivado, solo para mostrar o calcular. */
  readonly quantities = computed<ReadonlyMap<string, number>>(() => {
    const total = new Map<string, number>(this.extrasState());
    for (const id of this.ownedState()) total.set(id, (total.get(id) ?? 0) + 1);
    return total;
  });

  /** Intercambios de demostración: única fuente de los cromos «Conseguidos» (pendientes de recibir). */
  private readonly tradeState = signal<readonly DemoTrade[]>(supabase ? [] : this.readSavedTrades(null) ?? seedTrades());
  readonly trades = this.tradeState.asReadonly();
  /** Los cambios solo se guardan cuando ya se han cargado: así un estado vacío transitorio no pisa lo guardado. */
  private tradesHydrated = !supabase;

  private readonly auth = inject(AuthSessionService);
  private readonly catalog = inject(CatalogStore);

  /** `true` mientras llega la primera lectura de los datos del usuario (álbumes y cromos). */
  private readonly loadingState = signal(false);
  readonly loading = this.loadingState.asReadonly();

  /** Se resuelve (nunca rechaza) cuando termina la carga en curso. */
  loaded: Promise<void> = Promise.resolve();

  private userId: string | null = null;
  private queue: Promise<void> = Promise.resolve();

  constructor() {
    effect(() => {
      const trades = this.tradeState();
      if (this.tradesHydrated) this.writeSavedTrades(trades);
    });
    if (!supabase) return;
    this.switchUser(this.auth.currentUser()?.id ?? null);
    this.auth.onUserChange((user) => this.switchUser(user?.id ?? null));
  }

  /** Cambio de usuario: vacía lo anterior al instante y, si hay sesión, carga sus datos. */
  private switchUser(userId: string | null): void {
    this.userId = userId;
    this.ownedState.set(new Set());
    this.extrasState.set(new Map());
    this.tradesHydrated = false;
    this.tradeState.set([]);
    this.added.set(new Set());
    this.sharing.set(new Set());
    if (!userId) {
      this.loadingState.set(false);
      this.loaded = Promise.resolve();
      return;
    }
    this.loadingState.set(true);
    this.loaded = this.loadUserData(userId).finally(() => {
      if (this.userId === userId) this.loadingState.set(false);
    });
  }

  /** Lee `user_albums` y `user_stickers` del usuario en paralelo y reconstruye las señales. */
  private async loadUserData(userId: string): Promise<void> {
    const client = supabase;
    if (!client) return;
    try {
      const [albumRows, stickerRows] = await Promise.all([
        fetchAll((from, to) =>
          client.from('user_albums').select('album_id').eq('user_id', userId).order('album_id').range(from, to)
        ),
        fetchAll((from, to) =>
          client
            .from('user_stickers')
            .select('album_id,sticker_id,owned,extras,swapped')
            .eq('user_id', userId)
            .order('sticker_id')
            .range(from, to)
        )
      ]);
      if (this.userId !== userId) return;

      const owned = new Set<string>();
      const extras = new Map<string, number>();
      const swappedByAlbum = new Map<string, string[]>();
      for (const row of stickerRows as UserStickerRow[]) {
        if (row.owned) owned.add(row.sticker_id);
        if (row.extras > 0) extras.set(row.sticker_id, row.extras);
        if (row.swapped && !row.owned) {
          const list = swappedByAlbum.get(row.album_id) ?? [];
          list.push(row.sticker_id);
          swappedByAlbum.set(row.album_id, list);
        }
      }
      const trades = this.reconcileTrades(userId, owned, swappedByAlbum);

      this.ownedState.set(owned);
      this.extrasState.set(extras);
      this.tradeState.set(trades);
      this.tradesHydrated = true;
      this.added.set(new Set((albumRows as { album_id: string }[]).map((row) => row.album_id)));
    } catch {
      // Sin lectura: se queda en vacío; la siguiente carga de sesión lo recupera.
    }
  }

  /**
   * Une lo que dice el servidor (cromos `swapped` y poseídos) con lo guardado en `localStorage` (nombre, color y
   * agrupación). El servidor manda: un cromo pendiente sin cambio guardado cae en «Cambio pendiente» de su álbum,
   * y los recibidos guardados solo se conservan si el cromo sigue poseído.
   */
  private reconcileTrades(
    userId: string,
    owned: ReadonlySet<string>,
    swappedByAlbum: ReadonlyMap<string, readonly string[]>
  ): DemoTrade[] {
    const saved = this.readSavedTrades(userId) ?? [];
    const swapped = new Set([...swappedByAlbum.values()].flat());
    const placed = new Set<string>();
    const result: DemoTrade[] = [];
    for (const trade of saved) {
      const items = trade.items.filter((item) => {
        if (item.status === 'received') return owned.has(item.stickerId);
        if (!swapped.has(item.stickerId) || owned.has(item.stickerId) || placed.has(item.stickerId)) return false;
        placed.add(item.stickerId);
        return true;
      });
      // Un cambio vacío se conserva (puede estar recién creado); uno que solo tenía ítems caducados, no.
      if (items.length > 0 || trade.items.length === 0) result.push({ ...trade, items });
    }
    for (const [albumId, ids] of swappedByAlbum) {
      const orphans = ids.filter((id) => !placed.has(id) && !owned.has(id));
      if (orphans.length === 0) continue;
      result.push({
        id: newId('restored'),
        albumId,
        name: 'Cambio pendiente',
        color: TRADE_COLORS[0],
        createdAt: Date.now(),
        items: orphans.map((stickerId) => ({
          id: newId('item'),
          stickerId,
          status: 'pending' as const
        }))
      });
    }
    return result;
  }

  private readSavedTrades(userId: string | null): DemoTrade[] | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(TRADES_KEY + (userId ?? 'demo'));
      if (!raw) return null;
      const data: unknown = JSON.parse(raw);
      if (!Array.isArray(data)) return null;
      const valid = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
      const trades: DemoTrade[] = [];
      for (const entry of data) {
        if (!valid(entry) || typeof entry['id'] !== 'string' || typeof entry['albumId'] !== 'string') continue;
        const items = Array.isArray(entry['items']) ? entry['items'] : [];
        trades.push({
          id: entry['id'],
          albumId: entry['albumId'],
          name: typeof entry['name'] === 'string' ? entry['name'] : 'Cambio',
          color: typeof entry['color'] === 'string' ? entry['color'] : TRADE_COLORS[0],
          createdAt: typeof entry['createdAt'] === 'number' ? entry['createdAt'] : Date.now(),
          items: items
            .filter(valid)
            .filter((item) => typeof item['id'] === 'string' && typeof item['stickerId'] === 'string')
            .map((item) => ({
              id: item['id'] as string,
              stickerId: item['stickerId'] as string,
              status: item['status'] === 'received' ? ('received' as const) : ('pending' as const)
            }))
        });
      }
      return trades;
    } catch {
      return null;
    }
  }

  private writeSavedTrades(trades: readonly DemoTrade[]): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(TRADES_KEY + (this.userId ?? 'demo'), JSON.stringify(trades));
    } catch {
      // Sin almacenamiento disponible: los cambios siguen funcionando en memoria.
    }
  }

  /** Escrituras en serie: así dos cambios rápidos nunca llegan al servidor en orden inverso. */
  private enqueue(job: () => Promise<void>): void {
    this.queue = this.queue.then(job).catch(() => undefined);
  }

  /** Guarda el estado actual de un cromo (`owned`, `extras`, `swapped`) con `upsert`. */
  private persistSticker(stickerId: string): void {
    const client = supabase;
    const user = this.userId;
    if (!client || !user) return;
    const albumId = this.catalog.albumIdOfSticker(stickerId);
    if (!albumId) return;
    this.enqueue(async () => {
      if (this.userId !== user) return;
      // Se lee el estado al ejecutar, no al encolar: gana siempre el último valor.
      const row = {
        user_id: user,
        album_id: albumId,
        sticker_id: stickerId,
        owned: this.ownedState().has(stickerId),
        extras: this.extrasState().get(stickerId) ?? 0,
        swapped: this.pendingBySticker().has(stickerId),
        updated_at: new Date().toISOString()
      };
      try {
        const { error } = await client.from('user_stickers').upsert(row, { onConflict: 'user_id,sticker_id' });
        if (error) throw new Error(error.message);
      } catch {
        await this.loadUserData(user);
      }
    });
  }

  /** Guarda la asociación de un álbum (`upsert`) o su retirada (`delete`). Si falla, deshace el cambio local. */
  private persistAlbum(albumId: string, associated: boolean): void {
    const client = supabase;
    const user = this.userId;
    if (!client || !user) return;
    this.enqueue(async () => {
      if (this.userId !== user) return;
      try {
        const { error } = associated
          ? await client.from('user_albums').upsert({ user_id: user, album_id: albumId }, { onConflict: 'user_id,album_id' })
          : await client.from('user_albums').delete().eq('user_id', user).eq('album_id', albumId);
        if (error) throw new Error(error.message);
      } catch {
        if (this.userId !== user) return;
        this.added.update((current) => {
          const next = new Set(current);
          if (associated) next.delete(albumId);
          else next.add(albumId);
          return next;
        });
      }
    });
  }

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

  /** Color de la paleta menos usado por los cambios existentes; sirve como sugerencia para uno nuevo. */
  suggestColor(): string {
    const usage = new Map<string, number>(TRADE_COLORS.map((color) => [color, 0]));
    for (const trade of this.tradeState()) usage.set(trade.color, (usage.get(trade.color) ?? 0) + 1);
    return TRADE_COLORS.reduce((best, current) => ((usage.get(current) ?? 0) < (usage.get(best) ?? 0) ? current : best));
  }

  /**
   * Crea un intercambio vacío y devuelve su id. El nombre es único dentro del álbum (si falta o ya existe, se
   * distingue con un número). Sin color (o con uno fuera de la paleta) se usa el menos usado; los existentes no cambian.
   */
  createTrade(albumId: string, name: string, color?: string): string {
    const id = newId('trade');
    const inAlbum = this.tradeState().filter((trade) => trade.albumId === albumId);
    const taken = new Set(inAlbum.map((trade) => trade.name.toLowerCase()));
    const base = name.trim().slice(0, 40);
    let unique = base;
    if (!unique || taken.has(unique.toLowerCase())) {
      let n = base ? 2 : inAlbum.length + 1;
      const label = (value: number): string => (base ? `${base} (${value})` : `Cambio ${value}`);
      while (taken.has(label(n).toLowerCase())) n++;
      unique = label(n);
    }
    const chosen = TRADE_COLORS.find((candidate) => candidate === color) ?? this.suggestColor();
    this.tradeState.update((current) => [
      ...current,
      { id, albumId, name: unique, color: chosen, createdAt: Date.now(), items: [] }
    ]);
    return id;
  }

  /**
   * Devuelve el cambio del álbum con ese nombre (sin distinguir mayúsculas) o lo crea con el color indicado.
   * Si ya existe, se reutiliza tal cual: su color no cambia, para no alterar los cromos ya marcados.
   */
  getOrCreateTrade(albumId: string, name: string, color?: string): string {
    const wanted = name.trim().toLowerCase();
    if (wanted) {
      const existing = this.tradeState().find(
        (trade) => trade.albumId === albumId && trade.name.trim().toLowerCase() === wanted
      );
      if (existing) return existing.id;
    }
    return this.createTrade(albumId, name, color);
  }

  /**
   * Asigna en lote cromos «Me falta» a un cambio como «Cambiado» (pendientes de recibir). Se omiten los que ya se
   * poseen, ya están en un cambio pendiente o no son del álbum del cambio.
   */
  markStickersAsTraded(stickerIds: Iterable<string>, tradeId: string): MarkTradedResult {
    const trade = this.tradeState().find((t) => t.id === tradeId);
    const ids = [...new Set(stickerIds)];
    if (!trade) return { marked: 0, skipped: ids.length };
    const owned = this.ownedState();
    const pending = this.pendingBySticker();
    const accepted = ids.filter(
      (id) => this.catalog.albumIdOfSticker(id) === trade.albumId && !owned.has(id) && !pending.has(id)
    );
    if (accepted.length > 0) {
      const added: DemoTradeItem[] = accepted.map((stickerId) => ({
        id: newId('item'),
        stickerId,
        status: 'pending' as const
      }));
      this.tradeState.update((list) =>
        list.map((current) => (current.id === tradeId ? { ...current, items: [...current.items, ...added] } : current))
      );
      for (const id of accepted) this.persistSticker(id);
    }
    return { marked: accepted.length, skipped: ids.length - accepted.length };
  }

  /** Cancela un cambio: libera todos sus cromos pendientes (vuelven a «Me falta»). Los ya recibidos no se tocan. */
  releaseTrade(tradeId: string): number {
    const trade = this.tradeState().find((t) => t.id === tradeId);
    if (!trade) return 0;
    const released = trade.items.filter((item) => item.status === 'pending').map((item) => item.stickerId);
    if (released.length === 0) {
      // Un cambio vacío (recién creado) se elimina al cancelarlo; uno con recibidos se conserva como historial.
      if (trade.items.length === 0) this.tradeState.update((list) => list.filter((current) => current.id !== tradeId));
      return 0;
    }
    const keep = trade.items.filter((item) => item.status === 'received');
    this.tradeState.update((list) =>
      keep.length === 0 && trade.items.length === released.length
        ? list.filter((current) => current.id !== tradeId)
        : list.map((current) => (current.id === tradeId ? { ...current, items: keep } : current))
    );
    for (const id of released) this.persistSticker(id);
    return released.length;
  }

  /**
   * Pasa un cromo de «Me falta» a «Conseguido» dentro de una operación. Solo es posible si no se posee ni está ya
   * en otro cambio pendiente, y el cromo pertenece al álbum del cambio. Devuelve si se registró.
   */
  obtain(tradeId: string, stickerId: string): boolean {
    const trade = this.tradeState().find((t) => t.id === tradeId);
    if (!trade) return false;
    // El cromo debe pertenecer al álbum del cambio.
    if (this.catalog.albumIdOfSticker(stickerId) !== trade.albumId) return false;
    if (this.ownedState().has(stickerId) || this.pendingBySticker().has(stickerId)) return false;
    const itemId = newId('item');
    this.tradeState.update((list) =>
      list.map((current) =>
        current.id === tradeId
          ? { ...current, items: [...current.items, { id: itemId, stickerId, status: 'pending' as const }] }
          : current
      )
    );
    this.persistSticker(stickerId);
    return true;
  }

  /** Quita un ítem pendiente concreto de una operación. Solo elimina si existe y está en estado pending. Nunca elimina ítems received. */
  removePendingItem(tradeId: string, itemId: string): void {
    const removedStickerId = this.tradeState()
      .find((trade) => trade.id === tradeId)
      ?.items.find((item) => item.id === itemId && item.status === 'pending')?.stickerId;
    this.tradeState.update((list) =>
      list.map((trade) => {
        if (trade.id !== tradeId) return trade;
        const targetItem = trade.items.find((item) => item.id === itemId);
        // Solo eliminar si existe el ítem y está en estado pending
        if (!targetItem || targetItem.status !== 'pending') return trade;
        return { ...trade, items: trade.items.filter((item) => item.id !== itemId) };
      })
    );
    if (removedStickerId) this.persistSticker(removedStickerId);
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
    for (const item of received) this.persistSticker(item.stickerId);
    return { completed: received.length, pending: 0 };
  }

  /** «Me falta» → «Lo tengo». No toca repetidos. Un cromo conseguido se confirma al recibirlo, no aquí. */
  markOwned(id: string): boolean {
    if (this.ownedState().has(id) || this.pendingBySticker().has(id)) return false;
    this.ownedState.update((current) => new Set(current).add(id));
    this.persistSticker(id);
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
    this.persistSticker(id);
    return true;
  }

  /** Añade un repetido. Requiere poseer el ejemplar del álbum y que el cromo no esté pendiente de recibir. */
  addExtra(id: string): boolean {
    if (!this.ownedState().has(id) || this.pendingBySticker().has(id)) return false;
    this.extrasState.update((current) => new Map(current).set(id, (current.get(id) ?? 0) + 1));
    this.persistSticker(id);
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
    this.persistSticker(id);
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
    if (this.added().has(albumId)) return;
    this.added.update((current) => new Set(current).add(albumId));
    this.persistAlbum(albumId, true);
  }

  removeAlbum(albumId: string): void {
    if (!this.added().has(albumId)) return;
    this.added.update((current) => {
      const next = new Set(current);
      next.delete(albumId);
      return next;
    });
    this.persistAlbum(albumId, false);
  }
}
