import { Component, DestroyRef, computed, inject, output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { supabase } from '../../core/supabase/supabase.client';
import { albumCategories } from '../catalog/albums';
import { ADMIN_CSS } from './admin-styles';
import { buildAiFallbackPrompt } from './ai-prompt';

interface PendingImage {
  code: string;
  urls: string[];
}

interface GenerateResult {
  albumId: string;
  summary: {
    title: string;
    sectionsCount: number;
    stickersCount: number;
    coverUploaded: boolean;
    imagesUploaded: number;
    imagesMissing: number;
  };
  remainingImagesPending: number;
  pendingImages: PendingImage[];
  warnings?: string[];
}

interface PreviewSticker {
  section: string;
  code: string;
  name: string;
  variant: string;
  category?: string;
}

/** Lo que la función extrajo, sin guardar nada todavía. Se devuelve tal cual a `save_extracted` al confirmar. */
interface ExtractedPreview {
  title: string;
  publisher: string;
  seasonYear: string;
  stickers: PreviewSticker[];
  sections: string[];
  [key: string]: unknown;
}

interface PreviewResult {
  preview: ExtractedPreview;
  warnings?: string[];
}

interface PreviewSection {
  title: string;
  stickers: PreviewSticker[];
}

interface FunctionError {
  code: string;
  message: string;
}

type Phase = 'idle' | 'working' | 'review' | 'done' | 'unavailable' | 'error';

const FUNCTION_NAME = 'generate-album-ai';
/** Instantes (s) estimados en los que la función pasa al siguiente paso; es una guía visual, no un dato real. */
const STEP_THRESHOLDS_S = [0, 25, 55, 75] as const;
const STEPS = [
  'Buscando checklist y secciones en la web',
  'Estructurando cromos',
  'Descargando portada y fotos a Kromly Storage',
  'Guardando borrador'
] as const;
/** Fotos por petición a continue_images (micro-lotes: evita el 546 por falta de RAM en la función). */
const CONTINUE_BATCH = 15;
/** Tamaño reducido para el único reintento tras un error transitorio (546/504…). */
const CONTINUE_RETRY_BATCH = 8;
const TRANSIENT_CODES = new Set(['HTTP_546', 'HTTP_504', 'HTTP_502', 'HTTP_503', 'HTTP_500', 'NOT_DEPLOYED']);

/**
 * Modo 3 de `/admin/albums/new`: Asistente IA. Llama a la Edge Function `generate-album-ai`, que crea el
 * álbum SIEMPRE como borrador (`published = false`); la publicación sigue siendo un paso manual en el editor.
 */
@Component({
  selector: 'app-admin-album-ai',
  standalone: true,
  template: `
    @if (phase() === 'unavailable') {
      <section class="card warn" aria-labelledby="un-h">
        <h2 id="un-h">{{ unavailableTitle() }}</h2>
        <p class="pad">{{ unavailableText() }}</p>
        @if (missingKey()) {
          <ol class="how">
            <li>En Supabase abre <strong>Project Settings → Edge Functions → Secrets</strong> (o usa la terminal).</li>
            <li>Crea el secreto <code>GEMINI_API_KEY</code> con una clave gratuita de Google AI Studio.</li>
            <li>Opcional: añade también <code>SERPER_API_KEY</code> para mejorar la búsqueda de portadas.</li>
            <li>Vuelve aquí y pulsa «Reintentar».</li>
          </ol>
          <pre class="cmd">supabase secrets set GEMINI_API_KEY=tu_clave --project-ref iydxdmgohkwhylqwxclx</pre>
        } @else {
          <pre class="cmd">supabase functions deploy generate-album-ai --no-verify-jwt --project-ref iydxdmgohkwhylqwxclx</pre>
        }
        <h3>Mientras tanto: genera con cualquier IA gratuita</h3>
        <p class="muted pad">Copia el prompt, pégalo en ChatGPT, Gemini o Claude, y pega el JSON resultante en «Importar desde CSV / JSON».</p>
        <div class="row">
          <button type="button" class="kr-btn kr-btn--primary" (click)="copyPrompt()">Copiar prompt para generar con IA gratis</button>
          <button type="button" class="kr-btn kr-btn--secondary" (click)="goImport.emit()">Ya tengo el resultado: ir a Importar CSV / JSON</button>
          <button type="button" class="kr-btn kr-btn--secondary" (click)="phase.set('idle')">Reintentar</button>
        </div>
        @if (copied()) {
          <p class="alert alert--ok copied" role="status">Prompt copiado al portapapeles.</p>
        }
        @if (copyFailed()) {
          <label class="field">
            <span>No se pudo copiar automáticamente: selecciona y copia el texto.</span>
            <textarea rows="8" readonly spellcheck="false" [value]="prompt()" (focus)="$any($event.target).select()"></textarea>
          </label>
        }
      </section>
    } @else if (phase() === 'review' && preview(); as pv) {
      <section class="card" aria-labelledby="rv-h">
        <h2 id="rv-h">Revisa lo extraído: {{ pv.title }}</h2>
        <p class="muted pad">Aún no se ha guardado nada. Comprueba que las secciones y los cromos son los de la fuente; al confirmar se crea el álbum como <strong>borrador</strong>.</p>
        <dl class="stats">
          <div><dt>Secciones</dt><dd>{{ previewSections().length }}</dd></div>
          <div><dt>Cromos</dt><dd>{{ pv.stickers.length }}</dd></div>
        </dl>
        @if (errorText()) {
          <p class="alert alert--error" role="alert">{{ errorText() }}</p>
        }
        @for (w of previewWarnings(); track w) {
          <p class="muted warning">⚠ {{ w }}</p>
        }
        <ul class="sec-list">
          @for (sec of previewSections(); track sec.title) {
            <li>
              <button type="button" class="sec-head" [attr.aria-expanded]="isOpen(sec.title)" (click)="toggleSection(sec.title)">
                <span>{{ sec.title || 'Sin sección' }}</span>
                <span class="count">{{ sec.stickers.length }}</span>
              </button>
              @if (isOpen(sec.title)) {
                <ol class="st-list">
                  @for (st of sec.stickers; track st.code) {
                    <li><span class="code">{{ st.code }}</span><span>{{ st.name || '—' }}</span>@if (st.category) { <small class="muted">{{ st.category }}</small> }</li>
                  }
                </ol>
              }
            </li>
          }
        </ul>
        <div class="row">
          <button type="button" class="kr-btn kr-btn--primary" (click)="confirmSave()">Confirmar y guardar borrador</button>
          <button type="button" class="kr-btn kr-btn--secondary" (click)="discardPreview()">Descartar y volver</button>
        </div>
      </section>
    } @else if (phase() === 'working') {
      <section class="card" aria-labelledby="wk-h" aria-live="polite">
        <h2 id="wk-h">{{ saving() ? 'Guardando el borrador…' : 'Generando el borrador…' }}</h2>
        <p class="muted pad">Puede tardar uno o dos minutos. No cierres esta pestaña.</p>
        <ol class="steps">
          @for (s of steps; track s; let i = $index) {
            <li [class.done]="i < step()" [class.current]="i === step()">
              <span class="dot" aria-hidden="true">{{ i < step() ? '✓' : i + 1 }}</span>
              <span>{{ i + 1 }}. {{ s }}</span>
            </li>
          }
        </ol>
      </section>
    } @else if (phase() === 'done' && result(); as r) {
      <section class="card" aria-labelledby="dn-h">
        <h2 id="dn-h">Borrador creado: {{ r.summary.title }}</h2>
        <p class="alert alert--ok pad" role="status">El álbum es un <strong>borrador</strong>: solo lo ven los administradores hasta que lo publiques.</p>
        <dl class="stats">
          <div><dt>Secciones</dt><dd>{{ r.summary.sectionsCount }}</dd></div>
          <div><dt>Cromos</dt><dd>{{ r.summary.stickersCount }}</dd></div>
          <div><dt>Portada</dt><dd>{{ r.summary.coverUploaded ? 'Subida' : 'Sin portada' }}</dd></div>
          <div><dt>Fotos</dt><dd>{{ photosLabel() }}</dd></div>
        </dl>
        @for (w of r.warnings ?? []; track w) {
          <p class="muted warning">⚠ {{ w }}</p>
        }
        @if (pending().length > 0) {
          <div class="pending">
            <p>Quedan <strong>{{ pending().length }}</strong> fotos por descargar (se descargan en lotes pequeños para no agotar los recursos de la función).</p>
            @if (continuing()) {
              <button type="button" class="kr-btn kr-btn--secondary" (click)="stopContinue()">Detener descarga</button>
            } @else {
              <button type="button" class="kr-btn kr-btn--secondary" (click)="continueImages()">Continuar descargando fotos</button>
            }
          </div>
        }
        @if (continueMessage()) {
          <p class="muted" role="status">{{ continueMessage() }}</p>
        }
        @if (r.summary.imagesMissing > 0) {
          <p class="muted pad">En el editor puedes filtrar por <em>Sin foto</em> para completar las que falten antes de pulsar «Publicar álbum».</p>
        }
        <button type="button" class="kr-btn kr-btn--primary" [disabled]="continuing()" (click)="review()">Revisar borrador en el editor</button>
      </section>
    } @else {
      @if (phase() === 'error') {
        <p class="alert alert--error" role="alert">{{ errorText() }}</p>
      }
      <form class="card" (submit)="submit($event)" novalidate aria-labelledby="ai-h">
        <h2 id="ai-h">Asistente IA de investigación</h2>
        <p class="muted pad">Busca la checklist en la web, la estructura y crea el álbum como <strong>borrador</strong>. Revísalo siempre antes de publicar: la IA puede equivocarse.</p>
        <label class="field">
          <span>¿Qué colección quieres dar de alta? *</span>
          <input name="query" required maxlength="300" placeholder="Panini Adrenalyn XL LaLiga EA Sports 2024-2025" [value]="query()" (input)="query.set($any($event.target).value)" />
        </label>
        <details class="more">
          <summary>Más opciones (opcional)</summary>
          <div class="grid">
            <label class="field">
              <span>Editorial</span>
              <input name="publisher" maxlength="120" [value]="publisher()" (input)="publisher.set($any($event.target).value)" />
            </label>
            <label class="field">
              <span>Temporada / año</span>
              <input name="season" maxlength="40" placeholder="2024-25" [value]="seasonYear()" (input)="seasonYear.set($any($event.target).value)" />
            </label>
            <label class="field">
              <span>Categoría</span>
              <select name="category" (change)="category.set($any($event.target).value)">
                <option value="" [selected]="category() === ''">Detectar automáticamente</option>
                @for (c of categories; track c.id) {
                  <option [value]="c.id" [selected]="c.id === category()">{{ c.label }}</option>
                }
              </select>
            </label>
          </div>
          <label class="field">
            <span>URLs de referencia (una por línea, máx. 5)</span>
            <textarea name="refs" rows="3" spellcheck="false" placeholder="https://…/checklist" [value]="referenceUrls()" (input)="referenceUrls.set($any($event.target).value)"></textarea>
            <small class="muted">Opcional: el asistente leerá estas páginas como fuente prioritaria dentro del mismo proceso paso a paso.</small>
          </label>
          <label class="check">
            <input type="checkbox" name="fetch" [checked]="fetchImages()" (change)="fetchImages.set($any($event.target).checked)" />
            <span>Intentar descargar también las fotos de cada cromo</span>
          </label>
        </details>
        <div class="row">
          <button type="submit" class="kr-btn kr-btn--primary" [disabled]="!canSubmit()">Generar borrador con IA</button>
          <button type="button" class="kr-btn kr-btn--secondary" (click)="goImport.emit()">Prefiero importar CSV / JSON</button>
        </div>
      </form>
    }
  `,
  styles: [
    ADMIN_CSS,
    `
      h3 { margin: var(--kr-space-4) 0 var(--kr-space-1); font-family: var(--kr-font-display); font-size: 0.9375rem; font-weight: 600; }
      .pad { margin-block-end: var(--kr-space-3); }
      .warn { border-inline-start: 6px solid var(--kr-orange-500); }
      .row { display: flex; flex-wrap: wrap; gap: var(--kr-space-2); margin-block-start: var(--kr-space-3); }
      .field { display: flex; flex-direction: column; gap: var(--kr-space-1); margin-block-end: var(--kr-space-3); font-size: 0.875rem; font-weight: 500; }
      .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: var(--kr-space-3); }
      .more { margin-block-end: var(--kr-space-2); padding: var(--kr-space-3); background: var(--kr-bg); border: 1px solid var(--kr-line); border-radius: var(--kr-radius-md); }
      .more summary { margin-block-end: var(--kr-space-2); font-size: 0.875rem; font-weight: 600; color: var(--kr-blue-700); cursor: pointer; }
      .check { display: flex; align-items: center; gap: var(--kr-space-2); font-size: 0.875rem; }
      .check input { width: auto; min-height: 0; }
      .how { margin: 0 0 var(--kr-space-3); padding-inline-start: var(--kr-space-5); font-size: 0.875rem; line-height: 1.5; }
      code { padding: 0.0625rem 0.25rem; font-size: 0.8125rem; background: var(--kr-bg); border-radius: var(--kr-radius-sm, 4px); }
      .cmd { margin: 0 0 var(--kr-space-3); padding: var(--kr-space-3); overflow-x: auto; font-size: 0.8125rem; color: var(--kr-blue-900); background: var(--kr-blue-100); border-radius: var(--kr-radius-md); }
      .copied { margin: var(--kr-space-3) 0 0; }
      .sec-list { margin: 0 0 var(--kr-space-3); padding: 0; list-style: none; border: 1px solid var(--kr-line); border-radius: var(--kr-radius-md); }
      .sec-list > li + li { border-block-start: 1px solid var(--kr-line); }
      .sec-head { display: flex; width: 100%; min-height: 2.75rem; align-items: center; justify-content: space-between; gap: var(--kr-space-3); padding: 0 var(--kr-space-3); font: inherit; font-weight: 600; color: var(--kr-ink); text-align: start; cursor: pointer; background: none; border: 0; }
      .sec-head:hover { background: var(--kr-bg); }
      .sec-head:focus-visible { outline: 3px solid var(--kr-blue-600); outline-offset: -3px; }
      .count { font-variant-numeric: tabular-nums; color: var(--kr-muted); }
      .st-list { display: grid; max-height: 20rem; margin: 0; padding: var(--kr-space-2) var(--kr-space-3); overflow-y: auto; gap: 0.25rem; list-style: none; font-size: 0.875rem; background: var(--kr-bg); }
      .st-list li { display: flex; flex-wrap: wrap; gap: var(--kr-space-2); }
      .code { min-width: 4rem; font-weight: 600; font-variant-numeric: tabular-nums; }
      textarea[readonly] { font-family: ui-monospace, Menlo, monospace; font-size: 0.8125rem; }
      .steps { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: var(--kr-space-2); }
      .steps li { display: flex; align-items: center; gap: var(--kr-space-3); padding: var(--kr-space-2) var(--kr-space-3); font-size: 0.9375rem; color: var(--kr-muted); border-radius: var(--kr-radius-md); }
      .steps li.current { color: var(--kr-blue-900); font-weight: 600; background: var(--kr-blue-100); }
      .steps li.done { color: var(--kr-green-700); }
      .dot { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 1.5rem; height: 1.5rem; font-size: 0.75rem; font-weight: 700; border: 1px solid currentColor; border-radius: 50%; }
      .steps li.current .dot { animation: kr-ai-pulse 1.2s ease-in-out infinite; }
      @keyframes kr-ai-pulse { 50% { opacity: 0.35; } }
      @media (prefers-reduced-motion: reduce) { .steps li.current .dot { animation: none; } }
      .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: var(--kr-space-3); margin: 0 0 var(--kr-space-3); }
      .stats div { padding: var(--kr-space-3); background: var(--kr-bg); border: 1px solid var(--kr-line); border-radius: var(--kr-radius-md); }
      .stats dt { font-size: 0.75rem; color: var(--kr-muted); }
      .stats dd { margin: 0; font-family: var(--kr-font-display); font-size: 1.125rem; font-weight: 600; }
      .warning { margin-block-end: var(--kr-space-2); }
      .pending { display: flex; flex-wrap: wrap; align-items: center; gap: var(--kr-space-3); margin-block-end: var(--kr-space-3); font-size: 0.875rem; }
      .pending p { margin: 0; }
    `
  ]
})
export class AdminAlbumAiComponent {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  /** Pide al editor cambiar al modo «Importar desde CSV / JSON». */
  readonly goImport = output<void>();

  protected readonly categories = albumCategories;
  protected readonly steps = STEPS;

  protected readonly query = signal('');
  protected readonly publisher = signal('');
  protected readonly seasonYear = signal('');
  protected readonly category = signal('');
  protected readonly referenceUrls = signal('');
  protected readonly fetchImages = signal(true);

  protected readonly phase = signal<Phase>('idle');
  protected readonly step = signal(0);
  protected readonly preview = signal<ExtractedPreview | null>(null);
  protected readonly previewWarnings = signal<string[]>([]);
  protected readonly saving = signal(false);
  private readonly openSections = signal<ReadonlySet<string>>(new Set());
  protected readonly previewSections = computed<PreviewSection[]>(() => {
    const pv = this.preview();
    if (!pv) return [];
    const bySection = new Map<string, PreviewSticker[]>();
    for (const t of pv.sections) bySection.set(t, []);
    for (const st of pv.stickers) {
      const list = bySection.get(st.section) ?? [];
      list.push(st);
      bySection.set(st.section, list);
    }
    return [...bySection].map(([title, stickers]) => ({ title, stickers })).filter((x) => x.stickers.length > 0);
  });
  protected readonly errorText = signal('');
  protected readonly unavailableCode = signal<'MISSING_GEMINI_KEY' | 'INVALID_GEMINI_KEY' | 'NOT_DEPLOYED'>('NOT_DEPLOYED');
  protected readonly result = signal<GenerateResult | null>(null);
  protected readonly pending = signal<PendingImage[]>([]);
  protected readonly continuing = signal(false);
  private stopRequested = false;
  protected readonly continueMessage = signal('');
  protected readonly copied = signal(false);
  protected readonly copyFailed = signal(false);

  protected readonly canSubmit = computed(() => this.query().trim().length >= 3);
  protected readonly missingKey = computed(() => this.unavailableCode() !== 'NOT_DEPLOYED');
  protected readonly prompt = computed(() =>
    buildAiFallbackPrompt({ query: this.query(), publisher: this.publisher(), seasonYear: this.seasonYear(), category: this.category() })
  );
  protected readonly unavailableTitle = computed(() =>
    this.unavailableCode() === 'MISSING_GEMINI_KEY'
      ? 'Falta configurar la clave de Gemini'
      : this.unavailableCode() === 'INVALID_GEMINI_KEY'
        ? 'La clave de Gemini no es válida'
        : 'El asistente IA aún no está desplegado'
  );
  protected readonly unavailableText = computed(() =>
    this.unavailableCode() === 'NOT_DEPLOYED'
      ? 'No encontramos la función generate-album-ai en tu proyecto de Supabase. Despliégala con el comando de abajo.'
      : 'El asistente necesita una GEMINI_API_KEY en los secretos de la Edge Function. Sin ella no puede buscar en la web.'
  );
  protected readonly photosLabel = computed(() => {
    const r = this.result();
    return r ? `${r.summary.stickersCount - r.summary.imagesMissing} de ${r.summary.stickersCount} cromos con foto` : '';
  });

  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.stopTimer());
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.canSubmit() || this.phase() === 'working') return;

    const urls = this.referenceUrls()
      .split(/\r?\n/)
      .map((u) => u.trim())
      .filter((u) => u !== '');
    if (urls.length > 5) return this.fail('Indica como máximo 5 URLs de referencia.');
    if (urls.some((u) => !/^https?:\/\/\S+$/i.test(u))) return this.fail('Todas las URLs de referencia deben empezar por http:// o https://');

    this.result.set(null);
    this.pending.set([]);
    this.continueMessage.set('');
    this.step.set(0);
    this.phase.set('working');
    this.startTimer();

    this.saving.set(false);
    this.preview.set(null);
    const out = await this.callFunction<PreviewResult>({
      query: this.query().trim(),
      publisher: this.publisher().trim() || undefined,
      seasonYear: this.seasonYear().trim() || undefined,
      category: this.category() || undefined,
      referenceUrls: urls,
      fetchImages: this.fetchImages(),
      preview: true
    });
    this.stopTimer();

    if (!out.ok) {
      this.handleError(out.error);
      return;
    }
    this.preview.set(out.value.preview);
    this.previewWarnings.set(out.value.warnings ?? []);
    this.openSections.set(new Set());
    this.phase.set('review');
  }

  protected isOpen(title: string): boolean {
    return this.openSections().has(title);
  }

  protected toggleSection(title: string): void {
    this.openSections.update((cur) => {
      const next = new Set(cur);
      if (!next.delete(title)) next.add(title);
      return next;
    });
  }

  protected discardPreview(): void {
    this.preview.set(null);
    this.phase.set('idle');
  }

  /** Confirma la vista previa: la función descarga la portada y crea el borrador; después, fotos en micro-lotes. */
  protected async confirmSave(): Promise<void> {
    const pv = this.preview();
    if (!pv || this.phase() === 'working') return;
    this.saving.set(true);
    this.step.set(2);
    this.phase.set('working');
    const out = await this.callFunction<GenerateResult>({ action: 'save_extracted', extracted: pv, fetchImages: this.fetchImages() });
    this.saving.set(false);
    if (!out.ok) {
      this.handleError(out.error);
      if (this.phase() === 'error') this.phase.set('review'); // se conserva la vista previa para reintentar
      return;
    }
    this.step.set(STEPS.length);
    this.result.set({ ...out.value, warnings: [...this.previewWarnings(), ...(out.value.warnings ?? [])] });
    this.pending.set(out.value.pendingImages ?? []);
    this.preview.set(null);
    this.phase.set('done');
    // Paso 3: las fotos de cromos se descargan aquí, en micro-lotes secuenciales.
    if (this.pending().length > 0) void this.continueImages();
  }

  protected stopContinue(): void {
    this.stopRequested = true;
  }

  protected async continueImages(): Promise<void> {
    const r = this.result();
    if (!r || this.continuing()) return;
    this.continuing.set(true);
    this.stopRequested = false;
    this.continueMessage.set('');
    let uploaded = 0;
    let queue = this.pending();
    const total = queue.length;

    // Bucle secuencial: una petición por micro-lote, hasta vaciar la cola o hasta que el usuario detenga.
    while (queue.length > 0 && !this.stopRequested) {
      let size = CONTINUE_BATCH;
      let out = await this.callFunction<{ imagesUploaded: number; pendingImages: PendingImage[] }>({
        action: 'continue_images',
        albumId: r.albumId,
        limit: size,
        items: queue.slice(0, size)
      });
      if (!out.ok && TRANSIENT_CODES.has(out.error.code)) {
        // Error transitorio (546 sin memoria, 504…): un único reintento con un lote más pequeño.
        size = CONTINUE_RETRY_BATCH;
        out = await this.callFunction<{ imagesUploaded: number; pendingImages: PendingImage[] }>({
          action: 'continue_images',
          albumId: r.albumId,
          limit: size,
          items: queue.slice(0, size)
        });
      }
      if (!out.ok) {
        this.continueMessage.set(`Se interrumpió la descarga: ${out.error.message}`);
        break;
      }
      uploaded += out.value.imagesUploaded;
      // La función devuelve como pendientes las que no intentó (más allá de `limit`) y las que se quedaron sin tiempo.
      const next = [...out.value.pendingImages, ...queue.slice(size)];
      const noProgress = next.length >= queue.length;
      queue = next;
      this.pending.set(queue);
      this.continueMessage.set(`Descargando fotos… ${total - queue.length} / ${total}`);
      if (noProgress) break; // sin avance: evita bucles infinitos
    }
    this.pending.set(queue);
    this.result.update((cur) =>
      cur
        ? {
            ...cur,
            remainingImagesPending: queue.length,
            summary: { ...cur.summary, imagesUploaded: cur.summary.imagesUploaded + uploaded, imagesMissing: Math.max(0, cur.summary.imagesMissing - uploaded) }
          }
        : cur
    );
    if (this.stopRequested) this.continueMessage.set(`Descarga detenida. Fotos añadidas: ${uploaded}.`);
    else if (!this.continueMessage() || this.continueMessage().startsWith('Descargando')) this.continueMessage.set(`Fotos añadidas: ${uploaded}.`);
    this.continuing.set(false);
  }

  protected async review(): Promise<void> {
    const r = this.result();
    if (r) await this.router.navigate(['/admin/albums', r.albumId]);
  }

  protected async copyPrompt(): Promise<void> {
    this.copied.set(false);
    this.copyFailed.set(false);
    try {
      await navigator.clipboard.writeText(this.prompt());
      this.copied.set(true);
    } catch {
      this.copyFailed.set(true);
    }
  }

  /* ---- internos ---- */

  private startTimer(): void {
    this.stopTimer();
    const t0 = Date.now();
    this.timer = setInterval(() => {
      const s = (Date.now() - t0) / 1000;
      const idx = STEP_THRESHOLDS_S.reduce<number>((acc, th, i) => (s >= th ? i : acc), 0);
      // El último paso («Guardando») solo se marca al terminar; el estimado se queda en la descarga de fotos.
      this.step.set(Math.min(idx, STEPS.length - 2 + (this.fetchImages() ? 0 : 1)));
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private fail(text: string): void {
    this.errorText.set(text);
    this.phase.set('error');
  }

  private handleError(e: FunctionError): void {
    if (e.code === 'MISSING_GEMINI_KEY' || e.code === 'INVALID_GEMINI_KEY' || e.code === 'NOT_DEPLOYED') {
      this.unavailableCode.set(e.code);
      this.copied.set(false);
      this.copyFailed.set(false);
      this.phase.set('unavailable');
      return;
    }
    if (e.code === 'FORBIDDEN') return this.fail('Tu cuenta no tiene permisos de administración para usar el asistente.');
    this.fail(e.message || 'No hemos podido generar el álbum.');
  }

  /** Llama a la Edge Function con el JWT de la sesión (fetch directo para distinguir 404 «no desplegada»). */
  private async callFunction<T>(body: Record<string, unknown>): Promise<{ ok: true; value: T } | { ok: false; error: FunctionError }> {
    const client = supabase;
    if (!client) return { ok: false, error: { code: 'NO_SUPABASE', message: 'Supabase no está configurado en esta aplicación.' } };
    try {
      const { data } = await client.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return { ok: false, error: { code: 'UNAUTHORIZED', message: 'Tu sesión ha caducado. Vuelve a iniciar sesión.' } };
      const res = await fetch(`${environment.supabaseUrl.trim().replace(/\/+$/, '')}/functions/v1/${FUNCTION_NAME}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, apikey: environment.supabaseAnonKey.trim() },
        body: JSON.stringify(body)
      });
      let payload: unknown = null;
      try {
        payload = await res.json();
      } catch {
        payload = null;
      }
      if (res.ok) return { ok: true, value: payload as T };
      const err = payload as Partial<FunctionError> | null;
      if (res.status === 404 && !err?.code) return { ok: false, error: { code: 'NOT_DEPLOYED', message: 'Función no desplegada.' } };
      return { ok: false, error: { code: err?.code ?? `HTTP_${res.status}`, message: err?.message ?? `La función respondió con error ${res.status}.` } };
    } catch {
      // Fallo de red/CORS: lo más habitual es que la función no exista todavía en el proyecto.
      return { ok: false, error: { code: 'NOT_DEPLOYED', message: 'No se pudo contactar con la función.' } };
    }
  }
}
