import { Component, ElementRef, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { AlbumContent, Sticker } from '../catalog/stickers';
import { copyText } from './copy-text';

interface Hit {
  readonly label: string;
  readonly extras: number;
}

/** Clave comparable de un número: «012» y «12» coinciden; los códigos con letras no distinguen mayúsculas. */
const keyOf = (code: string): string => {
  const clean = code.trim().replace(/^#/, '');
  return /^\d+$/.test(clean) ? String(Number(clean)) : clean.toLowerCase();
};

/** Cruce rápido: escribe números (separados por comas o espacios) y mira cuáles repite, necesita o ya tiene la persona. */
@Component({
  selector: 'app-check-numbers-modal',
  standalone: true,
  host: { '(document:keydown.escape)': 'close()' },
  template: `
    <div class="backdrop" (click)="onBackdrop($event)">
      <div #dialog class="dialog" role="dialog" aria-modal="true" aria-labelledby="check-title" tabindex="-1" (keydown)="trapFocus($event)">
        <header class="top">
          <h2 id="check-title">Comprobar números</h2>
          <button type="button" class="close" aria-label="Cerrar" (click)="close()"><span aria-hidden="true">✕</span></button>
        </header>

        <label class="field">
          <span>Escribe los números que quieres cruzar con «{{ albumTitle() }}»</span>
          <textarea #box rows="2" placeholder="Ej: 12, 45, 89, 104" [value]="text()" (input)="text.set($any($event.target).value)"></textarea>
        </label>

        @if (total() === 0) {
          <p class="note">Separa los números con comas o espacios. El resultado aparece al escribir.</p>
        } @else {
          <div class="results" aria-live="polite">
            @if (result().duplicates.length > 0) {
              <section class="res res--dup">
                <h3>Repetidos disponibles <span class="n">{{ result().duplicates.length }}</span></h3>
                <p class="hint">Ideal para pedírselos en un intercambio.</p>
                <ul class="chips">
                  @for (hit of result().duplicates; track hit.label) {
                    <li>{{ hit.label }}@if (hit.extras > 1) { <b> +{{ hit.extras }}</b> }</li>
                  }
                </ul>
              </section>
            }
            @if (result().missing.length > 0) {
              <section class="res res--miss">
                <h3>Le faltan <span class="n">{{ result().missing.length }}</span></h3>
                <p class="hint">Ideal para ofrecérselos en un intercambio.</p>
                <ul class="chips">
                  @for (hit of result().missing; track hit.label) {
                    <li>{{ hit.label }}</li>
                  }
                </ul>
              </section>
            }
            @if (result().owned.length > 0) {
              <section class="res res--own">
                <h3>Ya los tiene <span class="n">{{ result().owned.length }}</span></h3>
                <ul class="chips">
                  @for (hit of result().owned; track hit.label) {
                    <li>{{ hit.label }}</li>
                  }
                </ul>
              </section>
            }
            @if (result().traded.length > 0) {
              <section class="res res--trade">
                <h3>Cambiados <span class="n">{{ result().traded.length }}</span></h3>
                <p class="hint">Ya los ha conseguido en un cambio y están pendientes de recibir.</p>
                <ul class="chips">
                  @for (hit of result().traded; track hit.label) {
                    <li>{{ hit.label }}</li>
                  }
                </ul>
              </section>
            }
            @if (result().unknown.length > 0) {
              <section class="res res--none">
                <h3>No pertenecen al álbum <span class="n">{{ result().unknown.length }}</span></h3>
                <ul class="chips">
                  @for (label of result().unknown; track label) {
                    <li>{{ label }}</li>
                  }
                </ul>
              </section>
            }
          </div>

          <div class="actions">
            <button type="button" class="kr-btn kr-btn--primary" [disabled]="summary() === ''" (click)="copy()">
              {{ copied() ? '¡Copiado!' : 'Copiar repetidos y faltas' }}
            </button>
          </div>
          @if (copyFailed()) {
            <p class="error" role="alert">No hemos podido copiar el resultado.</p>
          }
        }
      </div>
    </div>
  `,
  styles: [
    `
      :host { display: contents; }
      .backdrop { position: fixed; inset: 0; z-index: 100; display: flex; align-items: flex-end; justify-content: center; background: rgba(15, 27, 51, 0.55); }
      .dialog { box-sizing: border-box; display: flex; flex-direction: column; gap: var(--kr-space-3, 0.75rem); width: min(36rem, calc(100vw - 1.5rem)); max-width: 100%; max-height: 92vh; padding: 0 var(--kr-space-4, 1rem) var(--kr-space-4, 1rem); overflow-y: auto; color: var(--kr-ink, #0f1b33); background: var(--kr-surface, #fff); border-radius: 1.5rem 1.5rem 0 0; }
      @media (min-width: 40rem) { .backdrop { align-items: center; } .dialog { border-radius: 1.5rem; } }
      .top { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--kr-space-3, 0.75rem); position: sticky; top: 0; z-index: 2; padding-block: var(--kr-space-4, 1rem) var(--kr-space-2, 0.5rem); background: var(--kr-surface, #fff); }
      h2 { margin: 0; font-size: 1.125rem; line-height: 1.4; }
      .close { flex: none; width: 2.75rem; height: 2.75rem; font: inherit; color: inherit; cursor: pointer; background: none; border: 1px solid var(--kr-line-strong, #7c8aa6); border-radius: 50%; }
      .field { display: flex; flex-direction: column; gap: 0.375rem; font-size: 0.9375rem; }
      textarea { box-sizing: border-box; width: 100%; min-height: 4rem; padding: var(--kr-space-2, 0.5rem) var(--kr-space-3, 0.75rem); font: inherit; font-size: 1rem; color: var(--kr-ink, #0f1b33); background: var(--kr-surface, #fff); border: 1px solid var(--kr-line-strong, #7c8aa6); border-radius: var(--kr-radius-md, 0.5rem); resize: vertical; }
      .note { margin: 0; font-size: 0.875rem; color: var(--kr-muted, #51607d); }
      .results { display: flex; flex-direction: column; gap: var(--kr-space-3, 0.75rem); }
      .res { padding: var(--kr-space-3, 0.75rem); border: 1px solid var(--kr-line, #e3e8f2); border-inline-start-width: 4px; border-radius: var(--kr-radius-md, 0.5rem); }
      .res h3 { display: flex; align-items: center; gap: 0.5rem; margin: 0; font-size: 0.9375rem; }
      .n { display: inline-block; min-width: 1.5rem; padding: 0 0.375rem; font-size: 0.8125rem; text-align: center; background: var(--kr-bg, #f5f7fb); border-radius: 999px; }
      .hint { margin: 0.125rem 0 0; font-size: 0.8125rem; color: var(--kr-muted, #51607d); }
      .chips { display: flex; flex-wrap: wrap; gap: 0.375rem; margin: var(--kr-space-2, 0.5rem) 0 0; padding: 0; list-style: none; }
      .chips li { padding: 0.125rem 0.625rem; font-size: 0.875rem; font-weight: 600; background: var(--kr-bg, #f5f7fb); border: 1px solid var(--kr-line, #e3e8f2); border-radius: 999px; }
      .res--dup { border-inline-start-color: #c2410c; }
      .res--miss { border-inline-start-color: #b42318; }
      .res--own { border-inline-start-color: #0f6b3a; }
      .res--trade { border-inline-start-color: #5b3fc4; }
      .res--none { border-inline-start-color: #7c8aa6; }
      .actions { display: flex; justify-content: flex-end; }
      .error { margin: 0; font-size: 0.875rem; color: var(--kr-red-700, #b42318); }
      .kr-btn[disabled] { cursor: not-allowed; opacity: 0.6; }
    `
  ]
})
export class CheckNumbersModalComponent {
  readonly albumTitle = input.required<string>();
  readonly content = input.required<AlbumContent>();
  readonly ownedIds = input.required<ReadonlySet<string>>();
  readonly obtainedIds = input.required<ReadonlySet<string>>();
  readonly extras = input.required<ReadonlyMap<string, number>>();
  readonly closed = output<void>();

  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private readonly box = viewChild<ElementRef<HTMLTextAreaElement>>('box');

  protected readonly text = signal('');
  protected readonly copied = signal(false);
  protected readonly copyFailed = signal(false);

  /** Números únicos escritos, en orden. */
  private readonly tokens = computed<readonly string[]>(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of this.text().split(/[\s,;]+/)) {
      const token = raw.trim().replace(/^#/, '');
      if (!token || seen.has(keyOf(token))) continue;
      seen.add(keyOf(token));
      out.push(token);
    }
    return out;
  });

  protected readonly total = computed(() => this.tokens().length);

  private readonly byCode = computed(() => {
    const map = new Map<string, Sticker[]>();
    for (const sticker of this.content().stickers) {
      if (sticker.visibleCode === null) continue;
      const key = keyOf(sticker.visibleCode);
      const list = map.get(key) ?? [];
      list.push(sticker);
      map.set(key, list);
    }
    return map;
  });

  protected readonly result = computed(() => {
    const duplicates: Hit[] = [];
    const missing: Hit[] = [];
    const owned: Hit[] = [];
    const traded: Hit[] = [];
    const unknown: string[] = [];
    for (const token of this.tokens()) {
      const found = this.byCode().get(keyOf(token));
      if (!found) {
        unknown.push(token);
        continue;
      }
      for (const sticker of found) {
        const label = sticker.visibleCode ?? token;
        const extras = this.extras().get(sticker.id) ?? 0;
        if (extras > 0) duplicates.push({ label, extras });
        else if (this.ownedIds().has(sticker.id)) owned.push({ label, extras: 0 });
        else if (this.obtainedIds().has(sticker.id)) traded.push({ label, extras: 0 });
        else missing.push({ label, extras: 0 });
      }
    }
    return { duplicates, missing, owned, traded, unknown };
  });

  protected readonly summary = computed(() => {
    const { duplicates, missing } = this.result();
    const lines: string[] = [];
    if (duplicates.length > 0) {
      lines.push(`Repetidos disponibles: ${duplicates.map((h) => (h.extras > 1 ? `${h.label} (+${h.extras})` : h.label)).join(', ')}`);
    }
    if (missing.length > 0) lines.push(`Le faltan: ${missing.map((h) => h.label).join(', ')}`);
    return lines.join('\n');
  });

  constructor() {
    afterNextRender(() => (this.box()?.nativeElement ?? this.dialog()?.nativeElement)?.focus());
  }

  protected async copy(): Promise<void> {
    const ok = await copyText(this.summary());
    this.copyFailed.set(!ok);
    this.copied.set(ok);
    if (ok) setTimeout(() => this.copied.set(false), 2500);
  }

  protected close(): void {
    this.closed.emit();
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.close();
  }

  protected trapFocus(event: KeyboardEvent): void {
    const root = this.dialog()?.nativeElement;
    if (event.key !== 'Tab' || !root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled]), textarea'));
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    const active = root.ownerDocument.activeElement;
    if (event.shiftKey && (active === first || active === root)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
