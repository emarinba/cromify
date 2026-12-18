import { Component, computed, input, output, signal } from '@angular/core';
import { Sticker } from './stickers';

type CardState = 'missing' | 'owned' | 'obtained' | 'catalog';

/**
 * Cara única del cromo (3:4 vertical) para Colección, Álbum físico y álbumes no asociados.
 * - Con foto: a sangre, con banda inferior (número y nombre). Sin foto: número grande y nombre debajo.
 * - `interactive` = true (solo Colección asociada): franjas ✕ / ✓ y un único slot central de acción
 *   de tamaño fijo, que aloja «Cambiar», «Cambiado» o el control de repetidos «− N +».
 * - `interactive` = false: mismo cromo, mismas medidas, sin franjas ni slot (solo consulta).
 */
@Component({
  selector: 'app-sticker-face',
  standalone: true,
  host: {
    '[attr.data-state]': 'state()',
    '[attr.data-interactive]': "interactive() ? '' : null",
    '[attr.data-compact]': "compact() ? '' : null",
    '[attr.data-dense]': "dense() ? '' : null"
  },
  template: `
    <div class="art" [class.dim]="dimmed()">
      @if (hasPhoto()) {
        <img
          class="photo"
          [src]="sticker().photoUrl"
          [alt]="sticker().title"
          loading="lazy"
          (error)="photoFailed.set(true)"
        />
      } @else {
        <div class="placeholder" aria-hidden="true">
          <span class="art-code">{{ sticker().visibleCode ?? '–' }}</span>
          @if (sticker().title) {
            <span class="art-name">{{ sticker().title }}</span>
          }
        </div>
      }
    </div>

    @if (hasPhoto()) {
      <p class="band">
        <span class="num">{{ sticker().visibleCode ?? '–' }}</span>
        <span class="name">{{ sticker().title }}</span>
      </p>
    }

    @if (pending(); as p) {
      <span
        class="pill"
        role="img"
        [style.--trade]="p.color"
        [attr.title]="'Cambio con ' + p.name"
        [attr.aria-label]="'Cambio con ' + p.name"
      >
        <i aria-hidden="true"></i>
        <b aria-hidden="true">{{ p.name }}</b>
      </span>
    }

    @if (!interactive() && state() !== 'catalog') {
      <span class="sr-only">{{ stateLabel() }}</span>
    }

    @if (interactive()) {
      <button
        type="button"
        class="strip miss"
        data-action="miss"
        [attr.aria-pressed]="state() === 'missing'"
        [attr.aria-label]="missLabel()"
        (click)="onMiss($event)"
      >
        <span aria-hidden="true">✕</span>
      </button>

      <button
        type="button"
        class="strip have"
        data-action="have"
        [attr.aria-pressed]="state() === 'owned'"
        [attr.aria-label]="haveLabel()"
        (click)="onHave($event)"
      >
        <span aria-hidden="true">✓</span>
      </button>

      <div class="slot">
        @if (state() === 'owned') {
          <div class="qty" role="group" [attr.aria-label]="'Repetidos de ' + sticker().title">
            <button
              type="button"
              class="step"
              data-action="dec"
              [disabled]="extras() === 0"
              [attr.aria-label]="'Quitar un repetido de ' + sticker().title"
              (click)="onDec($event)"
            >
              −
            </button>
            <output [attr.aria-label]="'Repetidos de ' + sticker().title">{{ extras() }}</output>
            <button
              type="button"
              class="step"
              data-action="inc"
              [attr.aria-label]="'Añadir un repetido de ' + sticker().title"
              (click)="onInc($event)"
            >
              +
            </button>
          </div>
        } @else {
          <button
            type="button"
            class="swap"
            data-action="swap"
            [class.active]="state() === 'obtained'"
            [attr.aria-pressed]="state() === 'obtained'"
            [disabled]="state() === 'obtained'"
            [attr.aria-label]="swapLabel()"
            (click)="onSwap($event)"
          >
            {{ state() === 'obtained' ? 'Cambiado' : 'Cambiar' }}
          </button>
        }
      </div>
    }
  `,
  styles: [
    `
      :host {
        --missing: #c5221f;
        --owned: #0b6b3a;
        --obtained: #f97316;
        --qty: #1d4ed8;
        --strip: 1.625rem;
        --slot-w: 6.5rem;
        --slot-h: 2rem;
        --slot-gap: 0.3125rem;
        --step-w: 1.75rem;
        --fs-slot: 0.8125rem;
        --fs-qty: 0.9375rem;
        --fs-step: 1.25rem;
        position: relative;
        display: block;
        box-sizing: border-box;
        width: 100%;
        aspect-ratio: 3 / 4;
        overflow: hidden;
        color: #202124;
        background: #f1f3f4;
        border: 2px solid #bdc1c6;
        border-radius: 0.875rem;
        transition: background-color 150ms ease, border-color 150ms ease;
      }

      /* Estados con borde de 2 px y tinte de fondo: «Me falta» rojo, «Tengo» verde vivo, «Cambiado» naranja. */
      :host([data-state='missing']) {
        background: #fee8e8;
        border-color: #ef4444;
      }

      :host([data-state='owned']) {
        background: #d9f7e6;
        border-color: #16a34a;
      }

      :host([data-state='obtained']) {
        background: #ffedd5;
        border-color: #f97316;
      }

      /* Cromo sin foto, más compacto: casi cuadrado en lugar de 3/4 (el libro y la variante densa no cambian). */
      :host(:not([data-compact]):not([data-dense])) {
        aspect-ratio: 1 / 1;
      }

      :host([data-interactive]:not([data-compact]):not([data-dense])) .placeholder {
        padding-block: 1.5rem calc(var(--slot-h) + var(--slot-gap) + 0.25rem);
        gap: 0.125rem;
      }

      :host([data-state='missing']:not([data-interactive])) {
        border-style: dashed;
      }

      /* Álbum físico: mismo cromo, mismas proporciones y tipografía; solo se ajusta al hueco (alto o ancho, lo que limite). */
      :host([data-compact]) {
        width: auto;
        height: min(100cqh, calc(100cqw * 4 / 3));
      }

      .art {
        position: absolute;
        inset: 0;
        background: repeating-linear-gradient(45deg, #f1f3f4, #f1f3f4 6px, #e3e5e8 6px, #e3e5e8 12px);
        transition: opacity 150ms ease;
      }

      /* En estados con color, el fondo tintado del host se ve a través del arte sin foto. */
      :host([data-state='missing']) .art,
      :host([data-state='owned']) .art,
      :host([data-state='obtained']) .art {
        background: transparent;
      }

      .art.dim {
        opacity: 0.45;
      }

      :host([data-state='missing']:not([data-interactive])) .art {
        filter: grayscale(1);
      }

      .photo {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      .placeholder {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.25rem;
        height: 100%;
        padding: 0 var(--strip);
        text-align: center;
      }

      :host(:not([data-interactive])) .placeholder {
        padding: 0 0.5rem;
      }

      .art-code {
        font-size: 1.75rem;
        font-weight: 800;
        line-height: 1;
        color: #202124;
      }

      .art-name {
        max-width: 100%;
        min-width: 0;
        font-size: 0.8125rem;
        line-height: 1.2;
        color: #3c4043;
        text-align: center;
        text-wrap: balance;
        overflow-wrap: break-word;
        hyphens: auto;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        line-clamp: 2;
        overflow: hidden;
      }

      .band {
        position: absolute;
        inset-inline: 0;
        bottom: 0;
        z-index: 1;
        display: flex;
        flex-direction: column;
        gap: 0.0625rem;
        margin: 0;
        padding: 1.25rem 0.5rem 0.375rem;
        line-height: 1.15;
        text-align: center;
        text-wrap: balance;
        color: #fff;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6);
        background: linear-gradient(to top, rgba(0, 0, 0, 0.82), rgba(0, 0, 0, 0));
        pointer-events: none;
      }

      :host([data-interactive]) .band {
        padding-inline: calc(var(--strip) + 0.375rem);
      }

      .num {
        font-size: 0.875rem;
        font-weight: 800;
      }

      .name {
        min-width: 0;
        font-size: 0.8125rem;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        line-clamp: 2;
        overflow: hidden;
        overflow-wrap: break-word;
        hyphens: auto;
      }

      /* Píldora del cambio: punto de color + nombre corto, centrada entre las franjas. */
      .pill {
        position: absolute;
        top: 0.375rem;
        left: 50%;
        z-index: 2;
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        box-sizing: border-box;
        max-width: calc(100% - 2 * var(--strip) - 0.5rem);
        padding: 0.125rem 0.375rem 0.125rem 0.25rem;
        color: #202124;
        pointer-events: none;
        background: rgba(255, 255, 255, 0.95);
        border: 1.5px solid var(--trade);
        border-radius: 999px;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
        transform: translateX(-50%);
      }

      .pill i {
        flex: none;
        width: 0.625rem;
        height: 0.625rem;
        background: var(--trade);
        border-radius: 50%;
      }

      .pill b {
        min-width: 0;
        overflow: hidden;
        font-size: 0.6875rem;
        font-weight: 700;
        line-height: 1.2;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }

      .strip {
        position: absolute;
        top: 0;
        bottom: 0;
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        width: var(--strip);
        padding: 0;
        font: inherit;
        font-size: 1.25rem;
        font-weight: 600;
        color: #fff;
        cursor: pointer;
        touch-action: manipulation;
        border: 0;
        border-radius: 0;
        opacity: 0.4;
        transition: opacity 150ms ease;
      }

      .strip.miss {
        left: 0;
        background: var(--missing);
      }

      .strip.have {
        right: 0;
        background: var(--owned);
      }

      .strip[aria-pressed='true'] {
        opacity: 1;
      }

      .strip:hover,
      .strip:focus-visible {
        opacity: 0.75;
      }

      .strip[aria-pressed='true']:hover {
        opacity: 1;
      }

      /* Slot fijo: mismas medidas exactas para «Cambiar», «Cambiado» y «− N +». */
      .slot {
        position: absolute;
        bottom: var(--slot-gap);
        left: 50%;
        z-index: 3;
        box-sizing: border-box;
        flex: none;
        width: var(--slot-w);
        min-width: var(--slot-w);
        height: var(--slot-h);
        min-height: var(--slot-h);
        transform: translateX(-50%);
      }

      :host([data-interactive]) .band {
        padding-bottom: calc(var(--slot-h) + 0.75rem);
      }

      .slot > * {
        box-sizing: border-box;
        width: 100%;
        height: 100%;
        margin: 0;
      }

      .swap {
        padding: 0 0.375rem;
        font: inherit;
        font-size: var(--fs-slot);
        font-weight: 700;
        line-height: 1;
        color: #202124;
        cursor: pointer;
        touch-action: manipulation;
        background: rgba(255, 255, 255, 0.92);
        border: 2px solid #80868b;
        border-radius: 0.625rem;
      }

      .swap.active,
      .swap.active:disabled {
        color: #fff;
        cursor: default;
        background: var(--obtained);
        border-color: var(--obtained);
        opacity: 1;
      }

      .qty {
        display: grid;
        grid-template-columns: var(--step-w) minmax(0, 1fr) var(--step-w);
        align-items: stretch;
        overflow: hidden;
        color: #fff;
        background: var(--qty);
        border: 2px solid var(--qty);
        border-radius: 0.625rem;
      }

      /* El número solo muestra la cantidad: fondo blanco plano con borde sutil, sin aspecto de botón. */
      .qty output {
        display: flex;
        align-items: center;
        justify-content: center;
        color: #202124;
        background: #fff;
        border-inline: 1px solid rgba(29, 78, 216, 0.35);
        font-size: var(--fs-qty);
        font-weight: 800;
        line-height: 1;
        font-variant-numeric: tabular-nums;
      }

      .step {
        padding: 0;
        font: inherit;
        font-size: var(--fs-step);
        line-height: 1;
        color: #fff;
        cursor: pointer;
        touch-action: manipulation;
        background: rgba(255, 255, 255, 0.14);
        border: 0;
      }

      .step:hover:not(:disabled) {
        background: rgba(255, 255, 255, 0.3);
      }

      .step:disabled {
        cursor: not-allowed;
        opacity: 0.45;
      }

      /* Móvil (2 columnas, cromo de ~160–190 px): franjas y slot proporcionales, también de tamaño fijo. El libro (compact) no cambia. */
      @media (max-width: 39.99rem) {
        :host(:not([data-compact])) {
          --strip: 1.5rem;
          --slot-w: calc(100% - 3.75rem);
          --slot-h: 2rem;
          --slot-gap: 0.3125rem;
          --step-w: 1.625rem;
          --fs-slot: 0.75rem;
          --fs-qty: 0.875rem;
          --fs-step: 1.125rem;
          border-radius: 0.625rem;
        }

        :host(:not([data-compact])) .strip {
          font-size: 1.125rem;
        }

        :host(:not([data-compact])) .slot {
          min-width: 4rem;
        }

        :host(:not([data-compact])) .swap {
          padding: 0 0.125rem;
          border-width: 1.5px;
          border-radius: 0.5rem;
        }

        :host(:not([data-compact])) .qty {
          border-width: 1.5px;
          border-radius: 0.5rem;
        }

        :host(:not([data-compact])) .art-code {
          font-size: 1.625rem;
        }

        :host(:not([data-compact])) .art-name {
          font-size: 0.75rem;
          -webkit-line-clamp: 2;
          line-clamp: 2;
        }

        :host(:not([data-compact])) .band {
          padding-top: 1.25rem;
        }

        :host(:not([data-compact])) .num {
          font-size: 0.8125rem;
        }

        :host(:not([data-compact])) .name {
          font-size: 0.75rem;
          -webkit-line-clamp: 2;
          line-clamp: 2;
        }
      }

    /* Variante densa a petición (atributo data-dense), idéntica a la de móvil. */
      :host([data-dense]) {
        --strip: 1.25rem;
        --slot-w: calc(100% - 3rem);
        --slot-h: 1.85rem;
        --slot-gap: 0.25rem;
        --step-w: 1.25rem;
        --fs-slot: 0.6875rem;
        --fs-qty: 0.75rem;
        --fs-step: 1rem;
        border-radius: 0.625rem;
      }

      :host([data-dense]) .strip {
        font-size: 0.9375rem;
      }

      :host([data-dense]) .slot {
        min-width: 3.25rem;
      }

      :host([data-dense]) .swap {
        padding: 0 0.125rem;
        border-width: 1.5px;
        border-radius: 0.5rem;
      }

      :host([data-dense]) .qty {
        border-width: 1.5px;
        border-radius: 0.5rem;
      }

      :host([data-dense]) .art-code {
        font-size: 1.5rem;
      }

      :host([data-dense]) .art-name {
        font-size: 0.6875rem;
        -webkit-line-clamp: 2;
        line-clamp: 2;
      }

      :host([data-dense]) .band {
        padding-top: 1rem;
      }

      :host([data-dense]) .num {
        font-size: 0.75rem;
      }

      :host([data-dense]) .name {
        font-size: 0.6875rem;
        -webkit-line-clamp: 2;
        line-clamp: 2;
      }

      button:focus-visible {
        outline: 3px solid #1d4fd7;
        outline-offset: -3px;
      }
    `
  ]
})
export class StickerFaceComponent {
  readonly sticker = input.required<Sticker>();
  /** Estado del cromo: missing, owned, obtained, o catalog (vista sin edición). */
  readonly state = input<CardState>('catalog');
  /** true si el usuario puede interactuar con los controles. */
  readonly interactive = input(false);
  /** true si es modo compacto (álbum físico). */
  readonly compact = input(false);
  /** Variante pequeña (franjas y slot reducidos) para cromos de ~7–9 rem de ancho, sea cual sea la pantalla. */
  readonly dense = input(false);
  /** Atenúa el arte si el cromo no se tiene (solo con álbum asociado). */
  readonly dimmed = input(false);
  /** Cambio pendiente (cromo «Cambiado»). */
  readonly pending = input<{ readonly name: string; readonly color: string } | undefined>(undefined);
  /** Cantidad de repetidos (solo si state === 'owned'). */
  readonly extras = input(0);

