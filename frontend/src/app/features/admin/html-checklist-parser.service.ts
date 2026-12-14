import { Injectable } from '@angular/core';
import { IoAlbumMeta, IoSticker, MAX_IMPORT_STICKERS, ParsedImport } from './album-io';

/** Fichero de imagen local indexado por nombre y por «carpeta/nombre». */
export interface LocalImageIndex {
  readonly byPath: ReadonlyMap<string, File>;
  readonly byName: ReadonlyMap<string, File>;
  readonly count: number;
}

export interface PickedFiles {
  readonly html: File | null;
  readonly images: LocalImageIndex;
  /** Número de ficheros .html/.htm encontrados (por si hay varios). */
  readonly htmlCount: number;
}

export interface ChecklistSticker {
  readonly section: string;
  readonly code: string;
  readonly name: string;
  readonly variant: string;
  /** Referencias de imagen tal cual aparecen en el HTML (enlace grande primero, después `<img>`). */
  readonly refs: readonly string[];
  /** Imagen local emparejada (carpeta `*_files`), si existe. */
  readonly localFile: File | null;
}

export interface HtmlChecklist {
  readonly title: string;
  readonly seasonYear: string;
  readonly sections: readonly string[];
  readonly stickers: readonly ChecklistSticker[];
  readonly coverRefs: readonly string[];
  readonly coverFile: File | null;
  readonly warnings: readonly string[];
}

