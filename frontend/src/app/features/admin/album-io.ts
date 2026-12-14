/**
 * Formatos de intercambio de álbumes (JSON y CSV). Funciones puras, sin acceso a Supabase.
 *
 * JSON (`format: "kromly-album"`, `version: 1`):
 *   { format, version,
 *     album:    { title, publisher, seasonYear, category, kind, description, coverUrl },
 *     sections: [ { title, sortOrder } ],
 *     stickers: [ { section, code, name, variant, imageUrl, sortOrder } ] }
 *   `section` es el título de una sección (o null/"" para «Sin sección»).
 *
 * CSV (UTF-8 con BOM, separador coma, saltos CRLF, comillas dobles RFC 4180). Cabecera exacta:
 *   type,section,code,name,variant,image_url
 *   album,,title,Liga 2024-25,,           <- metadatos: key en `code`, valor en `name`
 *   section,Equipos de Primera,1,,,       <- `code` = orden de la sección
 *   sticker,Equipos de Primera,LIG-001,Escudo 1,normal,https://…
 *   Al importar también se admite un CSV simple sin columna `type`, con las columnas
 *   section,code,name,variant,image_url (todas las filas son cromos). Se acepta `;` como separador.
 */

export const STICKER_VARIANTS: readonly { readonly id: string; readonly label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'especial', label: 'Especial' },
  { id: 'brillante', label: 'Brillante' },
  { id: 'holografica', label: 'Holográfica' },
  { id: 'dorada', label: 'Dorada' },
  { id: 'rara', label: 'Rara' }
];

export const isSpecialVariant = (variant: string | null | undefined): boolean => !!variant && variant !== 'normal';

export interface IoAlbumMeta {
  readonly title: string;
  readonly publisher: string;
  readonly seasonYear: string;
  readonly category: string;
  readonly kind: string;
  readonly description: string;
  readonly coverUrl: string;
}

export interface IoSection {
  readonly title: string;
  readonly sortOrder: number;
}

export interface IoSticker {
  /** Título de la sección o cadena vacía. */
  readonly section: string;
  readonly code: string;
  readonly name: string;
  /** `normal` si va vacío. */
  readonly variant: string;
  readonly imageUrl: string;
  readonly sortOrder: number;
}

export interface AlbumExport {
  readonly album: IoAlbumMeta;
  readonly sections: readonly IoSection[];
  readonly stickers: readonly IoSticker[];
}

