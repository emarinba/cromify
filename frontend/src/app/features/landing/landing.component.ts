import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoSticker } from '../catalog-demo/demo-stickers';
import { DemoStickerFaceComponent } from '../catalog-demo/demo-sticker-face.component';

type SampleState = 'missing' | 'owned' | 'obtained';

interface SampleEntry {
  readonly state: SampleState;
  readonly extras: number;
}

const sample = (id: string, code: string, title: string, sortOrder: number): DemoSticker => ({
  id,
  parentId: null,
  sortOrder,
  visibleCode: code,
  title
});

/** Landing pública de Kromly con una demo interactiva de tres cromos. */
@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink, DemoStickerFaceComponent],
  template: `
    <header class="top">
      <a class="brand" routerLink="/" aria-label="Kromly, inicio">
        <span class="mark" aria-hidden="true">K</span>
        <span>Kromly</span>
      </a>
      <nav class="actions" aria-label="Acceso">
        <a class="kr-btn kr-btn--secondary" routerLink="/entrar" [queryParams]="{ modo: 'login' }">Entrar</a>
        <a class="kr-btn kr-btn--primary" routerLink="/entrar" [queryParams]="{ modo: 'registro' }" aria-label="Crear cuenta gratis">
          <span class="long">Crear cuenta gratis</span>
          <span class="short" aria-hidden="true">Crear cuenta</span>
        </a>
      </nav>
    </header>

    <main id="main-content" tabindex="-1">
      <section class="hero" aria-labelledby="hero-title">
        <div class="hero-copy">
          <p class="eyebrow">Para coleccionistas de cromos</p>
          <h1 id="hero-title">Tus cromos, repetidos y faltantes, <span>sin líos</span>.</h1>
          <p class="lead">
            Marca lo que tienes en dos toques, apunta tus repetidos y copia la lista de faltantes para
            mandarla por WhatsApp. Todo en tu móvil, siempre al día.
          </p>
          <div class="cta-row">
            <a class="kr-btn kr-btn--primary cta" routerLink="/entrar" [queryParams]="{ modo: 'registro' }">Empezar gratis</a>
            <a class="kr-link" routerLink="/catalogo">Explorar catálogo</a>
          </div>
        </div>

        <div class="demo" role="group" aria-labelledby="demo-title">
          <p id="demo-title" class="demo-title">Pruébalo aquí mismo</p>
          <ul class="cards">
            @for (sticker of stickers; track sticker.id) {
              <li>
                <app-demo-sticker-face
                  [sticker]="sticker"
                  [state]="stateOf(sticker.id)"
                  [interactive]="true"
                  [dimmed]="stateOf(sticker.id) !== 'owned'"
                  [extras]="extrasOf(sticker.id)"
                  (missing)="markMissing(sticker.id)"
                  (owned)="markOwned(sticker.id)"
                  (swap)="swap(sticker.id)"
                  (changeExtras)="change(sticker.id, $event.delta)"
                />
              </li>
            }
          </ul>
          <div class="progress">
            <div
              class="bar"
              role="progressbar"
              aria-label="Progreso de la demo"
              aria-valuemin="0"
              aria-valuemax="100"
              [attr.aria-valuenow]="percent()"
            >
              <span class="fill" [style.width.%]="percent()"></span>
            </div>
            <p class="count" role="status" aria-live="polite">
              <strong>{{ owned() }} de {{ stickers.length }}</strong> · {{ percent() }}%
            </p>
          </div>
          <button type="button" class="kr-btn kr-btn--secondary copy" (click)="copyMissing()">
            {{ copied() ? '✓ Copiado' : 'Copiar faltantes' }}
          </button>
          @if (copyFailed()) {
            <p class="fail" role="alert">No se ha podido copiar en este navegador.</p>
          }
        </div>
      </section>

      <section class="steps" aria-labelledby="steps-title">
        <h2 id="steps-title">Cómo funciona</h2>
        <ol>
          <li>
            <span class="num" aria-hidden="true">1</span>
            <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" />
              <path d="M4 5.5V21.5M8.5 7.5h7" />
            </svg>
            <h3>Elige tu álbum</h3>
            <p>Busca en el catálogo el álbum que estás coleccionando y asócialo a tu cuenta.</p>
          </li>
          <li>
            <span class="num" aria-hidden="true">2</span>
            <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="5" y="3" width="14" height="18" rx="2.5" />
              <path d="m9 12 2.2 2.2L15.5 10" />
            </svg>
            <h3>Marca tus cromos</h3>
            <p>Toca «Lo tengo» o «Me falta», suma repetidos y anota los que vas a cambiar.</p>
          </li>
          <li>
            <span class="num" aria-hidden="true">3</span>
            <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="8" y="3" width="11" height="14" rx="2" />
              <path d="M5 8v10a2 2 0 0 0 2 2h8" />
            </svg>
            <h3>Copia y completa</h3>
            <p>Copia tus listas de faltantes y repetidos, pégalas en WhatsApp y cierra cambios.</p>
          </li>
        </ol>
      </section>

      <section class="benefits" aria-labelledby="benefits-title">
        <h2 id="benefits-title">Por qué Kromly</h2>
        <ul>
          <li>
            <h3>Siempre en tu móvil</h3>
            <p>Hecho para usarse con una mano, en la puerta del colegio o en el quiosco.</p>
          </li>
          <li>
            <h3>Listas listas para WhatsApp</h3>
            <p>Faltantes y repetidos en texto limpio, agrupados por sección o por rango.</p>
          </li>
          <li>
            <h3>100 % gratis</h3>
            <p>Sin tarjeta y sin letra pequeña. Crea tu cuenta y empieza a coleccionar.</p>
          </li>
        </ul>
      </section>

      <section class="closing" aria-labelledby="closing-title">
        <h2 id="closing-title">Completa tu álbum de una vez</h2>
        <p>Crea tu cuenta en menos de un minuto.</p>
        <a class="kr-btn kr-btn--primary cta" routerLink="/entrar" [queryParams]="{ modo: 'registro' }">Crear cuenta gratis</a>
      </section>
    </main>

    <footer class="foot">
      <p>© Kromly · Hecho para coleccionistas</p>
    </footer>
  `,
  styles: [
    `
      :host {
        --paper: #f6f5f0;
        --ink: #0f1b33;
        --muted: #51607d;
        --blue: #1d4fd7;
        --orange: #ea580c;
        --green: #16a34a;
        display: block;
        min-height: 100vh;
        color: var(--ink);
        background: var(--paper);
      }

      .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        max-width: 72rem;
        margin-inline: auto;
        padding: 0.75rem 1rem;
      }

      .brand {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        font-family: var(--kr-font-display);
        font-size: 1.25rem;
        font-weight: 700;
        color: var(--ink);
        text-decoration: none;
      }

      .mark {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 2.25rem;
        height: 2.25rem;
        color: #fff;
        background: var(--blue);
        border-radius: 0.625rem;
      }

      .actions {
        display: flex;
        gap: 0.5rem;
      }

      .long {
        display: none;
      }

      main {
        max-width: 72rem;
        margin-inline: auto;
        padding: 0 1rem 2rem;
      }

      main:focus {
        outline: none;
      }

      h1,
      h2,
      h3 {
        font-family: var(--kr-font-display);
        color: var(--ink);
      }

      .hero {
        display: grid;
        gap: 2rem;
        padding-block: 1.5rem 2.5rem;
      }

      .eyebrow {
        margin: 0 0 0.5rem;
        font-size: 0.8125rem;
        font-weight: 600;
        color: var(--orange);
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }

      h1 {
        margin: 0;
        font-size: 2rem;
        line-height: 1.2;
        letter-spacing: -0.01em;
      }

      h1 span {
        color: var(--blue);
      }

      .lead {
        max-width: 34rem;
        margin: 1rem 0 0;
        font-size: 1.0625rem;
        line-height: 1.55;
        color: var(--muted);
      }

      .cta-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem 1.5rem;
        margin-block-start: 1.5rem;
      }

      .cta {
        min-height: 3.25rem;
        padding-inline: 1.75rem;
        font-size: 1.0625rem;
      }

      .demo {
        padding: 1rem;
        background: #fff;
        border: 1px solid #e6e3d6;
        border-radius: 1.5rem;
        box-shadow: 0 12px 28px -12px rgba(15, 27, 51, 0.25);
      }

      .demo-title {
        margin: 0 0 0.75rem;
        font-size: 0.875rem;
        font-weight: 600;
        color: var(--muted);
      }

      .cards {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.5rem;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .cards > li {
        min-width: 0;
      }

      .progress {
        margin-block-start: 1rem;
      }

      .bar {
        height: 0.5rem;
        overflow: hidden;
        background: #e8e6da;
        border-radius: 0.25rem;
      }

      .fill {
        display: block;
        height: 100%;
        background: var(--green);
        transition: width 0.25s ease-out;
      }

      .count {
        margin: 0.375rem 0 0;
        font-size: 0.875rem;
        font-variant-numeric: tabular-nums;
        color: var(--muted);
      }

      .copy {
        width: 100%;
        margin-block-start: 0.75rem;
      }

      .fail {
        margin: 0.5rem 0 0;
        font-size: 0.8125rem;
        color: #c02626;
      }

      section h2 {
        margin: 0 0 1.25rem;
        font-size: 1.5rem;
        line-height: 1.3;
      }

      .steps {
        padding-block: 1.5rem;
      }

      .steps ol,
      .benefits ul {
        display: grid;
        gap: 1rem;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .steps li,
      .benefits li {
        position: relative;
        padding: 1.25rem;
        background: #fff;
        border: 1px solid #e6e3d6;
        border-radius: 1.25rem;
      }

      .steps li svg {
        color: var(--blue);
      }

      .num {
        position: absolute;
        inset-block-start: 1rem;
        inset-inline-end: 1rem;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 1.75rem;
        height: 1.75rem;
        font-size: 0.875rem;
        font-weight: 700;
        color: #fff;
        background: var(--orange);
        border-radius: 50%;
      }

      h3 {
        margin: 0.5rem 0 0.25rem;
        font-size: 1.0625rem;
        line-height: 1.35;
      }

      .steps p,
      .benefits p {
        margin: 0;
        font-size: 0.9375rem;
        line-height: 1.5;
        color: var(--muted);
      }

      .benefits {
        padding-block: 1.5rem;
      }

      .benefits li {
        border-inline-start: 4px solid var(--green);
      }

      .closing {
        margin-block-start: 1.5rem;
        padding: 2rem 1.25rem;
        text-align: center;
        color: #fff;
        background: var(--ink);
        border-radius: 1.5rem;
      }

      .closing h2 {
        margin-block-end: 0.5rem;
        color: #fff;
      }

      .closing p {
        margin: 0 0 1.25rem;
        color: #cfd6e6;
      }

      .foot {
        padding: 1.5rem 1rem 2rem;
        font-size: 0.8125rem;
        text-align: center;
        color: var(--muted);
      }

      .foot p {
        margin: 0;
      }

      @media (min-width: 30rem) {
        .long {
          display: inline;
        }

        .short {
          display: none;
        }
      }

      @media (min-width: 48rem) {
        .top {
          padding: 1rem 2rem;
        }

        main {
          padding-inline: 2rem;
        }

        h1 {
          font-size: 2.75rem;
        }

        .steps ol,
        .benefits ul {
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 1.5rem;
        }

        .demo {
          justify-self: center;
          width: 100%;
          max-width: 40rem;
          padding: 1.5rem;
        }

        .cards {
          gap: 1rem;
        }
      }

      @media (min-width: 64rem) {
        .hero {
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr);
          align-items: center;
          gap: 3rem;
          padding-block: 3rem 4rem;
        }

        h1 {
          font-size: 3.25rem;
        }

        .demo {
          max-width: none;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .fill {
          transition: none;
        }
      }
    `
  ]
})
export class LandingComponent {
  protected readonly stickers: readonly DemoSticker[] = [
    sample('demo-1', '07', 'Capitán', 10),
    sample('demo-2', '12', 'Portero', 20),
    sample('demo-3', '23', 'Estadio', 30)
  ];

