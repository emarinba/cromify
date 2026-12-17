import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { AlbumContent, Sticker, sectionPath } from './stickers';

export type ExportList = 'missing' | 'duplicates';
type Grouping = 'none' | 'section' | 'range';

interface Entry {
  readonly sticker: Sticker;
  /** Posición (1-based) en el orden del álbum. */
  readonly position: number;
  readonly extra: number;
}

interface Group {
  readonly label: string | null;
  readonly entries: readonly Entry[];
}

interface Line {
  readonly label: string | null;
  readonly items: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Ventana de listados: Faltantes y Repetidos, con agrupaciones y copiado al portapapeles. */
@Component({
  selector: 'app-list-export-modal',
  standalone: true,
  host: {
    '(document:keydown.escape)': 'close()'
  },
  template: `
    <div class="backdrop" (click)="onBackdrop($event)">
      <div
        #dialog
        class="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
        tabindex="-1"
        (keydown)="trapFocus($event)"
      >
        <header class="top">
          <h2 id="export-title">Listados de {{ albumTitle() }}</h2>
          <button #closeButton type="button" class="close" aria-label="Cerrar" (click)="close()">
            <span aria-hidden="true">✕</span>
          </button>
        </header>

        <div class="tabs" role="tablist" aria-label="Qué lista">
          <button type="button" role="tab" class="tab" id="tab-missing" [attr.aria-selected]="list() === 'missing'" (click)="list.set('missing')">
            Faltantes <span class="tab-count">{{ missingEntries().length }}</span>
          </button>
          <button type="button" role="tab" class="tab" id="tab-duplicates" [attr.aria-selected]="list() === 'duplicates'" (click)="list.set('duplicates')">
            Repetidos <span class="tab-count">{{ duplicateEntries().length }}</span>
          </button>
        </div>

        <div class="options" role="tabpanel" [attr.aria-labelledby]="list() === 'missing' ? 'tab-missing' : 'tab-duplicates'">
          <div class="field">
            <span id="group-label">Agrupar</span>
            <div class="seg" role="radiogroup" aria-labelledby="group-label">
              <button type="button" role="radio" class="seg-opt" [attr.aria-checked]="grouping() === 'none'" (click)="grouping.set('none')">Sin agrupar</button>
              <button type="button" role="radio" class="seg-opt" [attr.aria-checked]="grouping() === 'section'" (click)="grouping.set('section')">Por sección</button>
              <button type="button" role="radio" class="seg-opt" [attr.aria-checked]="grouping() === 'range'" (click)="grouping.set('range')">{{ typeAttribute() ? 'Por tipo' : 'Por rango' }}</button>
            </div>
          </div>

          @if (list() === 'duplicates') {
            <label class="check">
              <input type="checkbox" [checked]="showQuantity()" (change)="showQuantity.set($any($event.target).checked)" />
              <span>Mostrar cantidad (x2)</span>
            </label>
          } @else {
            <label class="check">
              <input type="checkbox" [checked]="includeSwapped()" (change)="includeSwapped.set($any($event.target).checked)" />
              <span>Incluir cambiados (por recibir)</span>
            </label>
          }
        </div>

        @if (swappedCount() > 0) {
          <!-- Se reserva siempre el hueco para que el diálogo no cambie de altura al alternar pestañas. -->
          <p class="hint">
            @if (list() === 'missing') {
              @if (includeSwapped()) {
                Incluye {{ swappedCount() }} {{ swappedCount() === 1 ? 'cromo cambiado' : 'cromos cambiados' }} que aún no has recibido.
              } @else {
                Sin los {{ swappedCount() }} {{ swappedCount() === 1 ? 'cromo cambiado' : 'cromos cambiados' }} que ya vas a recibir.
              }
            }
          </p>
        }

        <div id="export-preview" class="preview" role="region" tabindex="0" aria-label="Vista previa de la lista">
          <p class="line">{{ preview().heading }}</p>
          @if (preview().empty; as emptyText) {
            <p class="line gap">{{ emptyText }}</p>
          } @else {
            @for (line of preview().lines; track $index) {
              <p class="line" [class.gap]="$first">
                @if (line.label !== null) {
                  <strong>{{ line.label }}:</strong>
                }
                {{ line.items }}
              </p>
            }
          }
        </div>

        <footer class="bottom">
          <button type="button" class="copy" (click)="copy()">
            {{ copied() ? '✓ Copiado' : 'Copiar al portapapeles' }}
          </button>
          <p class="kr-visually-hidden" role="status" aria-live="polite">{{ copied() ? 'Copiado al portapapeles' : '' }}</p>
          @if (copyFailed()) {
            <p class="fail" role="alert">No se ha podido copiar. Selecciona el texto de la vista previa y cópialo a mano.</p>
          }
        </footer>
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        display: contents;
      }

      .backdrop {
        position: fixed;
        inset: 0;
        z-index: 100;
        display: flex;
        align-items: flex-end;
        justify-content: center;
        background: rgba(15, 27, 51, 0.55);
      }

      .dialog {
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: var(--kr-space-3, 0.75rem);
        width: min(38rem, calc(100vw - 1.5rem));
        max-width: 100%;
        max-height: 92vh;
        padding: 0 var(--kr-space-4, 1rem) var(--kr-space-4, 1rem);
        overflow-y: auto;
        color: var(--kr-ink, #0f1b33);
        background: var(--kr-surface, #fff);
        border-radius: 1.5rem 1.5rem 0 0;
      }

      @media (min-width: 40rem) {
        .backdrop {
          align-items: center;
        }

        .dialog {
          border-radius: 1.5rem;
        }
      }

      .top {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: var(--kr-space-3, 0.75rem);
        position: sticky;
        top: 0;
        z-index: 2;
        padding-block: var(--kr-space-4, 1rem) var(--kr-space-2, 0.5rem);
        background: var(--kr-surface, #fff);
      }

      h2 {
        min-width: 0;
        overflow-wrap: anywhere;
        margin: 0;
        font-size: 1.125rem;
        line-height: 1.4;
      }

      .close {
        flex: none;
        width: 2.75rem;
        height: 2.75rem;
        font: inherit;
        color: inherit;
        cursor: pointer;
        background: none;
        border: 1px solid var(--kr-line-strong, #7c8aa6);
        border-radius: 50%;
      }

      .tabs {
        display: flex;
        border-block-end: 1px solid var(--kr-line, #e3e8f2);
      }

      .tab {
        flex: 1;
        min-height: 2.75rem;
        padding: 0 var(--kr-space-3, 0.75rem);
        margin-block-end: -1px;
        font: inherit;
        font-weight: 500;
        color: var(--kr-muted, #51607d);
        cursor: pointer;
        background: none;
        border: 0;
        border-block-end: 3px solid transparent;
        border-radius: 0.5rem 0.5rem 0 0;
      }

      .tab[aria-selected='true'] {
        font-weight: 700;
        color: #1e3a8a;
        background: rgba(30, 58, 138, 0.08);
        border-block-end-color: #1e3a8a;
      }

      .tab-count {
        display: inline-block;
        min-width: 1.5rem;
        padding: 0 0.375rem;
        font-size: 0.8125rem;
        text-align: center;
        background: rgba(30, 58, 138, 0.1);
        border-radius: 999px;
      }

      .seg {
        display: flex;
        flex-wrap: wrap;
        gap: 0.375rem;
      }

      .seg-opt {
        flex: 1 1 auto;
        min-height: 2.5rem;
        padding: 0 0.75rem;
        font: inherit;
        font-size: 0.875rem;
        color: inherit;
        white-space: nowrap;
        cursor: pointer;
        background: var(--kr-surface, #fff);
        border: 1px solid var(--kr-line-strong, #7c8aa6);
        border-radius: 999px;
      }

      .seg-opt[aria-checked='true'] {
        font-weight: 700;
        color: #fff;
        background: #1e3a8a;
        border-color: #1e3a8a;
      }

      .options {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: var(--kr-space-3, 0.75rem) var(--kr-space-4, 1rem);
      }

      .field {
        display: flex;
        flex: 1 1 14rem;
        flex-direction: column;
        gap: 0.25rem;
        font-size: 0.8125rem;
        color: var(--kr-muted, #51607d);
      }

      .check {
        display: flex;
        gap: var(--kr-space-2, 0.5rem);
        align-items: center;
        min-height: 2.75rem;
        font-size: 0.9375rem;
      }

      .check input {
        width: 1.25rem;
        height: 1.25rem;
      }

      .hint {
        min-height: 2.5rem;
        margin: 0;
        font-size: 0.8125rem;
        color: var(--kr-muted, #51607d);
      }

      .preview {
        flex: none;
        height: 10.5rem;
        margin: 0;
        padding: var(--kr-space-3, 0.75rem);
        overflow: auto;
        font: inherit;
        font-size: 0.8125rem;
        line-height: 1.5;
        overflow-wrap: anywhere;
        background: var(--kr-bg, #f5f7fb);
        border: 1px solid var(--kr-line, #e3e8f2);
        border-radius: 0.75rem;
      }

      @media (min-width: 48rem) {
        .preview {
          height: 13.5rem;
          font-size: 0.875rem;
        }
      }

      .preview .line {
        margin: 0;
      }

      .preview .line.gap {
        margin-block-start: 1em;
      }

      /* Móvil: hoja casi a pantalla completa; cabecera y pie fijos y la vista previa con las listas ocupa y recorre el espacio libre. */
      @media (max-width: 47.99rem) {
        .dialog {
          width: calc(100% - 1rem);
          height: 90dvh;
          max-height: 90dvh;
          margin-block-end: 0.5rem;
          padding: 0 var(--kr-space-3, 0.75rem) var(--kr-space-3, 0.75rem);
          border-radius: 1.5rem;
        }

        .preview {
          flex: 1 1 0;
          min-height: 7rem;
          height: auto;
          padding: var(--kr-space-2, 0.5rem);
        }

        .top,
        .bottom {
          flex: none;
        }
      }

      .bottom {
        display: flex;
        flex-direction: column;
        gap: var(--kr-space-2, 0.5rem);
      }

      .copy {
        min-height: 2.75rem;
        padding: 0 var(--kr-space-4, 1rem);
        font: inherit;
        font-weight: 600;
        color: #fff;
        cursor: pointer;
        background: var(--kr-blue-600, #1d4fd7);
        border: 0;
        border-radius: 0.75rem;
      }

      .copy:hover {
        background: var(--kr-blue-700, #1740b8);
      }

      .fail {
        margin: 0;
        font-size: 0.8125rem;
        color: var(--kr-red-700, #c02626);
      }

      button:focus-visible,
      input:focus-visible,
      .preview:focus-visible {
        outline: 3px solid var(--kr-blue-600, #1d4fd7);
        outline-offset: 2px;
      }
    `
  ]
})
export class ListExportModalComponent {
  readonly albumTitle = input.required<string>();
  readonly content = input.required<AlbumContent>();
  readonly ownedIds = input.required<ReadonlySet<string>>();
  readonly obtainedIds = input.required<ReadonlySet<string>>();
  readonly extras = input.required<ReadonlyMap<string, number>>();
  /** Lista que se muestra al abrir. */
  readonly initialList = input<ExportList>('missing');