const IMG_EXT = /\.(?:jpe?g|png|webp|gif)(?:[?#]|$)/i;
const IMG_FILE = /\.(?:jpe?g|png|webp|gif)$/i;
const PLACEHOLDER_IMG = /blank|pixel|spacer|loading|placeholder|sprite|logo|icon|flag/i;
const CODE_CELL = /^#?\s*([A-Za-z]{0,6}[-_ ]?\d{1,4}[A-Za-z]{0,2})$/;
const COVER_HINT = /cover|portada|album|collection|coleccion|main/i;
const MAX_SECTION_CHARS = 120;
/** Una imagen repetida en más cromos que esto (con checklist grande) es un icono, no una foto. */
const SHARED_IMAGE_LIMIT = 3;

const normKey = (t: string): string =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const clean = (t: string | null | undefined): string => (t ?? '').replace(/\s+/g, ' ').trim();

/** Segmentos de ruta de una referencia de imagen (sin query/hash, decodificados, en minúsculas). */
function refSegments(ref: string): string[] {
  let path = ref.split('#')[0].split('?')[0].replace(/\\/g, '/');
  try {
    path = decodeURIComponent(path);
  } catch {
    /* se usa tal cual */
  }
  return path
    .split('/')
    .filter((s) => s !== '' && s !== '.' && s !== '..')
    .map((s) => s.toLowerCase());
}

/**
 * Lectura en el navegador de una página de checklist guardada («Página web, completa») y emparejamiento
 * de sus imágenes con los ficheros locales de la carpeta `*_files`. No toca la red ni Supabase.
 */
@Injectable({ providedIn: 'root' })
export class HtmlChecklistParserService {
  /** Separa el `.html` principal de las imágenes del resto de ficheros seleccionados. */
  pickFiles(list: FileList | readonly File[]): PickedFiles {
    const files = Array.from(list);
    const rel = (f: File): string => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
    const htmls = files
      .filter((f) => /\.html?$/i.test(f.name))
      .sort((a, b) => rel(a).split('/').length - rel(b).split('/').length || b.size - a.size);

    const byPath = new Map<string, File>();
    const byName = new Map<string, File>();
    let count = 0;
    for (const f of files) {
      if (!IMG_FILE.test(f.name)) continue;
      count++;
      const segs = rel(f).replace(/\\/g, '/').split('/').filter(Boolean).map((s) => s.toLowerCase());
      const name = segs[segs.length - 1];
      if (!byName.has(name)) byName.set(name, f);
      if (segs.length >= 2) {
        const key = `${segs[segs.length - 2]}/${name}`;
        if (!byPath.has(key)) byPath.set(key, f);
      }
    }
    return { html: htmls[0] ?? null, htmlCount: htmls.length, images: { byPath, byName, count } };
  }

  /** Busca el fichero local de una referencia (`carpeta_files/card_12.jpg` o solo `card_12.jpg`). */
  matchLocal(ref: string, index: LocalImageIndex): File | null {
    if (!ref || ref.startsWith('data:')) return null;
    const segs = refSegments(ref);
    if (segs.length === 0) return null;
    const name = segs[segs.length - 1];
    if (segs.length >= 2) {
      const hit = index.byPath.get(`${segs[segs.length - 2]}/${name}`);
      if (hit) return hit;
    }
    return index.byName.get(name) ?? null;
  }

  /** URLs http(s) descargables de unas referencias. Las rutas relativas se resuelven contra la URL origen. */
  remoteUrls(refs: readonly string[], sourceUrl: string): string[] {
    const out: string[] = [];
    for (const ref of refs) {
      if (!ref || ref.startsWith('data:')) continue;
      try {
        if (/^https?:\/\//i.test(ref)) out.push(new URL(ref).toString());
        else if (ref.startsWith('//')) out.push(new URL(`https:${ref}`).toString());
        else if (sourceUrl && !/_files\//i.test(ref.replace(/\\/g, '/'))) out.push(new URL(ref, sourceUrl).toString());
      } catch {
        /* referencia inválida: se ignora */
      }
    }
    return [...new Set(out)];
  }

  /** Extrae título, portada, secciones y todos los cromos (en orden) de las filas `<tr>` del HTML. */
  parse(html: string, images: LocalImageIndex): HtmlChecklist {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const warnings: string[] = [];
    const rows: { section: string; code: string; name: string; variant: string; refs: string[] }[] = [];
    const codes = new Set<string>();
    let current = '';
    let title = '';
    let duplicates = 0;

    for (const el of Array.from(doc.querySelectorAll('h1, h2, h3, h4, tr'))) {
      const tag = el.tagName;
      if (tag !== 'TR') {
        const text = clean(el.textContent);
        if (!text || text.length > MAX_SECTION_CHARS) continue;
        if (tag === 'H1') title ||= text;
        else current = text.slice(0, 160);
        continue;
      }
      if (el.querySelector('tr')) continue; // fila contenedora de una tabla anidada
      const cells = Array.from(el.children)
        .filter((c) => c.tagName === 'TD' || c.tagName === 'TH')
        .map((c) => ({ el: c, th: c.tagName === 'TH', text: clean(c.textContent) }));
      if (cells.length === 0) continue;
      const withText = cells.filter((c) => c.text);
      if (cells.every((c) => c.th)) {
        // Cabecera de columnas, o título de sección si es una sola celda con texto.
        if (cells.length === 1 && withText.length === 1 && withText[0].text.length <= MAX_SECTION_CHARS) current = withText[0].text.slice(0, 160);
        continue;
      }
      const codeIdx = cells.findIndex((c) => CODE_CELL.test(c.text));
      if (codeIdx < 0) {
        if (withText.length === 1 && withText[0].text.length <= MAX_SECTION_CHARS && !IMG_EXT.test(withText[0].text)) current = withText[0].text.slice(0, 160);
        continue;
      }
      const code = cells[codeIdx].text.replace(/^#\s*/, '').replace(/\s+/g, '').slice(0, 60);
      if (!code) continue;
      if (codes.has(code)) {
        duplicates++;
        continue;
      }
      if (rows.length >= MAX_IMPORT_STICKERS) {
        warnings.push(`Se ignoraron los cromos a partir del ${MAX_IMPORT_STICKERS} (límite de importación).`);
        break;
      }
      codes.add(code);

      const others = cells.filter((c, i) => i !== codeIdx && c.text && !/^\d+$/.test(c.text));
      const nameCell = others.find((c) => c.el.querySelector('a')) ?? others[0];
      const extra = others.filter((c) => c !== nameCell).map((c) => c.text).join(' ');
      const alt = clean(el.querySelector('img')?.getAttribute('alt'));
      rows.push({
        section: current,
        code,
        name: (nameCell?.text || alt || `Cromo ${code}`).slice(0, 200),
        variant: this.variantFromText(`${extra} ${el.getAttribute('class') ?? ''}`),
        refs: this.imageRefs(el)
      });
    }

    if (rows.length === 0) {
      return { title: this.pageTitle(doc, title), seasonYear: '', sections: [], stickers: [], coverRefs: [], coverFile: null, warnings: ['No se encontró ninguna tabla de cromos en el HTML.'] };
    }
    if (duplicates > 0) warnings.push(`${duplicates} filas con código repetido se han ignorado.`);

    // Una imagen compartida por muchos cromos es un icono/escudo común: no es la foto del cromo.
    if (rows.length > 10) {
      const uses = new Map<string, number>();
      for (const r of rows) for (const ref of new Set(r.refs)) uses.set(ref, (uses.get(ref) ?? 0) + 1);
      for (const r of rows) r.refs = r.refs.filter((ref) => (uses.get(ref) ?? 0) <= SHARED_IMAGE_LIMIT);
    }

    const stickers: ChecklistSticker[] = rows.map((r) => ({
      ...r,
      localFile: r.refs.map((ref) => this.matchLocal(ref, images)).find((f): f is File => f !== null) ?? null
    }));
    const sections = [...new Map(stickers.filter((s) => s.section).map((s): [string, string] => [normKey(s.section), s.section])).values()];

    // Portada: og:image / twitter:image primero; después imágenes con pista de portada que no sean de cromos.
    const used = new Set(rows.flatMap((r) => r.refs));
    const coverRefs: string[] = [];
    for (const sel of ['meta[property="og:image"]', 'meta[name="og:image"]', 'meta[name="twitter:image"]', 'meta[property="twitter:image"]']) {
      const v = doc.querySelector(sel)?.getAttribute('content')?.trim();
      if (v) coverRefs.push(v);
    }
    for (const img of Array.from(doc.querySelectorAll('img'))) {
      const src = img.getAttribute('data-src') || img.getAttribute('src') || '';
      const hint = `${img.className} ${img.id} ${img.getAttribute('alt') ?? ''} ${src}`;
      if (src && COVER_HINT.test(hint) && !used.has(src) && !PLACEHOLDER_IMG.test(src)) coverRefs.push(src);
    }
    const covers = [...new Set(coverRefs)].slice(0, 6);
    const coverFile = covers.map((ref) => this.matchLocal(ref, images)).find((f): f is File => f !== null) ?? null;

    const finalTitle = this.pageTitle(doc, title);
    return {
      title: finalTitle,
      seasonYear: finalTitle.match(/\b(20\d{2}|19\d{2})(?:\s*[-/–]\s*(\d{2,4}))?\b/)?.[0].replace(/\s+/g, '').replace('/', '-') ?? '',
      sections,
      stickers,
      coverRefs: covers,
      coverFile,
      warnings
    };
  }

  /** Convierte la checklist en el formato común de importación (con las URLs de imagen ya resueltas por código). */
  toParsedImport(cl: HtmlChecklist, album: Partial<IoAlbumMeta>, imageUrls: ReadonlyMap<string, string>, useSections: boolean): ParsedImport {
    const sections = useSections ? cl.sections.map((title, i) => ({ title, sortOrder: i + 1 })) : [];
    const stickers: IoSticker[] = cl.stickers.map((s, i) => ({
      section: useSections ? s.section : '',
      code: s.code,
      name: s.name,
      variant: s.variant,
      imageUrl: imageUrls.get(s.code) ?? '',
      sortOrder: i + 1
    }));
    return { album, sections, stickers, errors: [], warnings: [...cl.warnings] };
  }

  private pageTitle(doc: Document, h1: string): string {
    const og = doc.querySelector('meta[property="og:title"], meta[name="og:title"]')?.getAttribute('content');
    return clean(h1 || og || doc.querySelector('title')?.textContent).slice(0, 160);
  }

  /** Enlaces a foto grande (`<a href=…jpg>`) primero; después el `<img>` de cada fila. */
  private imageRefs(row: Element): string[] {
    const out: string[] = [];
    for (const a of Array.from(row.querySelectorAll('a[href]'))) {
      const href = (a.getAttribute('href') ?? '').trim();
      if (IMG_EXT.test(href)) out.push(href);
    }
    for (const img of Array.from(row.querySelectorAll('img'))) {
      const srcset = (img.getAttribute('srcset') ?? '').split(',')[0]?.trim().split(/\s+/)[0] ?? '';
      for (const src of [img.getAttribute('data-src'), img.getAttribute('data-original'), img.getAttribute('data-lazy-src'), img.getAttribute('src'), srcset]) {
        const v = (src ?? '').trim();
        if (v && !v.startsWith('data:') && !PLACEHOLDER_IMG.test(v)) {
          out.push(v);
          break;
        }
      }
    }
    return [...new Set(out)];
  }

  private variantFromText(text: string): string {
    const t = normKey(text);
    if (/holo/.test(t)) return 'holografica';
    if (/dorad|golden|\bgold\b|\boro\b/.test(t)) return 'dorada';
    if (/brillant|shiny|\bfoil\b|glitter|metaliz/.test(t)) return 'brillante';
    if (/\brar[ao]s?\b|\brare\b/.test(t)) return 'rara';
    if (/especial|special|limited|limitad|paralel|parallel|edicion/.test(t)) return 'especial';
    return 'normal';
  }
}
