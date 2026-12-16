/**
 * Segmentación estructural de checklists pegadas como texto. Funciones puras y AGNÓSTICAS a la temática
 * (fútbol, Pokémon, series, películas, anime…): la sección la manda siempre el encabezado del texto original;
 * nunca se reagrupa por conocimiento externo.
 *
 * Encabezados reconocidos:
 *   - con contador:  `Comunes 0/65`, `Raras (24 cartas)`, `Promos - 6 cromos`
 *   - sin contador:  una línea de título (sin código de cromo) seguida de elementos con código
 * Un encabezado con contador sin ningún cromo debajo es un índice/menú y se ignora.
 */

export interface TextCard {
  readonly code: string;
  readonly name: string;
}

export interface TextBlock {
  readonly title: string;
  /** Total que declara el encabezado (`0/65` → 65), si lo hay. */
  readonly declared: number | null;
  readonly cards: TextCard[];
  /** Líneas del bloque que no se han podido interpretar (candidatas a la IA o a revisión manual). */
  readonly unparsed: string[];
}

export interface TextParseResult {
  readonly blocks: TextBlock[];
  /** Encabezados de índice o menú descartados (sin cromos debajo). */
  readonly ignoredHeaders: string[];
  /** Líneas con cromos que aparecen antes de cualquier encabezado. */
  readonly orphanLines: string[];
}

/** Estados de seguimiento web que no forman parte del cromo. */
const STATUS_WORDS = '(?:falta|faltan|tengo|tengo\\s+repe|repes?|repetid[oa]s?|repe|owned|missing|have|need|dup(?:licate)?s?|swap|spare)';
const STATUS_TRAIL = new RegExp(`(?:\\s+|\\s*[-–—|·:]\\s*)${STATUS_WORDS}(?:\\s*(?:x|×)?\\s*\\d+)?\\s*$`, 'i');
const STATUS_LEAD = new RegExp(`^${STATUS_WORDS}(?:\\s*(?:x|×)?\\s*\\d+)?\\s*[-–—|·:]?\\s+`, 'i');
const STATUS_ONLY = new RegExp(`^${STATUS_WORDS}$`, 'i');
const DECORATION = /[★☆✓✔✗✘☐☑□■●○•▪▫♦◆]/g;

