/** Clasificación ampliable: añadir una entrada aquí basta para que aparezca como filtro en el catálogo. */
export interface DemoClassification {
  readonly id: string;
  readonly label: string;
}

export const demoCategories: readonly DemoClassification[] = [
  { id: 'deportes', label: 'Deportes' },
  { id: 'dibujos', label: 'Dibujos' },
  { id: 'series', label: 'Series' },
  { id: 'peliculas', label: 'Películas' },
  { id: 'otras', label: 'Otras colecciones' }
];

export const demoCollectionKinds: readonly DemoClassification[] = [
  { id: 'cromos', label: 'Cromos' },
  { id: 'pegatinas', label: 'Pegatinas' },
  { id: 'cartas', label: 'Cartas' }
];

export interface DemoAlbum {
  readonly id: string;
  readonly title: string;
  /** Id de `demoCategories`. */
  readonly category: string;
  /** Id de `demoCollectionKinds`. */
  readonly kind: string;
  /** Portada (3:4). Sin ella se muestra el marcador tonal con el título. */
  readonly coverUrl?: string;
  /** Editorial (solo álbumes de Supabase). */
  readonly publisher?: string;
  /** Año o temporada, p. ej. «2024-25». */
  readonly seasonYear?: string;
  readonly description?: string;
}

export const demoAlbums: readonly DemoAlbum[] = [
  { id: 'demo-album-a', title: 'Álbum de demostración A', category: 'deportes', kind: 'cromos' },
  { id: 'demo-album-b', title: 'Álbum de demostración B', category: 'dibujos', kind: 'pegatinas' },
  { id: 'demo-album-c', title: 'Álbum de demostración C', category: 'series', kind: 'cartas' }
];