  /* Eventos emitidos */
  readonly missing = output<{ event: Event }>();
  readonly owned = output<{ event: Event }>();
  readonly obtained = output<void>();
  readonly changeExtras = output<{ delta: 1 | -1; event: Event }>();
  readonly swap = output<{ event: Event }>();

  /** Si la foto falla al cargar se usa el placeholder: nunca una imagen rota. */
  protected readonly photoFailed = signal(false);

  protected readonly hasPhoto = computed(() => !!this.sticker().photoUrl && !this.photoFailed());

  protected stateLabel(): string {
    const state = this.state();
    return state === 'owned' ? 'Lo tengo' : state === 'obtained' ? 'Cambiado' : 'Me falta';
  }

  protected missLabel(): string {
    return this.state() === 'obtained' ? `Volver a «Me falta»: ${this.sticker().title}` : `Me falta ${this.sticker().title}`;
  }

  protected haveLabel(): string {
    return this.state() === 'obtained' ? `Recibido, lo tengo: ${this.sticker().title}` : `Lo tengo ${this.sticker().title}`;
  }

  protected swapLabel(): string {
    const pending = this.pending();
    return pending
      ? `Cambiado con ${pending.name}, pendiente de recibir: ${this.sticker().title}`
      : `Cambiar ${this.sticker().title}`;
  }

  protected onMiss(event: Event): void {
    this.missing.emit({ event });
  }

  protected onHave(event: Event): void {
    this.owned.emit({ event });
  }

  protected onDec(event: Event): void {
    this.changeExtras.emit({ delta: -1, event });
  }

  protected onInc(event: Event): void {
    this.changeExtras.emit({ delta: 1, event });
  }

  protected onSwap(event: Event): void {
    this.swap.emit({ event });
  }
}
