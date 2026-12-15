/** Emblemas de coleccionista prediseñados. Se guardan en `profiles.avatar_url` como `preset:<id>` (sin Storage). */
export interface AvatarPreset {
  readonly id: string;
  readonly label: string;
  /** Fondo del emblema. */
  readonly bg: string;
  /** Trazo SVG (cuadrícula 24×24, solo contorno). */
  readonly d: string;
}

export const AVATAR_PRESETS: readonly AvatarPreset[] = [
  { id: 'kromly', label: 'Kromly', bg: '#ffffff', d: '' },
  { id: 'trophy', label: 'Trofeo', bg: '#b45309', d: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M8 20h8M10 17h4' },
  { id: 'card', label: 'Cromo', bg: '#1d4ed8', d: 'M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM9 7h6M9 11h6M9 15h3' },
  { id: 'star', label: 'Estrella', bg: '#c2410c', d: 'm12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z' },
  { id: 'album', label: 'Álbum', bg: '#0f766e', d: 'M5 4h13a1 1 0 0 1 1 1v15H6a1 1 0 0 1-1-1zM5 19a2 2 0 0 1 2-2h12M9 8h6' },
  { id: 'ball', label: 'Balón', bg: '#15803d', d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8l3.5 2.5-1.3 4H9.8l-1.3-4zM12 3v5M15.5 10.5 20 9M14.2 14.5l2.8 3.5M9.8 14.5 7 18M8.5 10.5 4 9' },
  { id: 'medal', label: 'Medalla', bg: '#a21caf', d: 'M7 15a5 5 0 1 0 10 0 5 5 0 0 0-10 0zM9 10.5 6.5 3h4L12 7M15 10.5 17.5 3h-4L12 7' },
  { id: 'crown', label: 'Corona', bg: '#7c3aed', d: 'm3 8 4.5 4L12 5l4.5 7L21 8l-2 11H5z' },
  { id: 'rocket', label: 'Cohete', bg: '#be123c', d: 'M12 3c3 2 5 5 5 9l-2 4H9l-2-4c0-4 2-7 5-9zM12 10.5v.01M9 16l-2 4 3-1M15 16l2 4-3-1' },
  { id: 'heart', label: 'Corazón', bg: '#db2777', d: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z' },
  { id: 'bolt', label: 'Rayo', bg: '#0369a1', d: 'M13 3 5 13h6l-1 8 8-10h-6z' },
  { id: 'pack', label: 'Sobre', bg: '#0e7490', d: 'M5 6l2-2 2 2 2-2 2 2 2-2 2 2v14H5zM9 11h6M9 15h4' },
  { id: 'gold', label: 'Edición especial', bg: '#a16207', d: 'M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM12 7l1.3 2.7 2.9.4-2.1 2 .5 2.9-2.6-1.4-2.6 1.4.5-2.9-2.1-2 2.9-.4z' },
  { id: 'lens', label: 'Lupa', bg: '#4338ca', d: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20' },
  { id: 'shield', label: 'Escudo', bg: '#166534', d: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM12 8v8M8.5 11h7' },
  { id: 'mvp', label: 'MVP', bg: '#9f1239', d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5l1.4 2.9 3.1.4-2.3 2.2.6 3.1-2.8-1.5-2.8 1.5.6-3.1-2.3-2.2 3.1-.4z' },
  { id: 'openalbum', label: 'Álbum abierto', bg: '#1e40af', d: 'M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13C17 4 14 4.5 12 6zM12 6v13' },
  { id: 'laurel', label: 'Campeón', bg: '#047857', d: 'M12 20V9M12 17c-3 0-5-2-5-5 3 0 5 2 5 5zM12 13c-3 0-5-2-5-5 3 0 5 2 5 5zM12 17c3 0 5-2 5-5-3 0-5 2-5 5zM12 13c3 0 5-2 5-5-3 0-5 2-5 5zM12 9V4' },
  { id: 'stack', label: 'Pila', bg: '#7e22ce', d: 'M8 7h11a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM4 16V5a1 1 0 0 1 1-1h11M11 11h5M11 15h3' }
];

export const PRESET_PREFIX = 'preset:';

export function findPreset(avatar: string | null | undefined): AvatarPreset | null {
  if (!avatar || !avatar.startsWith(PRESET_PREFIX)) return null;
  const id = avatar.slice(PRESET_PREFIX.length);
  return AVATAR_PRESETS.find((p) => p.id === id) ?? null;
}
