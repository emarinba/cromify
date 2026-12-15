import { Component, ElementRef, afterNextRender, computed, input, output, signal, viewChild } from '@angular/core';
import { copyText } from './copy-text';

export interface MatchItem {
  readonly code: string;
  readonly name: string;
}

export interface MatchGroup {
  readonly title: string;
  readonly items: readonly MatchItem[];
}

const count = (groups: readonly MatchGroup[]): number => groups.reduce((sum, g) => sum + g.items.length, 0);

/** Resumen completo del cruce entre la colección compartida y la del visitante, agrupado por sección. */
@Component({
  selector: 'app-matches-summary-modal',
  standalone: true,
  host: { '(document:keydown.escape)': 'close()' },
  template: `
    <div class="backdrop" (click)="onBackdrop($event)">
      <div #dialog class="dialog" role="dialog" aria-modal="true" aria-labelledby="matches-title" tabindex="-1" (keydown)="trapFocus($event)">
        <header class="top">
          <h2 id="matches-title">Resumen de coincidencias</h2>
          <button type="button" class="close" aria-label="Cerrar" (click)="close()"><span aria-hidden="true">✕</span></button>
        </header>
        <p class="album">{{ albumTitle() }}</p>

        <section class="block block--want" aria-labelledby="want-title">
          <h3 id="want-title">Te interesan — los tiene repes <span class="n">{{ wantCount() }}</span></h3>
          @if (want().length === 0) {
            <p class="empty">No tiene repes que te falten.</p>
          } @else {
            @for (group of want(); track group.title) {
              <p class="line"><b>{{ group.title }}</b></p>
              <ul class="chips">
                @for (item of group.items; track item.code + item.name) {
                  <li><b>{{ item.code }}</b>@if (item.name && item.name !== item.code) { <span> {{ item.name }}</span> }</li>
                }
              </ul>
            }
          }
        </section>

        <section class="block block--give" aria-labelledby="give-title">
          <h3 id="give-title">Le interesan — los tienes repes <span class="n">{{ giveCount() }}</span></h3>
          @if (give().length === 0) {
            <p class="empty">No le faltan cromos que tengas repetidos.</p>
          } @else {
            @for (group of give(); track group.title) {
              <p class="line"><b>{{ group.title }}</b></p>
              <ul class="chips">
                @for (item of group.items; track item.code + item.name) {
                  <li><b>{{ item.code }}</b>@if (item.name && item.name !== item.code) { <span> {{ item.name }}</span> }</li>
                }
              </ul>
            }
          }
        </section>

        @if (copyFailed()) {
          <p class="error" role="alert">No hemos podido copiar el resumen.</p>
        }
        <div class="actions">
          <button type="button" class="kr-btn kr-btn--secondary" (click)="close()">Cerrar</button>
          <button type="button" class="kr-btn kr-btn--primary" (click)="copy()">{{ copied() ? '¡Copiado!' : 'Copiar resumen' }}</button>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      :host { display: contents; }
      .backdrop { position: fixed; inset: 0; z-index: 100; display: flex; align-items: flex-end; justify-content: center; background: rgba(15, 27, 51, 0.55); }
      .dialog { box-sizing: border-box; display: flex; flex-direction: column; gap: var(--kr-space-3, 0.75rem); width: min(38rem, calc(100vw - 1.5rem)); max-width: 100%; max-height: 92vh; padding: 0 var(--kr-space-4, 1rem) var(--kr-space-4, 1rem); overflow-y: auto; color: var(--kr-ink, #0f1b33); background: var(--kr-surface, #fff); border-radius: 1.5rem 1.5rem 0 0; }
      @media (min-width: 40rem) { .backdrop { align-items: center; } .dialog { border-radius: 1.5rem; } }
      .top { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--kr-space-3, 0.75rem); position: sticky; top: 0; z-index: 2; padding-block: var(--kr-space-4, 1rem) var(--kr-space-2, 0.5rem); background: var(--kr-surface, #fff); }
      h2 { margin: 0; font-size: 1.125rem; line-height: 1.4; }
      .close { flex: none; width: 2.75rem; height: 2.75rem; font: inherit; color: inherit; cursor: pointer; background: none; border: 1px solid var(--kr-line-strong, #7c8aa6); border-radius: 50%; }
      .album { margin: 0; font-size: 0.875rem; color: var(--kr-muted, #51607d); overflow-wrap: anywhere; }
      .block { padding: var(--kr-space-3, 0.75rem); border: 1px solid var(--kr-line, #e3e8f2); border-inline-start-width: 4px; border-radius: var(--kr-radius-md, 0.5rem); }
      .block--want { border-inline-start-color: #166534; }
      .block--give { border-inline-start-color: #1e3a8a; }
      h3 { display: flex; align-items: center; gap: 0.5rem; margin: 0 0 var(--kr-space-2, 0.5rem); font-size: 0.9375rem; }
      .n { display: inline-block; min-width: 1.5rem; padding: 0 0.375rem; font-size: 0.8125rem; text-align: center; background: var(--kr-bg, #f5f7fb); border-radius: 999px; }
      .line { margin: var(--kr-space-2, 0.5rem) 0 0; font-size: 0.875rem; color: var(--kr-muted, #51607d); overflow-wrap: anywhere; }
      .empty { margin: 0; font-size: 0.875rem; color: var(--kr-muted, #51607d); }
      .chips { display: flex; flex-wrap: wrap; gap: 0.375rem; margin: 0.25rem 0 0; padding: 0; list-style: none; }
      .chips li { padding: 0.125rem 0.625rem; font-size: 0.875rem; background: var(--kr-bg, #f5f7fb); border: 1px solid var(--kr-line, #e3e8f2); border-radius: 999px; overflow-wrap: anywhere; }
      .error { margin: 0; font-size: 0.875rem; color: var(--kr-red-700, #b42318); }
      .actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--kr-space-2, 0.5rem); }
    `
  ]
})
export class MatchesSummaryModalComponent {
  readonly albumTitle = input.required<string>();
  readonly want = input.required<readonly MatchGroup[]>();
  readonly give = input.required<readonly MatchGroup[]>();
  readonly closed = output<void>();

  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  protected readonly wantCount = computed(() => count(this.want()));
  protected readonly giveCount = computed(() => count(this.give()));
  protected readonly copied = signal(false);
  protected readonly copyFailed = signal(false);

  constructor() {
    afterNextRender(() => this.dialog()?.nativeElement.focus());
  }

  protected async copy(): Promise<void> {
    const block = (heading: string, total: number, groups: readonly MatchGroup[]): string =>
      `${heading} (${total})\n\n${groups.map((g) => `${g.title}: ${g.items.map((item) => item.code).join(', ')}`).join('\n')}`;
    const blocks = [
      this.wantCount() > 0 ? block('Te interesan', this.wantCount(), this.want()) : null,
      this.giveCount() > 0 ? block('Le interesan', this.giveCount(), this.give()) : null
    ].filter((b): b is string => b !== null);
    const text = [`Coincidencias de «${this.albumTitle()}»`, blocks.length > 0 ? blocks.join('\n\n') : 'Sin coincidencias.'].join('\n\n');
    const ok = await copyText(text);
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
    const items = Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled])'));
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