  private readonly entries = signal<Readonly<Record<string, SampleEntry>>>({
    'demo-1': { state: 'owned', extras: 1 },
    'demo-2': { state: 'missing', extras: 0 },
    'demo-3': { state: 'missing', extras: 0 }
  });

  protected readonly copied = signal(false);
  protected readonly copyFailed = signal(false);
  private copiedTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly owned = computed(
    () => this.stickers.filter((sticker) => this.entries()[sticker.id]?.state === 'owned').length
  );
  protected readonly percent = computed(() => Math.round((this.owned() / this.stickers.length) * 100));

  protected stateOf(id: string): SampleState {
    return this.entries()[id]?.state ?? 'missing';
  }

  protected extrasOf(id: string): number {
    return this.entries()[id]?.extras ?? 0;
  }

  private set(id: string, entry: SampleEntry): void {
    this.entries.update((current) => ({ ...current, [id]: entry }));
  }

  /** «Lo tengo»: pasa a tenido sin sumar repetidos (también al recibir un cambiado). */
  protected markOwned(id: string): void {
    const current = this.entries()[id];
    if (!current || current.state === 'owned') return;
    this.set(id, { state: 'owned', extras: current.extras });
  }

  /** «Me falta»: conserva los repetidos guardados. */
  protected markMissing(id: string): void {
    const current = this.entries()[id];
    if (!current || current.state === 'missing') return;
    this.set(id, { state: 'missing', extras: current.extras });
  }

  protected swap(id: string): void {
    const current = this.entries()[id];
    if (!current || current.state !== 'missing') return;
    this.set(id, { state: 'obtained', extras: current.extras });
  }

  protected change(id: string, delta: 1 | -1): void {
    const current = this.entries()[id];
    if (!current || current.state !== 'owned') return;
    this.set(id, { state: 'owned', extras: Math.max(0, current.extras + delta) });
  }

  protected async copyMissing(): Promise<void> {
    const missing = this.stickers.filter((sticker) => this.stateOf(sticker.id) === 'missing');
    const text = missing.length
      ? `Me faltan (${missing.length}) de «Álbum de prueba»: ${missing.map((s) => s.visibleCode).join(', ')}`
      : 'No me falta ningún cromo de «Álbum de prueba».';
    this.copyFailed.set(false);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      this.copyFailed.set(true);
      return;
    }
    this.copied.set(true);
    if (this.copiedTimer !== undefined) clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => this.copied.set(false), 2000);
  }
}
