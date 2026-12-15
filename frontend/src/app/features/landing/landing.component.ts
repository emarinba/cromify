import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Sticker } from '../catalog/stickers';
import { StickerFaceComponent } from '../catalog/sticker-face.component';
import { AppFooterComponent } from '../../shared/ui/app-footer.component';
import { BrandLogoComponent } from '../../shared/ui/brand-logo/brand-logo.component';

type SampleState = 'missing' | 'owned' | 'obtained';

interface SampleEntry {
  readonly state: SampleState;
  readonly extras: number;
}

interface Sample {
  readonly sticker: Sticker;
  readonly section: string;
}

const sample = (id: string, code: string, title: string, sortOrder: number, section: string): Sample => ({
  sticker: { id, parentId: null, sortOrder, visibleCode: code, title },
  section
});

const ALBUM_TITLE = 'Álbum de ejemplo';

/** Landing pública de Kromly: demo interactiva con el cromo real de la aplicación. */
@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [AppFooterComponent, BrandLogoComponent, RouterLink, StickerFaceComponent],
  template: `
    <header class="top">
      <div class="top-inner">
        <a class="brand" routerLink="/" aria-label="Kromly, inicio">
          <app-brand-logo size="md" />
        </a>
        <nav class="links" aria-label="Secciones de la página">
          <a href="#como-funciona" (click)="goTo('como-funciona', $event)">Cómo funciona</a>
          <a href="#funciones" (click)="goTo('funciones', $event)">Funciones</a>
        </nav>
        <nav class="actions" aria-label="Acceso">
          <a class="kr-btn kr-btn--secondary" routerLink="/entrar" [queryParams]="{ modo: 'login' }">Entrar</a>
          <a class="kr-btn primary" routerLink="/entrar" [queryParams]="{ modo: 'registro' }" aria-label="Crear cuenta gratis">
            <span class="long">Crear cuenta gratis</span>
            <span class="short" aria-hidden="true">Crear cuenta</span>
          </a>
        </nav>
      </div>
    </header>

    @if (accountDeleted) {
      <p class="deleted-note" role="status">Tu cuenta y tus datos se han eliminado correctamente.</p>
    }
    <main id="main-content" tabindex="-1">
      <section class="hero" aria-labelledby="hero-title">
        <div class="hero-copy">
          <p class="eyebrow">Para coleccionistas de cromos y cartas</p>
          <h1 id="hero-title">Tu álbum completo, <span>bajo control</span> en cada sobre.</h1>
          <p class="lead">
            Lleva al día lo que tienes, tus repetidos y los cromos que ya has cambiado. Comparte tu enlace al instante.
          </p>
          <div class="cta-row">
            <a class="kr-btn primary cta" routerLink="/entrar" [queryParams]="{ modo: 'registro' }">Crear cuenta gratis</a>
            <a class="kr-btn kr-btn--secondary cta" routerLink="/catalogo">Explorar catálogo</a>
          </div>
          <ul class="proof">
            <li>Sin hojas de cálculo</li>
            <li>Listo en móvil y ordenador</li>
            <li>Acceso instantáneo</li>
          </ul>
        </div>

        <div class="album" role="group" aria-labelledby="demo-title">
          <div class="album-head">
            <p id="demo-title" class="album-title">{{ albumTitle }}</p>
            <p class="album-hint">Pruébalo: toca los botones de cada cromo.</p>
          </div>

          <ul class="cards">
            @for (item of samples; track item.sticker.id) {
              <li>
                <app-sticker-face
                  [sticker]="item.sticker"
                  [state]="stateOf(item.sticker.id)"
                  [interactive]="true"
                  [dense]="true"
                  [dimmed]="stateOf(item.sticker.id) !== 'owned'"
                  [extras]="extrasOf(item.sticker.id)"
                  (missing)="markMissing(item.sticker.id)"
                  (owned)="markOwned(item.sticker.id)"
                  (swap)="swap(item.sticker.id)"
                  (changeExtras)="change(item.sticker.id, $event.delta)"
                />
              </li>
            }
          </ul>

          <div class="progress">
            <div
              class="bar"
              role="progressbar"
              aria-label="Progreso del álbum de ejemplo"
              aria-valuemin="0"
              aria-valuemax="100"
              [attr.aria-valuenow]="percent()"
            >
              <span class="fill" [style.width.%]="percent()"></span>
            </div>
            <p class="count" role="status" aria-live="polite">
              <strong>{{ owned() }} de {{ samples.length }} cromos</strong> · {{ percent() }}%
            </p>
          </div>

          <ul class="pills" aria-label="Resumen">
            <li class="pill have"><strong>{{ owned() }}</strong> Tengo</li>
            <li class="pill miss"><strong>{{ missingCount() }}</strong> Faltan</li>
            <li class="pill dup"><strong>{{ duplicateCount() }}</strong> Repes</li>
            <li class="pill swap"><strong>{{ swappedCount() }}</strong> Cambiados</li>
          </ul>

          <button type="button" class="kr-btn kr-btn--secondary copy" (click)="copyMissing()">
            {{ copied() ? '✓ Copiado' : 'Copiar lista de faltantes' }}
          </button>
          <pre class="preview" aria-label="Vista previa de la lista">{{ listText() }}</pre>
          @if (copyFailed()) {
            <p class="fail" role="alert">No se ha podido copiar en este navegador.</p>
          }
        </div>
      </section>

      <section id="como-funciona" class="block" aria-labelledby="steps-title">
        <h2 id="steps-title">Cómo funciona en 3 pasos</h2>
        <ol class="grid grid--3">
          <li class="tile-card">
            <span class="num" aria-hidden="true">1</span>
            <h3>Elige tu álbum</h3>
            <p>Selecciona tu colección del catálogo y empieza tu seguimiento en segundos.</p>
          </li>
          <li class="tile-card">
            <span class="num" aria-hidden="true">2</span>
            <h3>Marca los que tienes y repetidos</h3>
            <p>Pulsa sobre cada cromo o usa el marcado rápido por números para llevar el control al día.</p>
          </li>
          <li class="tile-card">
            <span class="num" aria-hidden="true">3</span>
            <h3>Comparte tu enlace y cruza cambios</h3>
            <p>Envía el enlace único de tu álbum a otro coleccionista y ved al instante qué cromos os podéis cambiar.</p>
          </li>
        </ol>
      </section>

      <section id="funciones" class="block" aria-labelledby="features-title">
        <h2 id="features-title">Todo lo que necesitas para completar tu álbum</h2>
        <ul class="grid grid--2">
          <li class="tile-card">
            <span class="icon"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg></span>
            <h3>Progreso siempre claro</h3>
            <p>Visualiza al momento cuántos cromos llevas, los que te faltan y tus repetidos disponibles.</p>
          </li>
          <li class="tile-card">
            <span class="icon"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg></span>
            <h3>Enlace para compartir sin registro</h3>
            <p>Activa un enlace público por álbum para enseñar tus faltas y repetidos sin que la otra persona tenga que crear cuenta.</p>
          </li>
          <li class="tile-card">
            <span class="icon"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></svg></span>
            <h3>Cruce automático de coincidencias</h3>
            <p>Compara tu álbum con el enlace de otro coleccionista y obtén el resumen exacto de coincidencias listo para copiar.</p>
          </li>
          <li class="tile-card">
            <span class="icon"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 11l3 3 8-8M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h11"/></svg></span>
            <h3>Control de intercambios</h3>
            <p>Registra los cambios acordados y ve marcando los cromos recibidos hasta completar el trato.</p>
          </li>
        </ul>
      </section>

      <section class="closing" aria-labelledby="closing-title">
        <h2 id="closing-title">Organiza tus cromos sin listas interminables</h2>
        <p>Crea tu cuenta gratis y lleva tu colección al día.</p>
        <a class="kr-btn glow cta" routerLink="/entrar" [queryParams]="{ modo: 'registro' }">Empezar gratis</a>
      </section>
    </main>

    <app-footer />
  `,
  styles: [
    `
      :host {
        --paper: #f6f5f0;
        --ink: #0f1b33;
        --muted: #51607d;
        --blue: #1d4fd7;
        --blue-dark: #1740b8;
        --orange: #ea580c;
        --green: #16a34a;
        --red: #c5221f;
        --edge: #e6e3d6;
        display: block;
        min-height: 100vh;
        color: var(--ink);
        background: var(--paper);
      }

      .top {
        position: sticky;
        top: 0;
        z-index: 40;
        background: rgba(246, 245, 240, 0.92);
        border-block-end: 1px solid var(--edge);
        backdrop-filter: blur(8px);
      }

      .top-inner {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        max-width: 72rem;
        margin-inline: auto;
        padding: 0.625rem 1rem;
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
        width: 1.75rem;
        aspect-ratio: 3 / 4;
        font-size: 1rem;
        color: #fff;
        background: var(--blue);
        border-radius: 0.375rem;
        box-shadow: 2px 2px 0 var(--ink);
      }

      .links {
        display: none;
        gap: 1.5rem;
        margin-inline-start: auto;
      }

      .links a {
        display: inline-flex;
        align-items: center;
        min-height: 2.75rem;
        font-weight: 500;
        color: var(--ink);
        text-decoration: none;
      }

      .links a:hover {
        color: var(--blue);
      }

      .actions {
        display: flex;
        gap: 0.5rem;
      }

      .kr-btn.primary,
      .kr-btn.glow {
        color: #fff;
        background: var(--blue);
      }

      .kr-btn.primary:hover {
        background: var(--blue-dark);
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

      section[id] {
        scroll-margin-top: 4.5rem;
      }

      .hero {
        display: grid;
        gap: 2rem;
        padding-block: 1.5rem 2.5rem;
      }

      .eyebrow {
        display: inline-block;
        margin: 0 0 0.75rem;
        padding: 0.25rem 0.75rem;
        font-size: 0.8125rem;
        font-weight: 600;
        color: #9a3a00;
        background: #fdeadc;
        border-radius: 999px;
      }

      h1 {
        margin: 0;
        font-size: 2.25rem;
        line-height: 1.12;
        letter-spacing: -0.02em;
      }

      h1 span {
        color: var(--blue);
      }

      .lead {
        max-width: 36rem;
        margin: 1rem 0 0;
        font-size: 1.0625rem;
        line-height: 1.55;
        color: var(--muted);
      }

      .cta-row {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        margin-block-start: 1.5rem;
      }

      .cta {
        min-height: 3.25rem;
        padding-inline: 1.5rem;
        font-size: 1.0625rem;
      }

      .proof {
        display: flex;
        flex-wrap: wrap;
        gap: 0.25rem 1.25rem;
        margin: 1.25rem 0 0;
        padding: 0;
        font-size: 0.875rem;
        color: var(--muted);
        list-style: none;
      }

      .proof li::before {
        margin-inline-end: 0.375rem;
        color: var(--green);
        content: '✓';
      }

      .album {
        position: relative;
        padding: 1rem 1rem 1.25rem 1.5rem;
        background: #fffdf5;
        border: 1px solid #d9d3bd;
        border-inline-start: 10px solid #1a3d7c;
        border-radius: 0.375rem 1.25rem 1.25rem 0.375rem;
        box-shadow:
          0 2px 0 #e4dec9,
          0 18px 30px -14px rgba(15, 27, 51, 0.35);
      }

      .album-head {
        margin-block-end: 0.75rem;
      }

      .album-title {
        margin: 0;
        font-family: var(--kr-font-display);
        font-size: 1.0625rem;
        font-weight: 700;
      }

      .album-hint {
        margin: 0.125rem 0 0;
        font-size: 0.8125rem;
        color: var(--muted);
      }

      .cards {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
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
        transition: width 0.3s ease-out;
      }

      .count {
        margin: 0.375rem 0 0;
        font-size: 0.875rem;
        font-variant-numeric: tabular-nums;
        color: var(--muted);
      }

      .pills {
        display: flex;
        flex-wrap: wrap;
        gap: 0.375rem;
        margin: 0.75rem 0 0;
        padding: 0;
        list-style: none;
      }

      .pill {
        padding: 0.125rem 0.625rem;
        font-size: 0.8125rem;
        border-radius: 999px;
      }

      .pill strong {
        font-variant-numeric: tabular-nums;
      }

      .pill.have {
        color: #0f6b30;
        background: #dcf4e3;
      }

      .pill.miss {
        color: #a31f1c;
        background: #fdecea;
      }

      .pill.dup {
        color: var(--blue-dark);
        background: #e7eefd;
      }

      .pill.swap {
        color: #9a3a00;
        background: #fdeadc;
      }

      .copy {
        width: 100%;
        margin-block-start: 0.875rem;
      }

      .preview {
        margin: 0.625rem 0 0;
        padding: 0.625rem 0.75rem;
        font: inherit;
        font-size: 0.8125rem;
        line-height: 1.5;
        color: var(--ink);
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        background: #fff;
        border: 1px dashed #c9c2ad;
        border-radius: 0.5rem;
      }

      .fail {
        margin: 0.5rem 0 0;
        font-size: 0.8125rem;
        color: #c02626;
      }

      section h2 {
        margin: 0 0 1rem;
        font-size: 1.625rem;
        line-height: 1.25;
        letter-spacing: -0.01em;
      }

      .block {
        padding-block: 2rem;
      }

      .grid {
        display: grid;
        gap: 1rem;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .tile-card {
        padding: 1.25rem;
        background: #fff;
        border: 1px solid var(--edge);
        border-radius: 1.25rem;
      }

      h3 {
        margin: 0.75rem 0 0.25rem;
        font-size: 1.0625rem;
        line-height: 1.35;
      }

      .tile-card p {
        margin: 0;
        font-size: 0.9375rem;
        line-height: 1.5;
        color: var(--muted);
      }

      .icon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 2.75rem;
        height: 2.75rem;
        color: var(--blue);
        background: #e7eefd;
        border-radius: 0.75rem;
      }

      .num {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 2.25rem;
        height: 2.25rem;
        font-weight: 700;
        color: #fff;
        background: var(--orange);
        border-radius: 50%;
      }

      .closing {
        margin-block-start: 1.5rem;
        padding: 2.5rem 1.25rem;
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
        max-width: 30rem;
        margin: 0 auto 1.5rem;
        color: #cfd6e6;
      }

      .kr-btn.glow {
        box-shadow:
          0 0 0 4px rgba(29, 79, 215, 0.35),
          0 8px 24px -4px rgba(29, 79, 215, 0.7);
      }

      .kr-btn.glow:hover {
        background: #2e5fe6;
      }

      .deleted-note { margin: 0; padding: 0.75rem 1rem; font-size: 0.9375rem; text-align: center; color: #0b3d22; background: #e6f4ea; }

      a:focus-visible,
      button:focus-visible {
        outline: 3px solid var(--blue);
        outline-offset: 2px;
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
        .top-inner {
          padding: 0.75rem 2rem;
        }

        .links {
          display: flex;
        }

        main {
          padding-inline: 2rem;
        }

        h1 {
          font-size: 3rem;
        }

        .album {
          justify-self: center;
          width: 100%;
          max-width: 42rem;
          padding: 1.25rem 1.5rem 1.5rem 2rem;
        }

        .cards {
          grid-template-columns: repeat(4, minmax(0, 1fr));
        }

        .grid--2 {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 1.5rem;
        }

        .grid--3 {
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 1.5rem;
        }
      }

      @media (min-width: 64rem) {
        .hero {
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
          align-items: center;
          gap: 3rem;
          padding-block: 3rem 4rem;
        }

        h1 {
          font-size: 3.5rem;
        }

        .album {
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
  /** `true` si se llega tras eliminar la cuenta (estado de navegación). */
  protected readonly accountDeleted = typeof history !== 'undefined' && history.state?.accountDeleted === true;

  protected readonly albumTitle = ALBUM_TITLE;

  protected readonly samples: readonly Sample[] = [
    sample('demo-1', '01', 'Escudo Dorado', 10, 'Equipo'),
    sample('demo-2', '07', 'Delantero Estrella', 20, 'Jugadores'),
    sample('demo-3', '14', 'Portero', 30, 'Jugadores'),
    sample('demo-4', '22', 'Edición Especial', 40, 'Especiales')
  ];

  private readonly entries = signal<Readonly<Record<string, SampleEntry>>>({
    'demo-1': { state: 'owned', extras: 2 },
    'demo-2': { state: 'missing', extras: 0 },
    'demo-3': { state: 'obtained', extras: 0 },
    'demo-4': { state: 'missing', extras: 0 }
  });

  protected readonly copied = signal(false);
  protected readonly copyFailed = signal(false);
  private copiedTimer: ReturnType<typeof setTimeout> | undefined;

  private count(predicate: (entry: SampleEntry) => boolean): number {
    return this.samples.filter((item) => {
      const entry = this.entries()[item.sticker.id];
      return !!entry && predicate(entry);
    }).length;
  }

  protected readonly owned = computed(() => this.count((entry) => entry.state === 'owned'));
  protected readonly missingCount = computed(() => this.count((entry) => entry.state === 'missing'));
  protected readonly swappedCount = computed(() => this.count((entry) => entry.state === 'obtained'));
  protected readonly duplicateCount = computed(() => this.count((entry) => entry.state === 'owned' && entry.extras > 0));
  protected readonly percent = computed(() => Math.round((this.owned() / this.samples.length) * 100));

  /** Lista de faltantes (sin los cambiados), agrupada por sección, tal y como se copia. */
  protected readonly listText = computed(() => {
    const missing = this.samples.filter((item) => this.stateOf(item.sticker.id) === 'missing');
    if (missing.length === 0) return `No te falta ningún cromo de «${ALBUM_TITLE}».`;
    const groups = new Map<string, string[]>();
    for (const item of missing) {
      const codes = groups.get(item.section) ?? [];
      codes.push(item.sticker.visibleCode ?? item.sticker.title);
      groups.set(item.section, codes);
    }
    const lines = [...groups].map(([section, codes]) => `${section}: ${codes.join(', ')}`);
    return `Me faltan de «${ALBUM_TITLE}» (${missing.length})\n${lines.join('\n')}`;
  });

  protected stateOf(id: string): SampleState {
    return this.entries()[id]?.state ?? 'missing';
  }

  protected extrasOf(id: string): number {
    return this.entries()[id]?.extras ?? 0;
  }

  private set(id: string, entry: SampleEntry): void {
    this.entries.update((current) => ({ ...current, [id]: entry }));
  }

  /** «Lo tengo»: también al recibir un cambiado, sin sumar repetidos. */
  protected markOwned(id: string): void {
    const current = this.entries()[id];
    if (!current || current.state === 'owned') return;
    this.set(id, { state: 'owned', extras: current.extras });
  }

  /** «Me falta»: conserva los repetidos guardados; desde «Cambiado» quita el cambio. */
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

  /** Los repetidos solo cambian en «Lo tengo». */
  protected change(id: string, delta: 1 | -1): void {
    const current = this.entries()[id];
    if (!current || current.state !== 'owned') return;
    this.set(id, { state: 'owned', extras: Math.max(0, current.extras + delta) });
  }

  protected goTo(id: string, event: Event): void {
    event.preventDefault();
    const target = document.getElementById(id);
    if (!target) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  protected async copyMissing(): Promise<void> {
    this.copyFailed.set(false);
    try {
      await navigator.clipboard.writeText(this.listText());
    } catch {
      this.copyFailed.set(true);
      return;
    }
    this.copied.set(true);
    if (this.copiedTimer !== undefined) clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => this.copied.set(false), 2000);
  }
}