/** Código real: `1`, `25BIS`, `001/165`, `TG01`, `LE1`, `P1`, `SV-123`. */
const CODE = '[A-Za-z]{0,5}-?\\d{1,4}(?:\\/\\d{1,4})?[A-Za-z]{0,4}';
const ITEM_LEAD = new RegExp(`^(?:n[º°o]\\.?\\s*|#\\s*)?(${CODE})(?=$|\\s|[.:)\\-–—])\\s*[-–—:.)]*\\s*(.*)$`, 'i');
const ITEM_TRAIL = /^(.*\S)\s+((?:[A-Za-z]{1,5}-?)?\d{1,4}\/\d{1,4})$/;
const COUNT_WORDS = '(?:cartas?|cromos?|cards?|stickers?|pegatinas?|items?|elementos?)';
const HEADER_SLASH = /^(.*?[^\d\s\/(\[])\s*[-–—:|]?\s*[(\[]?\s*(\d{1,4})\s*\/\s*(\d{1,4})\s*[)\]]?$/;
const HEADER_WORD = new RegExp(`^(.*?[^\\d\\s(\\[])\\s*[-–—:|]?\\s*[(\\[]\\s*(?:x\\s*)?(\\d{1,4})\\s*${COUNT_WORDS}?\\s*[)\\]]$`, 'i');
const HEADER_WORD_BARE = new RegExp(`^(.*?[^\\d\\s(\\[])\\s*[-–—:|]?\\s*(\\d{1,4})\\s*${COUNT_WORDS}$`, 'i');
const MAX_TITLE = 120;

/** Quita decoración y estados de seguimiento sin tocar el identificador del cromo. */
export function cleanLine(raw: string): string {
  let t = raw.replace(DECORATION, ' ').replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 3; i++) {
    const before = t;
    t = t.replace(STATUS_LEAD, '').replace(STATUS_TRAIL, '').trim();
    if (t === before) break;
  }
  return STATUS_ONLY.test(t) ? '' : t;
}

interface HeaderInfo {
  readonly title: string;
  readonly declared: number;
}

function counterHeader(line: string): (HeaderInfo & { readonly slash: boolean }) | null {
  const slash = HEADER_SLASH.exec(line);
  if (slash) return { title: slash[1].trim(), declared: Number(slash[3]), slash: true };
  const word = HEADER_WORD.exec(line) ?? HEADER_WORD_BARE.exec(line);
  if (word) return { title: word[1].trim(), declared: Number(word[2]), slash: false };
  return null;
}

/** Cromo con el código al inicio (`12 Nombre`, `TG01 Nombre`). */
function leadItem(line: string): TextCard | null {
  const m = ITEM_LEAD.exec(line);
  return m ? { code: m[1].toUpperCase(), name: m[2].trim() } : null;
}

/** Cromo con el código al final (`Pikachu 025/165`). */
function trailItem(line: string): TextCard | null {
  const m = ITEM_TRAIL.exec(line);
  return m ? { code: m[2].toUpperCase(), name: m[1].trim() } : null;
}

const item = (line: string): TextCard | null => leadItem(line) ?? trailItem(line);

const isTitleLike = (line: string): boolean => line.length > 0 && line.length <= MAX_TITLE && !/^[\d\W]+$/.test(line);

export function parseChecklistText(text: string): TextParseResult {
  const lines = text
    .split(/\r?\n/)
    .map(cleanLine)
    .filter((l) => l !== '');

  const blocks: TextBlock[] = [];
  const ignoredHeaders: string[] = [];
  const orphanLines: string[] = [];
  let current: TextBlock | null = null;
  let trailStyle = false; // el bloque actual lista cromos como «Nombre 025/165»
  let nameOnNextLine = false; // el bloque actual escribe «código» y, en la línea siguiente, el nombre

  const close = (): void => {
    if (current && current.cards.length === 0 && current.unparsed.length === 0) {
      // Encabezado con contador y nada debajo: índice o menú.
      ignoredHeaders.push(current.title);
      blocks.pop();
    }
    current = null;
  };
  const open = (title: string, declared: number | null): void => {
    close();
    const block: TextBlock = { title, declared, cards: [], unparsed: [] };
    current = block;
    blocks.push(block);
    trailStyle = false;
    nameOnNextLine = false;
  };

  /** ¿La línea con contador `n/m` es un encabezado (índice) y no un cromo `Nombre 025/165`? */
  const slashIsHeader = (i: number): boolean => {
    if (trailStyle) return false;
    const next = lines[i + 1];
    if (next === undefined) return true;
    if (leadItem(next)) return true;
    const nextHeader = counterHeader(next);
    const here = counterHeader(lines[i]);
    if (nextHeader?.slash && here) return nextHeader.declared !== here.declared;
    return true;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const header = counterHeader(line);
    if (header && isTitleLike(header.title) && (!header.slash || slashIsHeader(i))) {
      open(header.title, header.declared);
      continue;
    }

    const card = item(line);
    if (card) {
      if (!current) {
        orphanLines.push(line);
        continue;
      }
      const block = current as TextBlock;
      if (!leadItem(line)) trailStyle = true;
      block.cards.push(card);
      continue;
    }

    // Línea de texto sin código.
    if (current) {
      const block = current as TextBlock;
      const last = block.cards[block.cards.length - 1];
      const awaiting = last !== undefined && last.name === '';
      const canBeName = nameOnNextLine || !block.cards.some((c) => c.name !== '');
      if (awaiting && canBeName) {
        block.cards[block.cards.length - 1] = { code: last.code, name: line };
        nameOnNextLine = true;
        continue;
      }
    }
    const nextIsItem = i + 1 < lines.length && item(lines[i + 1]) !== null && counterHeader(lines[i + 1]) === null;
    if (isTitleLike(line) && (nextIsItem || !current)) {
      open(line, null);
      continue;
    }
    if (current) (current as TextBlock).unparsed.push(line);
    else orphanLines.push(line);
  }
  close();
  return { blocks, ignoredHeaders, orphanLines };
}
