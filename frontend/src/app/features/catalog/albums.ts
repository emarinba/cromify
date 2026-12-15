/** Clasificación ampliable: añadir una entrada aquí basta para que aparezca como filtro en el catálogo. */
export interface Classification {
  readonly id: string;
  readonly label: string;
}

export const albumCategories: readonly Classification[] = [
  { id: 'deportes', label: 'Deportes' },
  { id: 'dibujos', label: 'Dibujos' },
  { id: 'series', label: 'Series' },
  { id: 'peliculas', label: 'Películas' },
  { id: 'otras', label: 'Otras colecciones' }
];

export const collectionKinds: readonly Classification[] = [
  { id: 'cromos', label: 'Cromos' },
  { id: 'pegatinas', label: 'Pegatinas' },
  { id: 'cartas', label: 'Cartas' }
];

export interface Album {
  readonly id: string;
  readonly title: string;
  /** Id de `albumCategories`. */
  readonly category: string;
  /** Id de `collectionKinds`. */
  readonly kind: string;
  /** Portada (3:4). Sin ella se muestra el marcador tonal con el título. */
  readonly coverUrl?: string;
  /** Editorial (solo álbumes de Supabase). */
  readonly publisher?: string;
  /** Año o temporada, p. ej. «2024-25». */
  readonly seasonYear?: string;
  readonly description?: string;
}

export const offlineAlbums: readonly Album[] = [
  { id: 'demo-album-a', title: 'Álbum de ejemplo A', category: 'deportes', kind: 'cromos' },
  { id: 'demo-album-b', title: 'Álbum de ejemplo B', category: 'dibujos', kind: 'pegatinas' },
  { id: 'demo-album-c', title: 'Álbum de ejemplo C', category: 'series', kind: 'cartas' }
];
