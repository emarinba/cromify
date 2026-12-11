/**
 * Estructura lógica sintética de un álbum, pensada para encajar con el modelo de nodos aprobado:
 * un único árbol de nodos (secciones y cromos) con padre opcional y orden entre hermanos.
 * - `parentId === null` significa raíz del álbum.
 * - La identidad (`id`) y el orden (`sortOrder`) son independientes del código visible.
 * - El código visible es opcional y solo se muestra al usuario.
 */
export interface DemoSection {
  readonly id: string;
  readonly parentId: string | null;
  readonly sortOrder: number;
  readonly code: string | null;
  readonly title: string;
}

export interface DemoSticker {
  readonly id: string;
  readonly parentId: string | null;
  readonly sortOrder: number;
  readonly visibleCode: string | null;
  readonly title: string;
  /** Foto opcional del cromo; si no existe (o falla) se muestra un placeholder. */
  readonly photoUrl?: string;
  /** Propiedades opcionales (p. ej. rareza). Solo los álbumes que las definen ofrecen filtros por ellas. */
  readonly attributes?: Readonly<Record<string, string>>;
}

export interface DemoAlbumContent {
  readonly sections: readonly DemoSection[];
  readonly stickers: readonly DemoSticker[];
}

type NodeSpec =
  | {
      readonly kind: 'sticker';
      readonly key: string;
      readonly code: string | null;
      readonly title: string;
      readonly attributes?: Readonly<Record<string, string>>;
    }
  | {
      readonly kind: 'section';
      readonly key: string;
      readonly code: string | null;
      readonly title: string;
      readonly children: readonly NodeSpec[];
    };

const st = (
  key: string,
  code: string | null,
  title: string,
  attributes?: Readonly<Record<string, string>>
): NodeSpec => ({ kind: 'sticker', key, code, title, attributes });
const sec = (key: string, code: string | null, title: string, ...children: NodeSpec[]): NodeSpec => ({
  kind: 'section',
  key,
  code,
  title,
  children
});

/** Id sintético de un cromo a partir de su clave local; lo usan también las páginas de demostración. */
export function demoStickerId(albumId: string, key: string): string {
  return `${albumId}:st:${key}`;
}

const demoSectionId = (albumId: string, key: string): string => `${albumId}:sec:${key}`;

const SPECS: Readonly<Record<string, readonly NodeSpec[]>> = {
  // Álbum plano: solo cromos en la raíz.
  'demo-album-a': Array.from({ length: 24 }, (_, index) => {
    const n = index + 1;
    return st(`k${String(n).padStart(2, '0')}`, String(n), `Cromo ${n}`);
  }),

  // Secciones sin subsecciones, con cromos también en la raíz.
  'demo-album-b': [
    st('intro-1', null, 'Cromo de apertura'),
    st('intro-2', 'ESP', 'Cromo especial'),
    sec(
      'one',
      'S1',
      'Sección uno',
      st('one-1', 'S1-1', 'Cromo uno-1'),
      st('one-2', 'S1-2', 'Cromo uno-2'),
      st('one-3', 'S1-3', 'Cromo uno-3'),
      st('one-4', 'S1-4', 'Cromo uno-4'),
      st('one-5', 'S1-5', 'Cromo uno-5')
    ),
    sec(
      'two',
      'S2',
      'Sección dos',
      st('two-1', 'S2-1', 'Cromo dos-1'),
      st('two-2', 'S2-2', 'Cromo dos-2'),
      st('two-3', 'S2-3', 'Cromo dos-3'),
      st('two-4', 'S2-4', 'Cromo dos-4')
    ),
    sec(
      'three',
      null,
      'Sección tres',
      st('three-1', null, 'Cromo tres-1'),
      st('three-2', null, 'Cromo tres-2'),
      st('three-3', null, 'Cromo tres-3')
    )
  ],

  // Jerarquía de varios niveles, con cromos en cualquiera de ellos y orden mezclado.
  'demo-album-c': [
    st('root-1', 'X', 'Cromo de raíz'),
    sec(
      'ga',
      'GA',
      'Grupo A',
      st('ga-1', 'A-10', 'Cromo A-10', { Rareza: 'Brillante' }),
      sec(
        'ga1',
        null,
        'Subgrupo A1',
        st('ga1-1', 'A1-1', 'Cromo A1-1', { Rareza: 'Común' }),
        st('ga1-2', 'A1-2', 'Cromo A1-2'),
        st('ga1-3', 'A1-3', 'Cromo A1-3')
      ),
      st('ga-2', 'A-02', 'Cromo A-02'),
      sec('ga2', 'GA2', 'Subgrupo A2', st('ga2-1', null, 'Cromo A2-1'), st('ga2-2', null, 'Cromo A2-2'))
    ),
    sec(
      'gb',
      'GB',
      'Grupo B',
      sec(
        'gb1',
        'GB1',
        'Subgrupo B1',
        st('gb1-1', 'B1-1', 'Cromo B1-1'),
        sec('gb1a', null, 'Apartado B1-a', st('gb1a-1', '7', 'Cromo B1a-1'), st('gb1a-2', '3', 'Cromo B1a-2'))
      )
    ),
    sec(
      'gc',
      'GC',
      'Grupo C',
      st('gc-1', 'C-1', 'Cromo C-1', { Rareza: 'Brillante' }),
      st('gc-2', 'C-2', 'Cromo C-2', { Rareza: 'Especial' }),
      st('gc-3', 'C-3', 'Cromo C-3')
    )
  ]
};

