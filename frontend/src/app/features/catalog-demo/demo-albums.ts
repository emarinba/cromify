export interface DemoAlbum {
  readonly id: string;
  readonly title: string;
}

export const demoAlbums: readonly DemoAlbum[] = [
  { id: 'demo-album-a', title: 'Álbum de demostración A' },
  { id: 'demo-album-b', title: 'Álbum de demostración B' },
  { id: 'demo-album-c', title: 'Álbum de demostración C' }
];
