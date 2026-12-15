import { Component, DestroyRef, afterNextRender, inject, signal } from '@angular/core';

/** Cualquier ventana modal o emergente abierta (diálogos ARIA, `<dialog>` y fondos oscuros de los modales). */
const MODAL_SELECTOR =
  '[role="dialog"], [role="alertdialog"], [aria-modal="true"], dialog[open], .backdrop, .quick-backdrop, .del-backdrop';
const THRESHOLD = 320;

/** Botón global «Volver arriba»: aparece al desplazarse y se oculta mientras haya un modal abierto. */
@Component({
  selector: 'app-scroll-to-top',
  standalone: true,
  template: `
    @if (visible()) {
      <button type="button" class="to-top" [class.with-dock]="dock()" aria-label="Volver arriba" (click)="scrollTop()">
        <span aria-hidden="true">↑</span>
      </button>
    }
  `,
  styles: [
    `
      /* Por encima del contenido y del dock (40), por debajo de cualquier modal (100). */
      .to-top {
        position: fixed;
        inset-inline-end: 1rem;
        bottom: calc(1rem + env(safe-area-inset-bottom));
        z-index: 45;
        width: 2.75rem;
        height: 2.75rem;
        font: inherit;
        font-size: 1.25rem;
        color: #fff;
        cursor: pointer;
        touch-action: manipulation;
        background: #1d4fd7;
        border: 0;
        border-radius: 50%;
        box-shadow: 0 4px 12px rgba(15, 27, 51, 0.3);
      }

      .to-top:focus-visible {
        outline: 3px solid #0f1b33;
        outline-offset: 2px;
      }

      /* Móvil con barra inferior flotante (14 px de margen + 3,75 rem de alto): se coloca encima de ella. */
      @media (max-width: 47.99rem) {
        .to-top.with-dock {
          bottom: calc(14px + 3.75rem + 1rem + env(safe-area-inset-bottom));
        }
      }
    `
  ]
})
export class ScrollToTopComponent {
  protected readonly visible = signal(false);
  protected readonly dock = signal(false);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      let frame = 0;
      const evaluate = (): void => {
        frame = 0;
        const scrolled = window.scrollY > THRESHOLD;
        const modalOpen = document.querySelector(MODAL_SELECTOR) !== null;
        this.visible.set(scrolled && !modalOpen);
        this.dock.set(document.querySelector('nav.dock') !== null);
      };
      const schedule = (): void => {
        if (frame === 0) frame = requestAnimationFrame(evaluate);
      };
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', schedule, { passive: true });
      // Altas y bajas de nodos (modales, dock): una sola comprobación por fotograma.
      const observer = new MutationObserver(schedule);
      observer.observe(document.body, { childList: true, subtree: true });
      evaluate();
      destroyRef.onDestroy(() => {
        window.removeEventListener('scroll', schedule);
        window.removeEventListener('resize', schedule);
        observer.disconnect();
        if (frame !== 0) cancelAnimationFrame(frame);
      });
    });
  }

  protected scrollTop(): void {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  }
}
