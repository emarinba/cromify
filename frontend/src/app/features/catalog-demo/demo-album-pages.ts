import { DemoSticker, demoStickerId } from './demo-stickers';

/**
 * Distribución de páginas SOLO de demostración.
 * Cada página define su propia rejilla (columnas y filas) y la posición de cada espacio,
 * por lo que otros álbumes podrán tener composiciones distintas. No forma parte del modelo definitivo.
 */
interface SlotLayout {
  /** Clave local del cromo que ocupa el espacio, o null si es un hueco decorativo sin cromo. */
  readonly key: string | null;
  readonly col: number;
  readonly row: number;
  readonly cols: number;
  readonly rows: number;
}

interface PageLayout {
  readonly cols: number;
  readonly rows: number;
  readonly slots: readonly SlotLayout[];
}

export interface AlbumSlot {
  readonly sticker: DemoSticker | null;
  readonly col: number;
  readonly row: number;
  readonly cols: number;
  readonly rows: number;
}

export interface AlbumPage {
  readonly number: number;
  readonly cols: number;
  readonly rows: number;
  readonly slots: readonly AlbumSlot[];
}

/** `ref` es la clave local del cromo (se resuelve a su id estable), o un número en el álbum A; null deja un hueco. */
const slot = (ref: string | number | null, col: number, row: number, cols: number, rows: number): SlotLayout => ({
  key: typeof ref === 'number' ? `k${String(ref).padStart(2, '0')}` : ref,
  col,
  row,
  cols,
  rows
});

/** La distribución física es independiente de la estructura lógica: solo algunos álbumes la tienen. */
const DEMO_LAYOUTS: Readonly<Record<string, readonly PageLayout[]>> = {
  'demo-album-a': [
  {
    cols: 6,
    rows: 6,
    slots: [slot(1, 1, 1, 6, 2), slot(2, 1, 3, 3, 2), slot(3, 4, 3, 3, 2), slot(4, 1, 5, 3, 2), slot(null, 4, 5, 3, 2)]
  },
  {
    cols: 6,
    rows: 8,
    slots: [
      slot(5, 1, 1, 3, 4),
      slot(6, 4, 1, 3, 2),
      slot(7, 4, 3, 3, 2),
      slot(8, 1, 5, 3, 2),
      slot(9, 4, 5, 3, 2),
      slot(10, 1, 7, 6, 2)
    ]
  },
  {
    cols: 6,
    rows: 6,
    slots: [slot(11, 1, 1, 3, 2), slot(12, 4, 1, 3, 4), slot(13, 1, 3, 3, 2), slot(14, 1, 5, 3, 2), slot(15, 4, 5, 3, 2)]
  },
  {
    cols: 6,
    rows: 6,
    slots: [slot(16, 1, 1, 6, 2), slot(17, 1, 3, 3, 2), slot(18, 4, 3, 3, 2), slot(19, 1, 5, 3, 2), slot(null, 4, 5, 3, 2)]
  },
  {
    cols: 6,
    rows: 6,
    slots: [slot(20, 1, 1, 3, 4), slot(21, 4, 1, 3, 2), slot(22, 4, 3, 3, 2), slot(23, 1, 5, 3, 2), slot(24, 4, 5, 3, 2)]
  }
],

  // Cada álbum define su propia rejilla y mezcla cromos de raíz y de distintas secciones.
  // Cuadrícula de 4 columnas; el orden de las páginas no sigue el de las secciones.
  'demo-album-b': [
    {
      cols: 4,
      rows: 6,
      slots: [
        slot('one-1', 1, 1, 4, 2),
        slot('intro-1', 1, 3, 2, 2),
        slot('three-2', 3, 3, 2, 2),
        slot('two-3', 1, 5, 2, 2),
        slot(null, 3, 5, 2, 2)
      ]
    },
    {
      cols: 4,
      rows: 8,
      slots: [
        slot('intro-2', 1, 1, 2, 4),
        slot('one-4', 3, 1, 2, 2),
        slot('two-1', 3, 3, 2, 2),
        slot('three-1', 1, 5, 2, 2),
        slot('one-2', 3, 5, 2, 2),
        slot('two-4', 1, 7, 4, 2)
      ]
    },
    {
      cols: 4,
      rows: 6,
      slots: [
        slot('one-5', 1, 1, 2, 2),
        slot(null, 3, 1, 2, 2),
        slot('two-2', 1, 3, 4, 2),
        slot('one-3', 1, 5, 2, 2),
        slot('three-3', 3, 5, 2, 2)
      ]
    }
  ],

  // Rejilla de 2 columnas, con cromos de distintos niveles de la jerarquía en la misma página.
  'demo-album-c': [
    {
      cols: 2,
      rows: 6,
      slots: [
        slot('gc-2', 1, 1, 2, 2),
        slot('root-1', 1, 3, 1, 2),
        slot('gb1a-2', 2, 3, 1, 2),
        slot('ga1-2', 1, 5, 1, 2),
        slot(null, 2, 5, 1, 2)
      ]
    },
    {
      cols: 2,
      rows: 8,
      slots: [
        slot('gb1-1', 1, 1, 1, 4),
        slot('ga-2', 2, 1, 1, 2),
        slot('gc-1', 2, 3, 1, 2),
        slot('ga2-1', 1, 5, 2, 2),
        slot('ga1-1', 1, 7, 1, 2),
        slot('gb1a-1', 2, 7, 1, 2)
      ]
    },
    {
      cols: 2,
      rows: 6,
      slots: [
        slot('ga-1', 1, 1, 1, 2),
        slot(null, 2, 1, 1, 2),
        slot('ga2-2', 1, 3, 2, 2),
        slot('ga1-3', 1, 5, 1, 2),
        slot('gc-3', 2, 5, 1, 2)
      ]
    }
  ]
};

/** Páginas de demostración sobre los cromos sintéticos; vacío si el álbum no tiene distribución. */
export function getDemoAlbumPages(albumId: string, stickers: readonly DemoSticker[]): readonly AlbumPage[] {
  const byId = new Map(stickers.map((sticker) => [sticker.id, sticker]));
  return (DEMO_LAYOUTS[albumId] ?? []).map((layout, index) => ({
    number: index + 1,
    cols: layout.cols,
    rows: layout.rows,
    slots: layout.slots
      .map((item) => ({ ...item, sticker: item.key === null ? null : (byId.get(demoStickerId(albumId, item.key)) ?? null) }))
      .map(({ sticker, col, row, cols, rows }) => ({ sticker, col, row, cols, rows }))
  }));
}
