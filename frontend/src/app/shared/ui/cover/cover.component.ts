import { Component, computed, input, signal } from '@angular/core';

/** Portada 3:4. Sin `coverUrl` (o si la imagen falla) muestra el marcador tonal con el título. */
@Component({
  selector: 'app-cover',
  standalone: true,
  template: `
    <div class="cover" [class.placeholder]="!showImage()">
      @if (showImage()) {
        <img
          [src]="coverUrl()"
          alt=""
          [attr.loading]="priority() ? 'eager' : 'lazy'"
          [attr.fetchpriority]="priority() ? 'high' : null"
          (error)="failed.set(true)"
        />
      } @else {
        <span class="title" aria-hidden="true">{{ title() }}</span>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .cover {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        aspect-ratio: var(--kr-ratio-portrait);
        overflow: hidden;
        background: var(--kr-surface);
        border-radius: var(--kr-radius-lg);
        box-shadow: var(--kr-shadow-cover);
      }

      .cover::after {
        position: absolute;
        inset: 0;
        pointer-events: none;
        content: '';
        border-radius: inherit;
        box-shadow: inset 0 0 0 1px rgba(15, 27, 51, 0.08);
      }

      .cover.placeholder {
        background: var(--kr-blue-100);
      }

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      .title {
        display: -webkit-box;
        padding: var(--kr-space-3);
        overflow: hidden;
        font-family: var(--kr-font-display);
        font-size: 1.0625rem;
        font-weight: 700;
        line-height: 1.41;
        color: var(--kr-blue-900);
        text-align: center;
        overflow-wrap: anywhere;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 4;
        line-clamp: 4;
      }
    `
  ]
})
export class CoverComponent {
  readonly title = input('');
  readonly coverUrl = input<string | undefined>(undefined);
  /** Primeras tarjetas de la página: carga inmediata. */
  readonly priority = input(false);

  protected readonly failed = signal(false);
  protected readonly showImage = computed(() => !!this.coverUrl() && !this.failed());
}