/** Contenido sintético de un álbum, generado de forma determinista. */
export function getDemoAlbumContent(albumId: string): DemoAlbumContent {
  const sections: DemoSection[] = [];
  const stickers: DemoSticker[] = [];

  const walk = (nodes: readonly NodeSpec[], parentId: string | null): void => {
    nodes.forEach((node, index) => {
      const sortOrder = (index + 1) * 10;
      if (node.kind === 'sticker') {
        stickers.push({
          id: demoStickerId(albumId, node.key),
          parentId,
          sortOrder,
          visibleCode: node.code,
          title: node.title,
          ...(node.attributes ? { attributes: node.attributes } : {})
        });
      } else {
        const id = demoSectionId(albumId, node.key);
        sections.push({ id, parentId, sortOrder, code: node.code, title: node.title });
        walk(node.children, id);
      }
    });
  };

  walk(SPECS[albumId] ?? [], null);
  return { sections, stickers };
}

export function childSections(content: DemoAlbumContent, parentId: string | null): readonly DemoSection[] {
  return content.sections.filter((s) => s.parentId === parentId).sort((a, b) => a.sortOrder - b.sortOrder);
}

export function childStickers(content: DemoAlbumContent, parentId: string | null): readonly DemoSticker[] {
  return content.stickers.filter((s) => s.parentId === parentId).sort((a, b) => a.sortOrder - b.sortOrder);
}

/** Ancestros de una sección, de la raíz a la propia sección. Vacío si no existe. */
export function sectionPath(content: DemoAlbumContent, sectionId: string | null): readonly DemoSection[] {
  const path: DemoSection[] = [];
  let current = sectionId;
  while (current !== null) {
    const section = content.sections.find((s) => s.id === current);
    if (!section || path.includes(section)) return [];
    path.unshift(section);
    current = section.parentId;
  }
  return path;
}

/** Ids de cromos en la sección indicada y en todas sus descendientes. */
export function stickerIdsInSubtree(content: DemoAlbumContent, sectionId: string): readonly string[] {
  const ids: string[] = [];
  const visit = (id: string): void => {
    for (const sticker of content.stickers) if (sticker.parentId === id) ids.push(sticker.id);
    for (const section of content.sections) if (section.parentId === id) visit(section.id);
  };
  visit(sectionId);
  return ids;
}