  readonly closed = output<void>();

  protected readonly list = linkedSignal<ExportList>(() => this.initialList());
  protected readonly grouping = signal<Grouping>('none');
  protected readonly showQuantity = signal(true);
  protected readonly includeSwapped = signal(false);
  protected readonly copied = signal(false);
  protected readonly copyFailed = signal(false);

  private readonly document = inject(DOCUMENT);
  private readonly dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');
  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');
  private copiedTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    const opener = this.document.activeElement instanceof HTMLElement ? this.document.activeElement : null;
    const body = this.document.body;
    const previousOverflow = body.style.overflow;
    body.style.overflow = 'hidden';

    afterNextRender(() => {
      this.closeButton()?.nativeElement.focus();
    });

    inject(DestroyRef).onDestroy(() => {
      body.style.overflow = previousOverflow;
      if (this.copiedTimer !== undefined) clearTimeout(this.copiedTimer);
      opener?.focus();
    });
  }

  /** Todos los cromos en el orden del álbum, con su posición y repetidos. */
  private readonly all = computed<readonly Entry[]>(() => {
    const extras = this.extras();
    return this.content().stickers.map((sticker, index) => ({
      sticker,
      position: index + 1,
      extra: extras.get(sticker.id) ?? 0
    }));
  });

  protected readonly swappedCount = computed(() => {
    const owned = this.ownedIds();
    const obtained = this.obtainedIds();
    return this.all().filter((entry) => !owned.has(entry.sticker.id) && obtained.has(entry.sticker.id)).length;
  });

  protected readonly missingEntries = computed(() => {
    const owned = this.ownedIds();
    const obtained = this.obtainedIds();
    const withSwapped = this.includeSwapped();
    return this.all().filter(
      (entry) => !owned.has(entry.sticker.id) && (withSwapped || !obtained.has(entry.sticker.id))
    );
  });

  protected readonly duplicateEntries = computed(() => this.all().filter((entry) => entry.extra >= 1));

  /** Propiedad que distingue tipos o variantes (la primera con 2 o más valores), si existe. */
  protected readonly typeAttribute = computed<string | null>(() => {
    const found = new Map<string, Set<string>>();
    for (const { sticker } of this.all()) {
      for (const [name, value] of Object.entries(sticker.attributes ?? {})) {
        const values = found.get(name) ?? new Set<string>();
        values.add(value);
        found.set(name, values);
      }
    }
    for (const [name, values] of found) if (values.size >= 2) return name;
    return null;
  });

  private label(entry: Entry): string {
    const code = entry.sticker.visibleCode ?? entry.sticker.title;
    return this.list() === 'duplicates' && this.showQuantity() ? `${code} (x${entry.extra})` : code;
  }

  private groups(entries: readonly Entry[]): readonly Group[] {
    const mode = this.grouping();
    if (mode === 'none') return [{ label: null, entries }];

    const buckets = new Map<string, Entry[]>();
    const add = (key: string, entry: Entry): void => {
      const bucket = buckets.get(key) ?? [];
      bucket.push(entry);
      buckets.set(key, bucket);
    };

    if (mode === 'section') {
      const content = this.content();
      for (const entry of entries) {
        const path = sectionPath(content, entry.sticker.parentId);
        add(path.length > 0 ? path.map((section) => section.title).join(' › ') : 'Cromos generales', entry);
      }
      return [...buckets].map(([label, items]) => ({ label, entries: items }));
    }

    const attribute = this.typeAttribute();
    if (attribute) {
      for (const entry of entries) add(entry.sticker.attributes?.[attribute] ?? 'Sin tipo', entry);
      return [...buckets].sort(([a], [b]) => a.localeCompare(b, 'es')).map(([label, items]) => ({ label, entries: items }));
    }

    // Tramos numéricos: por código si todos son numéricos; si no, por posición en el álbum.
    const total = this.all().length;
    const numeric = this.all().every((entry) => /^\d+$/.test(entry.sticker.visibleCode ?? ''));
    const size = total > 200 ? 100 : total > 60 ? 50 : 10;
    const numberOf = (entry: Entry): number => (numeric ? Number(entry.sticker.visibleCode) : entry.position);
    for (const entry of entries) {
      const start = Math.floor((numberOf(entry) - 1) / size) * size + 1;
      add(`${start}–${start + size - 1}`, entry);
    }
    return [...buckets].map(([label, items]) => ({ label, entries: items }));
  }

  /** Contenido estructurado de la lista: sirve para la vista previa y para los dos formatos de copiado. */
  protected readonly preview = computed(() => {
    const isMissing = this.list() === 'missing';
    const entries = isMissing ? this.missingEntries() : this.duplicateEntries();
    const heading = `${isMissing ? 'Me faltan' : 'Repetidos'} de «${this.albumTitle()}» (${entries.length})`;
    if (entries.length === 0) {
      return { heading, empty: isMissing ? 'No te falta ningún cromo.' : 'No tienes cromos repetidos.', lines: [] as readonly Line[] };
    }
    const lines: readonly Line[] = this.groups(entries).map((group) => ({
      label: group.label,
      items: group.entries.map((entry) => this.label(entry)).join(', ')
    }));
    return { heading, empty: null, lines };
  });

  /** Texto plano (Bloc de notas, WhatsApp, Messenger…): sin asteriscos ni cambios de mayúsculas, un `\n` por línea. */
  protected readonly text = computed(() => {
    const { heading, empty, lines } = this.preview();
    if (empty !== null) return `${heading}\n\n${empty}`;
    const body = lines.map((line) => (line.label === null ? line.items : `${line.label}: ${line.items}`));
    return `${heading}\n\n${body.join('\n')}`;
  });

  /** HTML (OneNote, Word, Docs, correo…): documento completo con un párrafo por línea y cabeceras en `<strong>`; todo escapado. */
  private html(): string {
    const { heading, empty, lines } = this.preview();
    const p = (inner: string, gap = false): string => `<p style="margin:${gap ? '0 0 12px' : '0 0 4px'} 0;">${inner}</p>`;
    const body =
      empty !== null
        ? [p(escapeHtml(empty))]
        : lines.map((line) =>
            p(line.label === null ? escapeHtml(line.items) : `<strong>${escapeHtml(line.label)}:</strong> ${escapeHtml(line.items)}`)
          );
    return `<html><body><!--StartFragment-->${p(escapeHtml(heading), true)}${body.join('')}<!--EndFragment--></body></html>`;
  }

  protected async copy(): Promise<void> {
    const plain = this.text();
    this.copyFailed.set(false);
    let ok = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        if (typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
          try {
            await navigator.clipboard.write([
              new ClipboardItem({
                'text/plain': new Blob([plain], { type: 'text/plain' }),
                'text/html': new Blob([this.html()], { type: 'text/html' })
              })
            ]);
            ok = true;
          } catch {
            ok = false;
          }
        }
        if (!ok && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(plain);
          ok = true;
        }
      }
    } catch {
      ok = false;
    }
    if (!ok) ok = this.legacyCopy(plain);
    if (!ok) {
      this.copyFailed.set(true);
      return;
    }
    this.copied.set(true);
    if (this.copiedTimer !== undefined) clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => this.copied.set(false), 2000);
  }

  /** Alternativa para contextos sin Clipboard API (p. ej. sin HTTPS). */
  private legacyCopy(value: string): boolean {
    const area = this.document.createElement('textarea');
    // `pre` evita que el navegador colapse los saltos de línea en espacios al copiar.
    area.style.whiteSpace = 'pre';
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    this.document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, value.length);
    try {
      return this.document.execCommand('copy');
    } catch {
      return false;
    } finally {
      area.remove();
    }
  }

  close(): void {
    this.closed.emit();
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.close();
  }

  /** Mantiene el foco dentro del diálogo mientras está abierto. */
  protected trapFocus(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const root = this.dialog().nativeElement;
    const focusable = Array.from(
      root.querySelectorAll<HTMLElement>('button:not([disabled]), select, input, [tabindex="0"]')
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = this.document.activeElement;
    if (event.shiftKey && (active === first || active === root)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
