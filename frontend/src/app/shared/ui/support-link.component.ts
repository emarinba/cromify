import { Component, input } from '@angular/core';
import { KOFI_URL } from '../../core/config/external-links';

/** Enlace discreto para apoyar el proyecto en Ko-fi. Sin scripts externos ni widgets flotantes. */
@Component({
  selector: 'app-support-link',
  standalone: true,
  template: `
    <a class="support" [href]="url" target="_blank" rel="noopener noreferrer">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
        <path d="M4 9h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V9z" />
        <path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16" />
        <path d="M8 3.5c-.8 1 .8 1.5 0 2.5M12 3.5c-.8 1 .8 1.5 0 2.5" />
      </svg>
      <span>{{ label() }}</span>
      <span class="kr-visually-hidden"> (se abre en una pestaña nueva)</span>
    </a>
  `,
  styles: [
    `
      :host { display: inline-block; }
      .support {
        display: inline-flex; align-items: center; gap: 0.5rem; min-height: 2.75rem; padding: 0 1rem;
        font-weight: 500; color: #9a3d05; text-decoration: none;
        background: #fff4ec; border: 1px solid #f9c9a3; border-radius: 999px;
      }
      .support:hover { background: #fde6d2; }
      .support:focus-visible { outline: 3px solid #1d4fd7; outline-offset: 2px; }
      svg { flex: none; }
    `
  ]
})
export class SupportLinkComponent {
  readonly label = input('Apoyar el proyecto');
  protected readonly url = KOFI_URL;
}
