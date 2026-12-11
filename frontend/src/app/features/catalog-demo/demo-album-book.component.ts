import { Component, computed, input, output, signal } from '@angular/core';
import { AlbumPage } from './demo-album-pages';
import { DemoStickerFaceComponent } from './demo-sticker-face.component';

@Component({
  selector: 'app-demo-album-book',
  standalone: true,
  imports: [DemoStickerFaceComponent],
  template: `
    @if (page(); as current) {
      <div class="book">
        <nav class="pager" aria-label="Páginas del álbum">
          <button type="button" class="nav" [disabled]="index() === 0" (click)="go(-1)">
            <span aria-hidden="true">‹</span> Anterior
          </button>
          <p class="indicator" role="status" aria-live="polite">
            Página {{ current.number }} de {{ pages().length }}
          </p>
          <button type="button" class="nav" [disabled]="index() === pages().length - 1" (click)="go(1)">
            Siguiente <span aria-hidden="true">›</span>
          </button>
        </nav>

        <div class="sheet" role="group" [attr.aria-label]="'Página ' + current.number">
          <div
            class="spaces"
            [style.grid-template-columns]="'repeat(' + current.cols + ', 1fr)'"
            [style.grid-template-rows]="'repeat(' + current.rows + ', var(--unit))'"
          >
            @for (slot of current.slots; track $index) {
              @if (slot.sticker; as sticker) {
                <div
                  class="space"
                  [attr.data-state]="isEditable() ? stateOf(sticker.id) : 'catalog'"
                  [style.grid-column]="slot.col + ' / span ' + slot.cols"
                  [style.grid-row]="slot.row + ' / span ' + slot.rows"
                >
                  <app-demo-sticker-face
                    class="compact"
                    [sticker]="sticker"
                    [dimmed]="isEditable() && stateOf(sticker.id) !== 'owned'"
                    [pending]="pendingOf()(sticker.id)"
                  />
                  @if (isEditable()) {
                    @if (extraOf(sticker.id) > 0) {
                      <span class="extra" [attr.aria-label]="extraOf(sticker.id) + ' repetidos'">+{{ extraOf(sticker.id) }}</span>
                    }
                    <div class="controls">
                      <button
                        type="button"
                        class="step miss"
                        [attr.aria-pressed]="stateOf(sticker.id) === 'missing'"
                        [attr.aria-label]="isObtained(sticker.id) ? 'Volver a «Me falta»: ' + sticker.title : 'Me falta ' + sticker.title"
                        (click)="missing.emit(sticker.id)"
                      >
                        ✕
                      </button>
                      <span class="state">{{ stateLabel(sticker.id) }}</span>
                      <button
                        type="button"
                        class="step have"
                        [attr.aria-pressed]="stateOf(sticker.id) === 'owned'"
                        [attr.aria-label]="isObtained(sticker.id) ? 'Recibido, lo tengo: ' + sticker.title : 'Lo tengo ' + sticker.title"
                        (click)="owned.emit(sticker.id)"
                      >
                        ✓
                      </button>
                    </div>
                  }
                </div>
              } @else {
                <div
                  class="blank"
                  aria-hidden="true"
                  [style.grid-column]="slot.col + ' / span ' + slot.cols"
                  [style.grid-row]="slot.row + ' / span ' + slot.rows"
                ></div>
              }
            }
          </div>
          <p class="folio" aria-hidden="true">— {{ current.number }} —</p>
        </div>

        <ul class="legend" aria-label="Leyenda">
          @if (isEditable()) {
            <li><span class="key missing"></span> Me falta</li>
            <li><span class="key owned"></span> Lo tengo</li>
            <li><span class="key incoming"></span> Conseguido (por recibir)</li>
          }
          <li><span class="key blank"></span> Espacio sin cromo</li>
        </ul>
      </div>
    }
  `,
  styles: [
    `
      :host {
        display: block;
        --unit: 4.75rem;
        --missing: #c5221f;
        --missing-bg: #fdecea;
        --owned: #0b6b3a;
        --owned-bg: #e6f4ea;
        --obtained: #e65100;
        --obtained-bg: #fff3e6;
      }

      .book {
        max-width: 34rem;
        margin: 1rem auto 0;
      }

      .pager {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
      }

      .indicator {
        margin: 0;
        font-weight: 700;
        text-align: center;
      }

      .nav {
        min-height: 2.75rem;
        padding: 0 0.875rem;
        font: inherit;
        color: #202124;
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 999px;
      }

      .nav:disabled {
        color: #80868b;
        cursor: not-allowed;
        border-color: #bdc1c6;
      }

      .sheet {
        margin-block-start: 0.75rem;
        padding: clamp(0.75rem, 4vw, 1.5rem) clamp(0.75rem, 4vw, 1.5rem) 0.5rem;
        background: #fffdf5;
        border: 1px solid #c9c2ad;
        border-inline-start: 6px solid #1a3d7c;
        border-radius: 0.25rem 0.75rem 0.75rem 0.25rem;
        box-shadow: 0 2px 0 #e4dec9, 0 8px 16px rgba(60, 64, 67, 0.15);
      }

      .spaces {
        display: grid;
        gap: 0.5rem;
      }

      .space {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        min-width: 0;
        min-height: 0;
        padding: 0.25rem;
        color: #202124;
        background: #fff;
        border: 2px solid #bdc1c6;
        border-radius: 0.5rem;
      }

      .space[data-state='missing'] {
        background: var(--missing-bg);
        border-color: #f0b4b1;
      }

      .space[data-state='owned'] {
        background: var(--owned-bg);
        border-color: #a8d5b8;
      }

      .space[data-state='obtained'] {
        background: var(--obtained-bg);
        border-color: var(--obtained);
      }

      .extra {
        position: absolute;
        inset-block-start: 0.25rem;
        inset-inline-end: 0.25rem;
        padding: 0 0.375rem;
        font-size: 0.75rem;
        font-weight: 800;
        color: #fff;
        background: var(--owned);
        border-radius: 999px;
      }

      .blank {
        background: repeating-linear-gradient(135deg, transparent 0 7px, rgba(201, 194, 173, 0.45) 7px 8px);
        border-radius: 0.25rem;
      }

      .controls {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.25rem;
        flex: 0 0 auto;
      }

      .state {
        font-size: 0.75rem;
        font-weight: 700;
        text-align: center;
      }

      .step {
        width: 2.75rem;
        height: 2.25rem;
        padding: 0;
        font: inherit;
        font-size: 1.125rem;
        line-height: 1;
        color: #fff;
        cursor: pointer;
        touch-action: manipulation;
        border: 0;
        border-radius: 0.375rem;
        opacity: 0.35;
      }

      .step[aria-pressed='true'] {
        opacity: 1;
      }

      .step:hover,
      .step:focus-visible {
        opacity: 0.8;
      }

      .step.miss {
        background: var(--missing);
      }

      .step.have {
        background: var(--owned);
      }

      .folio {
        margin: 0.5rem 0 0;
        font-size: 0.875rem;
        text-align: center;
        color: #5f6368;
      }

      .legend {
        display: flex;
        flex-wrap: wrap;
        gap: 0.25rem 1rem;
        margin: 0.75rem 0 0;
        padding: 0;
        font-size: 0.875rem;
        list-style: none;
        color: #3c4043;
      }

      .key {
        display: inline-block;
        width: 0.875rem;
        height: 0.875rem;
        vertical-align: -0.125rem;
        border: 2px solid #bdc1c6;
        background: #fff;
      }

      .key.missing {
        background: var(--missing-bg);
        border-color: #f0b4b1;
      }

      .key.owned {
        background: var(--owned-bg);
        border-color: #a8d5b8;
      }

      .key.incoming {
        background: var(--obtained-bg);
        border-color: var(--obtained);
      }

      .key.blank {
        border: 1px solid #c9c2ad;
        background: repeating-linear-gradient(135deg, #fffdf5 0 3px, #c9c2ad 3px 4px);
      }

      @media (min-width: 40rem) {
        :host {
          --unit: 5.25rem;
        }
      }
    `
  ]
})
export class DemoAlbumBookComponent {
  readonly pages = input.required<readonly AlbumPage[]>();
  /** Cromos con el ejemplar del álbum («Lo tengo»). */
  readonly ownedIds = input.required<ReadonlySet<string>>();
  /** Repetidos por cromo. */
  readonly extras = input.required<ReadonlyMap<string, number>>();
  /** Cromos «Conseguidos» (pendientes de recibir): solo se muestran, no cuentan como posesión. */
  readonly obtainedIds = input<ReadonlySet<string>>(new Set());
  /** `true` si el álbum está asociado: solo entonces se muestran estados, cantidades y acciones personales. */
  readonly isEditable = input(true);
  /** Cambio pendiente por cromo (mismo dato que la vista de fichas). */
  readonly pendingOf = input<(id: string) => { readonly name: string; readonly color: string } | undefined>(() => undefined);
  /** ✓: lo tengo (o recibido). */
  readonly owned = output<string>();
  /** ✕: me falta (o quitar del cambio). */
  readonly missing = output<string>();

  readonly index = signal(0);
  readonly page = computed(() => this.pages()[Math.min(this.index(), this.pages().length - 1)]);

  go(step: 1 | -1): void {
    this.index.update((value) => Math.max(0, Math.min(this.pages().length - 1, value + step)));
  }

  isOwned(id: string): boolean {
    return this.ownedIds().has(id);
  }

  extraOf(id: string): number {
    return this.extras().get(id) ?? 0;
  }

  isObtained(id: string): boolean {
    return this.obtainedIds().has(id);
  }

  stateOf(id: string): 'missing' | 'owned' | 'obtained' {
    if (this.isObtained(id)) return 'obtained';
    return this.isOwned(id) ? 'owned' : 'missing';
  }

  stateLabel(id: string): string {
    if (this.isObtained(id)) return 'Conseguido';
    return this.isOwned(id) ? 'Lo tengo' : 'Me falta';
  }
}
