import { Component, inject } from '@angular/core';
import { ToastService } from './toast.service';

@Component({
  selector: 'app-toast-host',
  standalone: true,
  template: `
    <div class="toasts" role="region" aria-label="Avisos" aria-live="polite">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="toast" role="status">
          <span class="msg">{{ toast.message }}</span>
          @if (toast.actionLabel) {
            <button type="button" class="act" (click)="toasts.runAction(toast.id)">{{ toast.actionLabel }}</button>
          }
          <button type="button" class="close" aria-label="Cerrar aviso" (click)="toasts.dismiss(toast.id)">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .toasts {
        position: fixed;
        inset-inline: 0.75rem;
        /* Móvil: por encima de la barra inferior flotante. */
        inset-block-end: calc(5.75rem + env(safe-area-inset-bottom));
        z-index: 90;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        align-items: stretch;
        pointer-events: none;
      }

      .toast {
        display: flex;
        gap: 0.5rem;
        align-items: center;
        padding: 0.375rem 0.375rem 0.375rem 0.875rem;
        font-size: 0.9375rem;
        line-height: 1.35;
        color: #fff;
        pointer-events: auto;
        background: var(--kr-blue-900, #0b1f4d);
        border-radius: 0.75rem;
        box-shadow: 0 10px 24px -8px rgba(15, 27, 51, 0.5);
        animation: toast-in 0.18s ease-out;
      }

      .msg {
        flex: 1;
        min-width: 0;
        overflow-wrap: anywhere;
      }

      .act,
      .close {
        flex: none;
        min-height: 2.5rem;
        font: inherit;
        color: inherit;
        cursor: pointer;
        touch-action: manipulation;
        background: none;
        border: 0;
        border-radius: 0.5rem;
      }

      .act {
        padding-inline: 0.75rem;
        font-weight: 700;
        color: #fdba74;
      }

      .close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.5rem;
        opacity: 0.8;
      }

      .act:hover,
      .close:hover {
        background: rgba(255, 255, 255, 0.12);
        opacity: 1;
      }

      .act:focus-visible,
      .close:focus-visible {
        outline: 2px solid #fff;
        outline-offset: -2px;
      }

      @keyframes toast-in {
        from {
          opacity: 0;
          transform: translateY(0.5rem);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .toast {
          animation: none;
        }
      }

      @media (min-width: 48rem) {
        .toasts {
          inset-inline: auto 1.5rem;
          inset-block-end: 1.5rem;
          width: min(24rem, calc(100vw - 3rem));
        }
      }
    `
  ]
})
export class ToastHostComponent {
  protected readonly toasts = inject(ToastService);
}
