import { Component, input, signal } from '@angular/core';
import { DemoSticker } from './demo-stickers';

/**
 * Presentación única del cromo: foto (o placeholder), código visible y nombre.
 * La usan la vista de fichas y la del álbum físico. No contiene controles ni lógica de posesión.
 * Con `display: contents`, `.art` y `.meta` se colocan en la rejilla (`art`, `meta`) del contenedor en modo ficha.
 */
@Component({
  selector: 'app-demo-sticker-face',
  standalone: true,
  template: `
    <div class="art" [class.dim]="dimmed()">
      @if (sticker().photoUrl && !photoFailed()) {
        <img
          class="photo"
          [src]="sticker().photoUrl"
          [alt]="sticker().title"
          loading="lazy"
          (error)="photoFailed.set(true)"
        />
      } @else {
        <span class="art-code" aria-hidden="true">{{ sticker().visibleCode ?? '–' }}</span>
      }
    </div>

    <p class="meta">
      <span class="num">{{ sticker().visibleCode ?? '–' }}</span>
      @if (pending(); as p) {
        <span class="dot" role="img" [style.background]="p.color" [attr.title]="'Cambio con ' + p.name" [attr.aria-label]="'Cambio con ' + p.name"></span>
      }
      <span class="name">{{ sticker().title }}</span>
    </p>
  `,
  styles: [
    `
      :host {
        display: contents;
      }

      :host(.compact) {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        flex: 1 1 auto;
        min-height: 0;
        min-width: 0;
        width: 100%;
      }

      .art {
        grid-area: art;
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        aspect-ratio: 3 / 4;
        max-height: 8.5rem;
        overflow: hidden;
        background: repeating-linear-gradient(45deg, #f1f3f4, #f1f3f4 6px, #e3e5e8 6px, #e3e5e8 12px);
        border-radius: 0.5rem;
        transition: opacity 0.15s;
      }

      .art.dim {
        opacity: 0.4;
      }

      .photo {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      .art-code {
        font-size: 1.5rem;
        font-weight: 800;
        color: #3c4043;
      }

      .meta {
        grid-area: meta;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0 0.375rem;
        margin: 0;
        line-height: 1.25;
        min-width: 0;
      }

      .num {
        font-size: 0.9375rem;
        font-weight: 800;
      }

      .name {
        flex: 1 1 100%;
        order: 3;
        font-size: 0.8125rem;
        overflow-wrap: anywhere;
        color: #3c4043;
      }

      .dot {
        display: inline-block;
        width: 0.75rem;
        height: 0.75rem;
        border: 2px solid #fff;
        border-radius: 50%;
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.3);
      }

      @container (min-width: 17rem) {
        :host(:not(.compact)) .art {
          grid-row: 1 / 3;
          max-height: none;
          height: 100%;
        }
      }

      /* Modo compacto (hueco del álbum físico): el arte ocupa el espacio disponible. */
      :host(.compact) .art {
        flex: 1 1 0;
        min-height: 0;
        aspect-ratio: auto;
        max-height: none;
      }

      :host(.compact) .meta {
        flex: 0 0 auto;
        flex-wrap: nowrap;
        gap: 0 0.25rem;
      }

      :host(.compact) .name {
        flex: 1 1 auto;
        order: 0;
        min-width: 0;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        line-clamp: 2;
        overflow: hidden;
        font-size: 0.75rem;
      }
    `
  ]
})
export class DemoStickerFaceComponent {
  readonly sticker = input.required<DemoSticker>();
  /** Atenúa el arte si el cromo no se tiene (solo con álbum asociado). */
  readonly dimmed = input(false);
  /** Cambio pendiente (cromo «Conseguido»). */
  readonly pending = input<{ readonly name: string; readonly color: string } | undefined>(undefined);

  /** Si la foto falla al cargar se usa el placeholder: nunca una imagen rota. */
  protected readonly photoFailed = signal(false);
}
