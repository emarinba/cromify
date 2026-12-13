import { Component, computed, input } from '@angular/core';

/** Texto de progreso («75 de 120») y barra. Con `decorative` la barra se oculta a las tecnologías de apoyo. */
@Component({
  selector: 'app-progress',
  standalone: true,
  template: `
    <p class="text" [class.done]="complete()">{{ text() }}</p>
    <div
      class="bar"
      [class.done]="complete()"
      [attr.role]="decorative() ? null : 'progressbar'"
      [attr.aria-hidden]="decorative() ? 'true' : null"
      [attr.aria-label]="decorative() ? null : label()"
      [attr.aria-valuemin]="decorative() ? null : 0"
      [attr.aria-valuemax]="decorative() ? null : 100"
      [attr.aria-valuenow]="decorative() ? null : percent()"
    >
      <span [style.width.%]="percent()"></span>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .text {
        margin: 0 0 var(--kr-space-2) 0;
        font-size: 0.8125rem;
        font-weight: 500;
        line-height: 1.38;
        color: var(--kr-muted);
      }

      .text.done {
        font-weight: 600;
        color: var(--kr-green-700);
      }

      .bar {
        height: 0.375rem;
        overflow: hidden;
        background: var(--kr-track);
        border-radius: 0.1875rem;
      }

      .bar > span {
        display: block;
        height: 100%;
        background: var(--kr-blue-600);
        border-radius: inherit;
      }

      .bar.done > span {
        background: var(--kr-green-700);
      }
    `
  ]
})
export class ProgressComponent {
  readonly owned = input.required<number>();
  readonly total = input.required<number>();
  /** Nombre accesible de la barra. */
  readonly label = input('Progreso');
  readonly decorative = input(false);

  protected readonly percent = computed(() => {
    const total = this.total();
    return total > 0 ? Math.round((this.owned() / total) * 100) : 0;
  });
  protected readonly complete = computed(() => this.total() > 0 && this.owned() >= this.total());
  protected readonly text = computed(() => {
    const owned = this.owned();
    const total = this.total();
    if (total === 0) return 'Sin cromos';
    if (owned === 0) return 'Sin empezar';
    return owned >= total ? `${total} de ${total} · Completo` : `${owned} de ${total}`;
  });
}
