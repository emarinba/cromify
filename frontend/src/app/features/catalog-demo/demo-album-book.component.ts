import { Component, computed, input, output, signal } from '@angular/core';
import { AlbumPage } from './demo-album-pages';

/** Cambio de repetidos (nunca del ejemplar del álbum). */
export interface QuantityChange {
  readonly id: string;
  readonly delta: 1 | -1;
}

@Component({
  selector: 'app-demo-album-book',
  standalone: true,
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
                  [class.owned]="isEditable() && isOwned(sticker.id) && extraOf(sticker.id) === 0 && !isObtained(sticker.id)"
                  [class.duplicate]="isEditable() && isOwned(sticker.id) && extraOf(sticker.id) > 0 && !isObtained(sticker.id)"
                  [class.incoming]="isEditable() && isObtained(sticker.id)"
                  [style.grid-column]="slot.col + ' / span ' + slot.cols"
                  [style.grid-row]="slot.row + ' / span ' + slot.rows"
                >
                  @if (isEditable() && isObtained(sticker.id)) {
                    <span class="incoming-tag" aria-label="Conseguido, pendiente de recibir">
                      <span aria-hidden="true">⇩</span>
                    </span>
                  }
                  <span class="num">{{ sticker.visibleCode ?? '–' }}</span>
                  @if (isEditable()) {
                  <span class="state">
                    {{ stateLabel(sticker.id) }}
                    @if (extraOf(sticker.id) > 0) {
                      +{{ extraOf(sticker.id) }}
                    }
                  </span>
                  <div class="controls">
                    <button
                      type="button"
                      class="step"
                      [disabled]="!isEditable()"
                      [attr.aria-pressed]="!isOwned(sticker.id) && !isObtained(sticker.id)"
                      [attr.aria-label]="isObtained(sticker.id) ? 'Volver a «Me falta»: ' + sticker.title : 'Me falta ' + sticker.title"
                      (click)="missing.emit(sticker.id)"
                    >
                      ✕
                    </button>
                    <button
                      type="button"
                      class="step"
                      [disabled]="!isEditable() || isObtained(sticker.id) || extraOf(sticker.id) === 0"
                      [attr.aria-label]="'Quitar un repetido de ' + sticker.title"
                      (click)="quantityChange.emit({ id: sticker.id, delta: -1 })"
                    >
                      −
                    </button>
                    <output [attr.aria-label]="'Repetidos de ' + sticker.title">{{ extraOf(sticker.id) }}</output>
                    <button
                      type="button"
                      class="step"
                      [disabled]="!isEditable() || !isOwned(sticker.id) || isObtained(sticker.id)"
                      [attr.aria-label]="'Añadir un repetido de ' + sticker.title"
                      (click)="quantityChange.emit({ id: sticker.id, delta: 1 })"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      class="step"
                      [disabled]="!isEditable()"
                      [attr.aria-pressed]="isOwned(sticker.id) && !isObtained(sticker.id)"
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
            <li><span class="key pending"></span> Me falta</li>
            <li><span class="key owned"></span> Lo tengo</li>
            <li><span class="key duplicate"></span> Lo tengo con repetidos</li>
            <li><span class="key incoming" aria-hidden="true">⇩</span> Conseguido (por recibir)</li>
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
        --unit: 4rem;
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
        align-items: center;
        justify-content: center;
        gap: 0.125rem;
        min-width: 0;
        padding: 0.25rem;
        color: #202124;
        background: #fff;
        border: 2px dashed #80868b;
        border-radius: 0.25rem;
      }

      .space.owned {
        color: #0b3d22;
        background: #d9efe0;
        border: 2px solid #0b6b3a;
        box-shadow: inset 0 0 0 3px #fff;
      }

      .space.duplicate {
        color: #4a2a00;
        background: #ffe9b8;
        border: 2px solid #b06000;
        box-shadow: inset 0 0 0 3px #fff, 3px 3px 0 #b06000;
      }

      .space.incoming {
        background: #fff1e0;
        border: 2px solid #e65100;
      }

      .incoming-tag {
        position: absolute;
        inset-block-start: 0.125rem;
        inset-inline-end: 0.125rem;
        padding: 0 0.3125rem;
        font-size: 0.6875rem;
        font-weight: 700;
        color: #fff;
        background: #e65100;
        border-radius: 999px;
      }

      .blank {
        background: repeating-linear-gradient(135deg, transparent 0 7px, rgba(201, 194, 173, 0.45) 7px 8px);
        border-radius: 0.25rem;
      }

      .num {
        font-size: 1.5rem;
        font-weight: 800;
        line-height: 1;
      }

      .state {
        font-size: 0.8125rem;
        font-weight: 600;
      }

      .controls {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        justify-content: center;
        gap: 0.25rem;
      }

      .controls output {
        min-width: 1.5rem;
        font-weight: 700;
        text-align: center;
      }

      .step {
        width: 2.75rem;
        height: 2.75rem;
        padding: 0;
        font: inherit;
        font-size: 1.25rem;
        line-height: 1;
        color: #202124;
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
      }

      .step:disabled {
        color: #80868b;
        cursor: not-allowed;
        border-color: #bdc1c6;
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
        border: 2px dashed #80868b;
        background: #fff;
      }

      .key.owned {
        background: #d9efe0;
        border: 2px solid #0b6b3a;
      }

      .key.duplicate {
        background: #ffe9b8;
        border: 2px solid #b06000;
      }

      .key.incoming {
        width: auto;
        height: auto;
        padding: 0 0.3125rem;
        font-size: 0.6875rem;
        font-weight: 700;
        line-height: 1.25;
        color: #fff;
        background: #e65100;
        border: 0;
        border-radius: 999px;
      }

      .key.blank {
        border: 1px solid #c9c2ad;
        background: repeating-linear-gradient(135deg, #fffdf5 0 3px, #c9c2ad 3px 4px);
      }

      @media (min-width: 40rem) {
        :host {
          --unit: 4.5rem;
        }

        .num {
          font-size: 1.75rem;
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
  /** + / − sobre los repetidos. */
  readonly quantityChange = output<QuantityChange>();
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

  stateLabel(id: string): string {
    if (this.isObtained(id)) return 'Conseguido';
    return this.isOwned(id) ? 'Lo tengo' : 'Me falta';
  }
}