export interface ParsedImport {
  /** Metadatos del álbum que traía el fichero (solo los presentes y no vacíos). */
  readonly album: Partial<IoAlbumMeta>;
  readonly sections: readonly IoSection[];
  readonly stickers: readonly IoSticker[];
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

const CSV_HEADER = ['type', 'section', 'code', 'name', 'variant', 'image_url'] as const;
const META_KEYS: readonly (keyof IoAlbumMeta)[] = ['title', 'publisher', 'seasonYear', 'category', 'kind', 'description', 'coverUrl'];
const META_CSV_KEY: Record<keyof IoAlbumMeta, string> = {
  title: 'title',
  publisher: 'publisher',
  seasonYear: 'season_year',
  category: 'category',
  kind: 'kind',
  description: 'description',
  coverUrl: 'cover_url'
};

const CSV_KEY_TO_META: Record<string, keyof IoAlbumMeta | undefined> = {
  title: 'title',
  publisher: 'publisher',
  season_year: 'seasonYear',
  category: 'category',
  kind: 'kind',
  description: 'description',
  cover_url: 'coverUrl'
};

export const MAX_IMPORT_STICKERS = 5000;

/* ---------------------------------- exportar --------------------------------- */

export function toJson(data: AlbumExport): string {
  return JSON.stringify({ format: 'kromly-album', version: 1, ...data }, null, 2);
}

function csvCell(value: string): string {
  // Neutraliza fórmulas al abrir en Excel/LibreOffice (celdas que empiezan por = + - @) salvo números como "-1".
  const safe = /^[=+@]/.test(value) || /^-(?!\d)/.test(value) ? `'${value}` : value;
  return /[",\r\n;]/.test(safe) || safe !== safe.trim() ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(data: AlbumExport): string {
  const rows: string[][] = [[...CSV_HEADER]];
  for (const key of META_KEYS) rows.push(['album', '', META_CSV_KEY[key], data.album[key], '', '']);
  for (const s of data.sections) rows.push(['section', s.title, String(s.sortOrder), '', '', '']);
  for (const s of data.stickers) rows.push(['sticker', s.section, s.code, s.name, s.variant || 'normal', s.imageUrl]);
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/* ---------------------------------- importar --------------------------------- */

/** Lector CSV RFC 4180: comillas, comillas escapadas y saltos de línea dentro de celdas. */
export function parseCsvRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (quoted) {
      if (ch === '"') {
        if (text.charAt(i + 1) === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text.charAt(i + 1) === '\n') i++;
      row.push(cell);
      cell = '';
      rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function detectDelimiter(text: string): string {
  const first = text.split(/\r?\n/, 1)[0] ?? '';
  return (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ',';
}

const norm = (t: string): string =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const unformula = (v: string): string => (/^'[=+\-@]/.test(v) ? v.slice(1) : v);

/** Detecta JSON o CSV por el primer carácter útil y devuelve el resultado normalizado. */
export function parseImport(raw: string): ParsedImport {
  const text = raw.replace(/^﻿/, '').trim();
  if (!text) return { album: {}, sections: [], stickers: [], errors: ['El contenido está vacío.'], warnings: [] };
  return text.startsWith('{') || text.startsWith('[') ? parseJson(text) : parseCsv(text);
}

function finalize(album: Partial<IoAlbumMeta>, sectionTitles: string[], explicitOrder: Map<string, number>, stickers: IoSticker[], errors: string[], warnings: string[]): ParsedImport {
  if (stickers.length > MAX_IMPORT_STICKERS) errors.push(`Hay demasiados cromos (máximo ${MAX_IMPORT_STICKERS}).`);
  const seen = new Set<string>();
  for (const s of stickers) {
    if (seen.has(s.code)) errors.push(`Código duplicado en el fichero: «${s.code}».`);
    seen.add(s.code);
  }
  // Secciones: las declaradas primero, y después las que solo aparecen en cromos, en orden de aparición.
  const ordered: string[] = [];
  for (const t of sectionTitles) if (!ordered.some((o) => norm(o) === norm(t))) ordered.push(t);
  for (const s of stickers) if (s.section && !ordered.some((o) => norm(o) === norm(s.section))) ordered.push(s.section);
  const sections = ordered.map((title, i) => ({ title, sortOrder: explicitOrder.get(norm(title)) ?? i + 1 }));
  return { album, sections, stickers, errors: [...new Set(errors)].slice(0, 20), warnings };
}

function parseCsv(text: string): ParsedImport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const rows = parseCsvRows(text, detectDelimiter(text));
  const header = (rows[0] ?? []).map((h) => norm(h).replace(/\s+/g, '_'));
  const hasType = header[0] === 'type' || header[0] === 'tipo';
  const col = (names: string[]): number => header.findIndex((h) => names.includes(h));
  const iSection = col(['section', 'seccion']);
  const iCode = col(['code', 'codigo', 'numero', 'number']);
  const iName = col(['name', 'nombre']);
  const iVariant = col(['variant', 'rareza', 'tipo_cromo']);
  const iImage = col(['image_url', 'imagen_url', 'image', 'imagen', 'foto']);
  if (iCode < 0) {
    return { album: {}, sections: [], stickers: [], errors: ['Falta la columna «code» en la cabecera del CSV.'], warnings };
  }
  const cell = (r: string[], i: number): string => (i >= 0 ? unformula((r[i] ?? '').trim()) : '');
  const album: Partial<Record<keyof IoAlbumMeta, string>> = {};
  const sectionTitles: string[] = [];
  const order = new Map<string, number>();
  const stickers: IoSticker[] = [];
  rows.slice(1).forEach((r, idx) => {
    const line = idx + 2;
    const type = hasType ? norm(cell(r, 0)) : 'sticker';
    if (type === 'album') {
      const key = CSV_KEY_TO_META[norm(cell(r, iCode))];
      const value = cell(r, iName);
      if (key && value) album[key] = value;
      return;
    }
    if (type === 'section') {
      const title = cell(r, iSection);
      if (!title) {
        errors.push(`Línea ${line}: sección sin título.`);
        return;
      }
      sectionTitles.push(title);
      const n = Number(cell(r, iCode));
      if (Number.isFinite(n) && n > 0) order.set(norm(title), Math.floor(n));
      return;
    }
    if (type !== 'sticker') {
        warnings.push(`Línea ${line}: tipo «${type}» ignorado.`);
        return;
      }
    const code = cell(r, iCode);
    if (!code) {
        errors.push(`Línea ${line}: cromo sin código.`);
        return;
      }
    stickers.push({
      section: cell(r, iSection),
      code,
      name: cell(r, iName),
      variant: norm(cell(r, iVariant)) || 'normal',
      imageUrl: cell(r, iImage),
      sortOrder: stickers.length + 1
    });
  });
  return finalize(album, sectionTitles, order, stickers, errors, warnings);
}

function parseJson(text: string): ParsedImport {
  const errors: string[] = [];
  const warnings: string[] = [];
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { album: {}, sections: [], stickers: [], errors: ['El JSON no es válido.'], warnings };
  }
  const root = (Array.isArray(value) ? { stickers: value } : value) as Record<string, unknown>;
  const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
  const album: Partial<Record<keyof IoAlbumMeta, string>> = {};
  const rawAlbum = root['album'];
  if (rawAlbum && typeof rawAlbum === 'object') {
    for (const key of META_KEYS) {
      const v = str((rawAlbum as Record<string, unknown>)[key]);
      if (v) album[key] = v;
    }
  }
  const sectionTitles: string[] = [];
  const order = new Map<string, number>();
  if (Array.isArray(root['sections'])) {
    root['sections'].forEach((s: unknown, i: number) => {
      const o = (typeof s === 'string' ? { title: s } : s) as Record<string, unknown> | null;
      const title = str(o?.['title']);
      if (!title) {
        errors.push(`Sección ${i + 1}: sin título.`);
        return;
      }
      sectionTitles.push(title);
      const n = Number(o?.['sortOrder']);
      if (Number.isFinite(n) && n > 0) order.set(norm(title), Math.floor(n));
    });
  }
  const stickers: IoSticker[] = [];
  if (!Array.isArray(root['stickers'])) errors.push('Falta la lista «stickers».');
  else {
    root['stickers'].forEach((s: unknown, i: number) => {
      const o = (s ?? {}) as Record<string, unknown>;
      const code = str(o['code']);
      if (!code) {
        errors.push(`Cromo ${i + 1}: sin código.`);
        return;
      }
      stickers.push({
        section: str(o['section']),
        code,
        name: str(o['name']),
        variant: norm(str(o['variant'])) || 'normal',
        imageUrl: str(o['imageUrl']),
        sortOrder: stickers.length + 1
      });
    });
  }
  return finalize(album, sectionTitles, order, stickers, errors, warnings);
}
