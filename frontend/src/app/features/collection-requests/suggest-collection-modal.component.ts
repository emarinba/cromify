import { Component, ElementRef, afterNextRender, computed, inject, output, signal, viewChild } from '@angular/core';
import { CollectionRequestsService, SUGGESTION_MAX, SUGGESTION_MIN } from './collection-requests.service';

/** Diálogo ligero para sugerir una nueva colección. No pide email ni datos personales. */
@Component({
  selector: 'app-suggest-collection-modal',
  standalone: true,
  host: { '(document:keydown.escape)': 'close()' },
  template: `
    <div class="backdrop" (click)="onBackdrop($event)">
      <div
        #dialog
        class="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="suggest-title"
        tabindex="-1"
        (keydown)="trapFocus($event)"
      >
        <header class="top">
          <h2 id="suggest-title">Sugerir una colección</h2>
          <button type="button" class="close" aria-label="Cerrar" (click)="close()">
            <span aria-hidden="true">✕</span>
          </button>
        </header>

        @if (sent()) {
          <p class="thanks" role="status">¡Gracias! Revisaremos tu propuesta para añadirla al catálogo.</p>
          <div class="actions">
            <button type="button" class="kr-btn kr-btn--primary" (click)="close()">Cerrar</button>
          </div>
        } @else {
          <form (submit)="submit($event)" novalidate>
            <label class="field">
              <span>¿Qué colección te gustaría ver en Kromly?</span>
              <textarea
                #box
                rows="4"
                [attr.maxlength]="max"
                placeholder="Ej: Panini Liga Este 2026-27, Adrenalyn XL, Dragon Ball..."
                [value]="text()"
                (input)="text.set($any($event.target).value)"
              ></textarea>
            </label>
            <p class="counter" [class.counter--over]="text().length >= max" aria-live="polite">{{ text().length }} / {{ max }}</p>

            @if (error()) {
              <p class="error" role="alert">{{ error() }}</p>
            }

            <div class="actions">
              <button type="button" class="kr-btn kr-btn--secondary" (click)="close()">Cancelar</button>
              <button type="submit" class="kr-btn kr-btn--primary" [disabled]="!canSend() || busy()">
                {{ busy() ? 'Enviando…' : 'Enviar sugerencia' }}
              </button>
            </div>
          </form>
        }
      </div>
    </div>
  `,
  styles: [
    `
      :host { display: contents; }
      .backdrop { position: fixed; inset: 0; z-index: 100; display: flex; align-items: flex-end; justify-content: center; background: rgba(15, 27, 51, 0.55); }
      .dialog { box-sizing: border-box; display: flex; flex-direction: column; gap: var(--kr-space-3, 0.75rem); width: min(32rem, calc(100vw - 1.5rem)); max-width: 100%; max-height: 92vh; padding: 0 var(--kr-space-4, 1rem) var(--kr-space-4, 1rem); overflow-y: auto; color: var(--kr-ink, #0f1b33); background: var(--kr-surface, #fff); border-radius: 1.5rem 1.5rem 0 0; }
      @media (min-width: 40rem) {
        .backdrop { align-items: center; }
        .dialog { border-radius: 1.5rem; }
      }
      .top { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--kr-space-3, 0.75rem); padding-block: var(--kr-space-4, 1rem) var(--kr-space-2, 0.5rem); }
      h2 { min-width: 0; margin: 0; font-size: 1.125rem; line-height: 1.4; }
      .close { flex: none; width: 2.75rem; height: 2.75rem; font: inherit; color: inherit; cursor: pointer; background: none; border: 1px solid var(--kr-line-strong, #7c8aa6); border-radius: 50%; }
      form { display: flex; flex-direction: column; gap: var(--kr-space-2, 0.5rem); }
      .field { display: flex; flex-direction: column; gap: 0.375rem; font-size: 0.9375rem; }
      textarea { box-sizing: border-box; width: 100%; min-height: 6.5rem; padding: var(--kr-space-2, 0.5rem) var(--kr-space-3, 0.75rem); font: inherit; font-size: 0.9375rem; color: var(--kr-ink, #0f1b33); background: var(--kr-surface, #fff); border: 1px solid var(--kr-line-strong, #7c8aa6); border-radius: var(--kr-radius-md, 0.5rem); resize: vertical; }
      .counter { margin: 0; font-size: 0.8125rem; text-align: end; color: var(--kr-muted, #51607d); }
      .counter--over { color: var(--kr-red-700, #b42318); font-weight: 600; }
      .error { margin: 0; padding: var(--kr-space-2, 0.5rem) var(--kr-space-3, 0.75rem); font-size: 0.875rem; color: var(--kr-red-700, #b42318); background: #fdecec; border: 1px solid #f3c2c2; border-radius: var(--kr-radius-md, 0.5rem); }
      .thanks { margin: 0; padding: var(--kr-space-3, 0.75rem) var(--kr-space-4, 1rem); color: var(--kr-green-700, #0f6b3a); background: var(--kr-green-100, #e6f5ed); border: 1px solid #b9e0c9; border-radius: var(--kr-radius-md, 0.5rem); }
      .actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--kr-space-2, 0.5rem); margin-block-start: var(--kr-space-2, 0.5rem); }
      .kr-btn[disabled] { cursor: not-allowed; opacity: 0.6; }
    `
  ]
})
export class SuggestCollectionModalComponent {
  private readonly requests = inject(CollectionRequestsService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private readonly box = viewChild<ElementRef<HTMLTextAreaElement>>('box');

  readonly closed = output<void>();

  protected readonly max = SUGGESTION_MAX;
  protected readonly text = signal('');
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal('');
  protected readonly canSend = computed(() => this.text().trim().length >= SUGGESTION_MIN);

  constructor() {
    afterNextRender(() => (this.box()?.nativeElement ?? this.dialog()?.nativeElement)?.focus());
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy() || !this.canSend()) return;
    this.busy.set(true);
    this.error.set('');
    const result = await this.requests.submitRequest(this.text());
    this.busy.set(false);
    if (result.ok) this.sent.set(true);
    else this.error.set(result.error);
  }

  protected close(): void {
    this.closed.emit();
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.close();
  }

  /** Mantiene el foco dentro del diálogo mientras está abierto. */
  protected trapFocus(event: KeyboardEvent): void {
    const root = this.dialog()?.nativeElement;
    if (event.key !== 'Tab' || !root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled]), textarea, [href]'));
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
