import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CoverComponent } from '../cover/cover.component';
import { ProgressComponent } from '../progress/progress.component';

/** Tarjeta de álbum: un único enlace con portada, título y, si se facilita, subtítulo y progreso. */
@Component({
  selector: 'app-album-card',
  standalone: true,
  imports: [RouterLink, CoverComponent, ProgressComponent],
  template: `
    <a class="card" [routerLink]="['/albums', albumId(), 'collection']" [attr.aria-label]="accessibleName()">
      <span class="art">
        <app-cover [title]="title()" [coverUrl]="coverUrl()" [priority]="priority()" />
        @if (associated()) {
          <span class="tag" aria-hidden="true">✓ En mi colección</span>
        } @else if (complete()) {
          <span class="badge" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          </span>
        }
      </span>
      <span class="text">
        @if (caption()) {
          <span class="caption" [class.always]="alwaysCaption()">{{ caption() }}</span>
        }
        <span class="name">{{ title() }}</span>
        @if (detail()) {
          <span class="detail">{{ detail() }}</span>
        }
      </span>
      @if (progress(); as p) {
        <app-progress [owned]="p.owned" [total]="p.total" [decorative]="true" />
      }
    </a>
  `,
  styles: [
    `
      :host {
        display: block;
        height: 100%;
      }

      .card {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        height: 100%;
        gap: var(--kr-space-2);
        color: inherit;
        text-decoration: none;
        border-radius: var(--kr-radius-lg);
        transition: transform 160ms ease-out;
      }

      .card:focus-visible {
        outline-offset: 0.25rem;
      }

      .card:hover {
        transform: translateY(-2px);
      }

      .card:hover app-cover {
        filter: drop-shadow(0 4px 6px rgba(15, 27, 51, 0.12));
      }

      .card:active {
        transform: scale(0.99);
      }

      .art {
        position: relative;
        display: block;
        margin-block-end: var(--kr-space-1);
      }

      .badge {
        position: absolute;
        inset-block-start: var(--kr-space-2);
        inset-inline-end: var(--kr-space-2);
        display: flex;
        align-items: center;
        justify-content: center;
        width: 1.75rem;
        height: 1.75rem;
        color: var(--kr-green-700);
        background: var(--kr-surface);
        border-radius: 50%;
        box-shadow: 0 1px 4px rgba(15, 27, 51, 0.25);
      }

      .tag {
        position: absolute;
        inset-block-start: var(--kr-space-2);
        inset-inline-end: var(--kr-space-2);
        max-width: calc(100% - var(--kr-space-4));
        padding: 0.125rem var(--kr-space-2);
        font-size: 0.75rem;
        font-weight: 600;
        line-height: 1.33;
        color: var(--kr-green-700);
        background: var(--kr-surface);
        border-radius: var(--kr-radius-full);
        box-shadow: 0 1px 4px rgba(15, 27, 51, 0.25);
      }
      .detail {
        font-size: 0.8125rem;
        font-weight: 500;
        line-height: 1.38;
        color: var(--kr-muted);
      }
      .caption.always {
        display: block;
      }
      .text {
        display: flex;
        flex-direction: column;
        flex: 1;
        gap: 0.125rem;
      }

      .caption {
        display: none;
        font-size: 0.75rem;
        font-weight: 500;
        line-height: 1.33;
        color: var(--kr-muted);
      }

      .name {
        display: -webkit-box;
        overflow: hidden;
        font-family: var(--kr-font-display);
        font-size: 0.9375rem;
        font-weight: 600;
        line-height: 1.33;
        min-height: calc(2 * 1.33em);
        text-overflow: ellipsis;
        color: var(--kr-ink);
        overflow-wrap: anywhere;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        line-clamp: 2;
      }

      @media (min-width: 48rem) {
        .caption {
          display: block;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .card,
        .card:hover,
        .card:active {
          transition: none;
          transform: none;
        }
      }
    `
  ]
})
export class AlbumCardComponent {
  readonly albumId = input.required<string>();
  readonly title = input.required<string>();
  /** «Deportes · Cromos»; solo se ve desde 768 px. */
  readonly caption = input('');
  /** Muestra el subtítulo también en móvil. */
  readonly alwaysCaption = input(false);
  /** Línea bajo el título (p. ej. «120 cromos»). */
  readonly detail = input('');
  /** Álbum ya asociado a la colección del usuario: insignia «✓ En mi colección». */
  readonly associated = input(false);
  readonly coverUrl = input<string | undefined>(undefined);
  readonly progress = input<{ readonly owned: number; readonly total: number } | undefined>(undefined);
  readonly priority = input(false);

  protected readonly complete = computed(() => {
    const p = this.progress();
    return !!p && p.total > 0 && p.owned >= p.total;
  });

  protected readonly accessibleName = computed(() => {
    const p = this.progress();
    if (p) return `${this.title()}, ${p.owned} de ${p.total} cromos`;
    const parts = [this.title(), this.detail(), this.associated() ? 'en mi colección' : ''].filter(Boolean);
    return parts.join(', ');
  });
}
