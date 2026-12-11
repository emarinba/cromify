import { getDemoAlbumContent } from './demo-stickers';

/**
 * Participantes FICTICIOS de demostración. No son usuarios reales ni tienen datos personales:
 * solo un alias genérico. `sharesMissing` representa la opción explícita de compartir faltantes.
 * Los faltantes se expresan como posiciones (base 0) dentro del contenido sintético del álbum,
 * y se resuelven a cromos reales del catálogo sintético (id estable, código y nombre).
 */
interface DemoCollectorSpec {
  readonly id: string;
  readonly alias: string;
  readonly albumId: string;
  readonly sharesMissing: boolean;
  readonly missingPositions: readonly number[];
}

const SPECS: readonly DemoCollectorSpec[] = [
  { id: 'demo-collector-1', alias: 'Coleccionista ficticio 1', albumId: 'demo-album-a', sharesMissing: true, missingPositions: [0, 3, 4, 11, 17] },
  { id: 'demo-collector-2', alias: 'Coleccionista ficticio 2', albumId: 'demo-album-a', sharesMissing: true, missingPositions: [2, 9] },
  { id: 'demo-collector-3', alias: 'Coleccionista ficticio 3', albumId: 'demo-album-a', sharesMissing: false, missingPositions: [1, 5, 6] },
  { id: 'demo-collector-4', alias: 'Coleccionista ficticio 4', albumId: 'demo-album-b', sharesMissing: true, missingPositions: [0, 1, 6] },
  { id: 'demo-collector-5', alias: 'Coleccionista ficticio 5', albumId: 'demo-album-b', sharesMissing: false, missingPositions: [2, 3] },
  // El álbum C solo tiene un participante que no comparte: no debe aparecer nada.
  { id: 'demo-collector-6', alias: 'Coleccionista ficticio 6', albumId: 'demo-album-c', sharesMissing: false, missingPositions: [0, 1] }
];

export interface DemoMissingSticker {
  readonly id: string;
  readonly visibleCode: string | null;
  readonly title: string;
}

export interface DemoSharedCollector {
  readonly id: string;
  readonly alias: string;
  readonly albumId: string;
  readonly missing: readonly DemoMissingSticker[];
}

/** Solo devuelve participantes que han activado compartir faltantes. */
export function getSharedCollectors(albumId: string): readonly DemoSharedCollector[] {
  const stickers = getDemoAlbumContent(albumId).stickers;
  return SPECS.filter((spec) => spec.sharesMissing && spec.albumId === albumId).map((spec) => ({
    id: spec.id,
    alias: spec.alias,
    albumId: spec.albumId,
    missing: spec.missingPositions.flatMap((position) => {
      const sticker = stickers[position];
      return sticker ? [{ id: sticker.id, visibleCode: sticker.visibleCode, title: sticker.title }] : [];
    })
  }));
}

/** Total de participantes que comparten en toda la demostración (para el estado vacío global). */
export function countSharingCollectors(): number {
  return SPECS.filter((spec) => spec.sharesMissing).length;
}
