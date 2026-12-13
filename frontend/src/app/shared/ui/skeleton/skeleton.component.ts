import { Component } from '@angular/core';

/** Marcador de carga con las medidas de una tarjeta de álbum. */
@Component({
  selector: 'app-skeleton',
  standalone: true,
  template: `
    <div class="art"></div>
    <div class="line"></div>
    <div class="line short"></div>
    <div class="bar"></div>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        gap: var(--kr-space-2);
      }

      .art,
      .line,
      .bar {
        background: linear-gradient(90deg, #e7ecf5 25%, #f1f4fa 50%, #e7ecf5 75%);
        background-size: 200% 100%;
        animation: shimmer 1.4s linear infinite;
      }

      .art {
        width: 100%;
        aspect-ratio: var(--kr-ratio-portrait);
        border-radius: var(--kr-radius-lg);
      }

      .line {
        height: 1rem;
        border-radius: 0.25rem;
      }

      .line.short {
        width: 60%;
      }

      .bar {
        height: 0.375rem;
        border-radius: 0.1875rem;
      }

      @keyframes shimmer {
        to {
          background-position: -200% 0;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .art,
        .line,
        .bar {
          background: #e7ecf5;
          animation: none;
        }
      }
    `
  ]
})
export class SkeletonComponent {}
