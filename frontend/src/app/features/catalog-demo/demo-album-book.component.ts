import { Component, computed, input, output, signal } from '@angular/core';
import { AlbumPage } from './demo-album-pages';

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
                  [class.owned]="quantityOf(sticker.id) === 1"
                  [class.duplicate]="quantityOf(sticker.id) >= 2"
                  [class.incoming]="pendingOf(sticker.id) > 0"
                  [style.grid-column]="slot.col + ' / span ' + slot.cols"
                  [style.grid-row]="slot.row + ' / span ' + slot.rows"
                >
                  @if (pendingOf(sticker.id) > 0) {
                    <span class="incoming-tag" [attr.aria-label]="pendingOf(sticker.id) + ' cambiado(s) por recibir'">
                      <span aria-hidden="true">⇩{{ pendingOf(sticker.id) }}</span>
                    </span>
                  }
                  <span class="num">{{ sticker.visibleCode ?? '–' }}</span>
                  <span class="state">
                    {{ stateLabel(quantityOf(sticker.id)) }}
                    @if (quantityOf(sticker.id) >= 2) {
                      ×{{ quantityOf(sticker.id) }}
                    }
                  </span>
                  <div class="controls">
                    <button
                      type="button"
                      class="step"
                      [disabled]="quantityOf(sticker.id) === 0"
                      [attr.aria-label]="'Reducir cantidad de ' + sticker.title"
                      (click)="quantityChange.emit({ id: sticker.id, delta: -1 })"
                    >
                      −
                    </button>
                    <output [attr.aria-label]="'Cantidad de ' + sticker.title">{{ quantityOf(sticker.id) }}</output>
                    <button
                      type="button"
                      class="step"
                      [attr.aria-label]="'Aumentar cantidad de ' + sticker.title"
                      (click)="quantityChange.emit({ id: sticker.id, delta: 1 })"
                    >
                      +
                    </button>
                  </div>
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
          <li><span class="key pending"></span> Falta</li>
          <li><span class="key owned"></span> Conseguido</li>
          <li><span class="key duplicate"></span> Repetido</li>
          <li><span class="key incoming" aria-hidden="true">⇩</span> Cambiado (por recibir)</li>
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

      .incoming-tag {
        position: absolute;
        inset-block-start: 0.125rem;
        inset-inline-end: 0.125rem;
        padding: 0 0.3125rem;
        font-size: 0.6875rem;
        font-weight: 700;
        color: #fff;
        background: #1a3d7c;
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
        background: #1a3d7c;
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
  readonly quantities = input.required<ReadonlyMap<string, number>>();
  /** Unidades pendientes de recibir por cromo: solo se muestran, no cuentan como ejemplares en posesión. */
  readonly pendingQuantities = input<ReadonlyMap<string, number>>(new Map());
  readonly quantityChange = output<QuantityChange>();

  readonly index = signal(0);
  readonly page = computed(() => this.pages()[Math.min(this.index(), this.pages().length - 1)]);

  go(step: 1 | -1): void {
    this.index.update((value) => Math.max(0, Math.min(this.pages().length - 1, value + step)));
  }

  quantityOf(id: string): number {
    return this.quantities().get(id) ?? 0;
  }

  pendingOf(id: string): number {
    return this.pendingQuantities().get(id) ?? 0;
  }

  stateLabel(quantity: number): string {
    if (quantity === 0) return 'Falta';
    return quantity === 1 ? 'Conseguido' : 'Repetido';
  }
}
