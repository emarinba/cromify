import { Component, input } from '@angular/core';

/** Estado vacío: ilustración decorativa, título, texto y acciones proyectadas. */
@Component({
  selector: 'app-empty-state',
  standalone: true,
  template: `
    <div class="empty">
      <svg class="art" viewBox="0 0 160 120" width="160" height="120" aria-hidden="true" focusable="false">
        <rect x="22" y="26" width="52" height="70" rx="8" fill="#e7eefd" transform="rotate(-10 48 61)" />
        <rect x="86" y="26" width="52" height="70" rx="8" fill="#e7eefd" stroke="#1d4fd7" stroke-width="2" transform="rotate(10 112 61)" />
        <rect x="54" y="18" width="52" height="70" rx="8" fill="#fff" stroke="#1d4fd7" stroke-width="2" />
        <path d="m80 42 3.9 7.9 8.7 1.3-6.3 6.1 1.5 8.6-7.8-4.1-7.8 4.1 1.5-8.6-6.3-6.1 8.7-1.3z" fill="#1d4fd7" />
      </svg>
      <h2>{{ title() }}</h2>
      <p>{{ description() }}</p>
      <div class="actions"><ng-content /></div>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .empty {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: var(--kr-space-8) var(--kr-space-4);
        text-align: center;
      }

      h2 {
        margin: var(--kr-space-4) 0 var(--kr-space-2);
        font-family: var(--kr-font-display);
        font-size: 1.25rem;
        font-weight: 600;
        line-height: 1.4;
      }

      p {
        max-width: 36ch;
        margin: 0;
        font-size: 0.9375rem;
        line-height: 1.47;
        color: var(--kr-muted);
      }

      .actions {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--kr-space-2);
        margin-block-start: var(--kr-space-6);
      }

      @media (min-width: 48rem) {
        h2 {
          font-size: 1.375rem;
          line-height: 1.36;
        }
      }
    `
  ]
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly description = input.required<string>();
}
