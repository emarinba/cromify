import { Component, computed, input, output, signal, HostBinding } from '@angular/core';
import { DemoSticker } from './demo-stickers';

type CardState = 'missing' | 'owned' | 'obtained' | 'catalog';

/**
 * Ficha completa del cromo: foto (o placeholder), código, nombre y controles.
 * Adaptable a vista normal y álbum físico (modo compacto).
 * Mantiene las tiras laterales (✕ rojo, ✓ verde) en ambas vistas.
 * En modo compacto se adapta el tamaño de elementos al hueco pequeño sin eliminar funcionalidades.
 */
@Component({
  selector: 'app-demo-sticker-face',
  standalone: true,
  template: `
    @if (showStrips()) {
      <button
        type="button"
        class="strip miss"
        data-action="miss"
        [disabled]="!interactive()"
        [attr.aria-pressed]="state() === 'missing'"
        [attr.aria-label]="missLabel()"
        (click)="onMiss($event)"
      >
        <span aria-hidden="true">✕</span>
      </button>
    }

    <div class="body">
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

      @if (state() === 'obtained') {
        <span class="badge-obtained">Cambiado</span>
      }

      @if (showExtrasFull()) {
        <div class="qty">
          <span class="qty-label">Repetido</span>
          <div class="qty-controls">
            <button
              type="button"
              class="step"
              data-action="dec"
              [disabled]="!interactive() || state() === 'obtained' || extraOf() === 0"
              [attr.aria-label]="'Quitar un repetido de ' + sticker().title"
              (click)="onDec($event)"
            >
              −
            </button>
            <output [attr.aria-label]="'Repetidos de ' + sticker().title">{{ extraOf() }}</output>
            <button
              type="button"
              class="step"
              data-action="inc"
              [disabled]="!interactive() || state() !== 'owned'"
              [attr.aria-label]="'Añadir un repetido de ' + sticker().title"
              (click)="onInc($event)"
            >
              +
            </button>
          </div>
        </div>
      }

      @if (showExtrasSingleButton()) {
        <button
          type="button"
          class="step add-first-extra"
          data-action="inc"
          [disabled]="!interactive() || state() !== 'owned'"
          [attr.aria-label]="'Añadir el primer repetido de ' + sticker().title"
          (click)="onInc($event)"
        >
          +
        </button>
      }

      @if (showSwap()) {
        <button
          type="button"
          class="swap"
          data-action="swap"
          [class.active]="state() === 'obtained'"
          [attr.aria-pressed]="state() === 'obtained'"
          [disabled]="!interactive() || state() === 'obtained'"
          [attr.aria-label]="swapLabel()"
          (click)="onSwap($event)"
        >
          {{ state() === 'obtained' ? 'Cambiado' : 'Cambiar' }}
        </button>
      }
    </div>

    @if (showStrips()) {
      <button
        type="button"
        class="strip have"
        data-action="have"
        [disabled]="!interactive()"
        [attr.aria-pressed]="state() === 'owned'"
        [attr.aria-label]="haveLabel()"
        (click)="onHave($event)"
      >
        <span aria-hidden="true">✓</span>
      </button>
    }

    @if (compact() && interactive()) {
      <div class="state-label">{{ stateLabel() }}</div>
    }
  `,
  styles: [
    `
      :host {
        --missing: #c5221f;
        --owned: #0b6b3a;
        --obtained: #e65100;
        display: grid;
        grid-template-columns: 2.25rem minmax(0, 1fr) 2.25rem;
        height: 100%;
        color: #202124;
        background: #fff;
        border: 2px solid #bdc1c6;
        border-radius: 0.875rem;
        overflow: hidden;
      }

      :host([data-state='missing']) {
        background: #fdecea;
        border-color: #f0b4b1;
      }

      :host([data-state='owned']) {
        background: #e6f4ea;
        border-color: #a8d5b8;
      }

      :host([data-state='obtained']) {
        background: #fff3e6;
        border-color: var(--obtained);
      }

      :host([data-state='catalog']) {
        grid-template-columns: minmax(0, 1fr);
      }

      /* Modo neutral (sin edición) */
      :host:not([data-interactive]) {
        grid-template-columns: minmax(0, 1fr);
      }

      .strip {
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 100%;
        padding: 0;
        font: inherit;
        font-size: 1.25rem;
        font-weight: 600;
        color: #fff;
        cursor: pointer;
        touch-action: manipulation;
        border: 0;
        border-radius: 0;
        opacity: 0.22;
        transition: opacity 0.15s;
      }

      .strip[aria-pressed='true'] {
        opacity: 1;
      }

      .strip:hover,
      .strip:focus-visible {
        opacity: 0.7;
      }

      .strip[aria-pressed='true']:hover {
        opacity: 1;
      }

      .strip.miss {
        background: var(--missing);
      }

      .strip.have {
        background: var(--owned);
      }

      .body {
        display: grid;
        grid-template-areas: 'art' 'meta' 'action';
        align-content: start;
        gap: 0.375rem;
        min-width: 0;
        padding: 0.5rem 0.375rem;
      }

      .body > * {
        min-width: 0;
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

      .badge-obtained {
        grid-area: action;
        display: inline-block;
        padding: 0.25rem 0.625rem;
        font-size: 0.75rem;
        font-weight: 700;
        color: #9a4a00;
        background: #fff3e6;
        border: 1px solid var(--obtained);
        border-radius: 0.375rem;
        text-align: center;
      }

      .qty {
        grid-area: action;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.25rem;
        padding: 0.125rem;
        background: rgba(255, 255, 255, 0.75);
        border-radius: 0.5rem;
      }

      .qty output {
        min-width: 1.5rem;
        font-size: 1.375rem;
        font-weight: 800;
        text-align: center;
      }

      .step {
        width: 2.5rem;
        height: 2.5rem;
        padding: 0;
        font: inherit;
        font-size: 1.375rem;
        line-height: 1;
        color: #202124;
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 1px solid #80868b;
        border-radius: 0.5rem;
      }

      .step:disabled {
        color: #9aa0a6;
        cursor: not-allowed;
        border-color: #dadce0;
      }

      .add-first-extra {
        grid-area: action;
      }

      .swap {
        grid-area: action;
        min-height: 2.75rem;
        padding: 0 0.5rem;
        font: inherit;
        font-size: 0.9375rem;
        font-weight: 700;
        color: var(--obtained);
        cursor: pointer;
        touch-action: manipulation;
        background: #fff;
        border: 2px solid var(--obtained);
        border-radius: 0.625rem;
      }

      .swap.active {
        color: #fff;
        background: var(--obtained);
      }

      .compact-controls {
        display: none;
        align-items: center;
        justify-content: space-between;
        gap: 0.25rem;
        flex: 0 0 auto;
      }

      .compact-controls .state {
        font-size: 0.75rem;
        font-weight: 700;
        text-align: center;
      }

      .compact-controls .step {
        width: 2.75rem;
        height: 2.25rem;
        font-size: 1.125rem;
        color: #fff;
        border: 0;
        border-radius: 0.375rem;
        opacity: 0.35;
      }

      .compact-controls .step[aria-pressed='true'] {
        opacity: 1;
      }

      .compact-controls .step:hover,
      .compact-controls .step:focus-visible {
        opacity: 0.8;
      }

      .compact-controls .miss {
        background: var(--missing);
      }

      .compact-controls .have {
        background: var(--owned);
      }

      /* Modo compacto (hueco del álbum físico): mantener estructura 3 columnas pero más pequeño */
      :host([data-compact]) {
        grid-template-columns: 1.5rem minmax(0, 1fr) 1.5rem;
        gap: 0;
        height: 100%;
        border-radius: 0.5rem;
      }

      :host([data-compact]) .strip {
        font-size: 1rem;
        opacity: 0.4;
      }

      :host([data-compact]) .strip[aria-pressed='true'] {
        opacity: 1;
      }

      :host([data-compact]) .body {
        display: grid;
        grid-template-areas: 'art' 'meta' 'action';
        align-content: start;
        gap: 0.25rem;
        min-width: 0;
        padding: 0.25rem;
      }

      :host([data-compact]) .art {
        flex: none;
        aspect-ratio: 3 / 4;
        max-height: 4.75rem;
      }

      :host([data-compact]) .meta {
        flex-wrap: nowrap;
        gap: 0 0.25rem;
      }

      :host([data-compact]) .name {
        flex: 1 1 auto;
        min-width: 0;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        line-clamp: 2;
        overflow: hidden;
        font-size: 0.75rem;
      }

      :host([data-compact]) .qty {
        grid-area: action;
        flex-direction: column;
        align-items: stretch;
        gap: 0.25rem;
        padding: 0.125rem;
        background: transparent;
        border-radius: 0.375rem;
      }

      :host([data-compact]) .qty-label {
        font-size: 0.65rem;
        font-weight: 600;
        color: #3c4043;
      }

      :host([data-compact]) .qty-controls {
        display: flex;
        gap: 0.25rem;
      }

      :host([data-compact]) .qty .step {
        width: 1.75rem;
        height: 1.75rem;
        font-size: 1rem;
      }

      :host([data-compact]) .qty output {
        font-size: 1.125rem;
        min-width: 1.5rem;
      }

      :host([data-compact]) .add-first-extra {
        width: 1.75rem;
        height: 1.75rem;
        font-size: 1rem;
      }

      :host([data-compact]) .swap {
        grid-area: action;
        min-height: 2.25rem;
        padding: 0 0.375rem;
        font-size: 0.8125rem;
        font-weight: 600;
      }

      :host([data-compact]) .state-label {
        display: none;
      }

      :host([data-compact]) .badge-obtained {
        grid-area: auto;
        padding: 0.2rem 0.5rem;
        font-size: 0.7rem;
      }

      @container (min-width: 17rem) {
        :host(:not([data-compact])) .body {
          grid-template-columns: 6rem minmax(0, 1fr);
          grid-template-areas: 'art meta' 'art action';
          align-items: start;
        }
      }

      @media (min-width: 40rem) {
        :host([data-compact]) {
          --unit: 5.25rem;
        }
      }
    `
  ]
})
export class DemoStickerFaceComponent {
  readonly sticker = input.required<DemoSticker>();
  /** Estado del cromo: missing, owned, obtained, o catalog (vista sin edición). */
  readonly state = input<CardState>('catalog');
  /** true si el usuario puede interactuar con los controles. */
  readonly interactive = input(false);
  /** true si es modo compacto (álbum físico). */
  readonly compact = input(false);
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

  @HostBinding('attr.data-state')
  readonly dataState = computed(() => this.state());

  @HostBinding('attr.data-interactive')
  readonly dataInteractive = computed(() => this.interactive() ? '' : null);

  @HostBinding('attr.data-compact')
  readonly dataCompact = computed(() => this.compact() ? '' : null);

  protected readonly showStrips = () => this.interactive();
  protected readonly showExtrasFull = () => this.interactive() && this.state() === 'owned' && this.extras() > 0;
  protected readonly showExtrasSingleButton = () => this.interactive() && this.state() === 'owned' && this.extras() === 0;
  protected readonly showSwap = () => this.interactive() && this.state() === 'missing';

  protected extraOf(): number {
    return this.extras();
  }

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
