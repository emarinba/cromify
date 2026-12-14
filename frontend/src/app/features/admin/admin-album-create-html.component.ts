import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { demoCategories, demoCollectionKinds } from '../catalog-demo/demo-albums';
import { AdminDataService } from './admin-data.service';
import { ADMIN_CSS } from './admin-styles';
import { HtmlChecklist, HtmlChecklistParserService, LocalImageIndex } from './html-checklist-parser.service';

const MAX_HTML_BYTES = 30 * 1024 * 1024;
const UPLOAD_BATCH = 6;
const REMOTE_BATCH = 15;
const REMOTE_RETRY_BATCH = 8;
const REMOTE_CHUNK_GUARD = 200;
const PREVIEW_ROWS = 40;
const EMPTY_INDEX: LocalImageIndex = { byPath: new Map(), byName: new Map(), count: 0 };

interface RemoteResponse {
  coverUploaded?: boolean;
  imagesUploaded: number;
  imagesFailed: number;
  pendingImages: { code: string; urls: string[] }[];
}

const safeName = (code: string): string => code.replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'x';

/**
 * Modo «Importar desde HTML guardado» de `/admin/albums/new`: lee en el navegador una checklist guardada con
 * Ctrl+S («Página web, completa»), empareja sus imágenes con la carpeta `*_files`, sube las fotos locales
 * directamente a Storage y crea el álbum como borrador (`published = false`).
 */
@Component({
  selector: 'app-admin-album-create-html',
  standalone: true,
  template: `
    @if (message()) {
      <p class="alert alert--error" role="alert">{{ message() }}</p>
    }

    <section class="card" aria-labelledby="ch-h">
      <h2 id="ch-h">Importar desde HTML guardado (Checklist)</h2>
      <p class="muted pad">
        En tu navegador abre la checklist y guárdala con <strong>Ctrl + S</strong> → «Página web, completa». Después selecciona
        <strong>la carpeta</strong> que contiene el <code>.html</code> y su carpeta <code>*_files</code>, o ambos a la vez. El álbum se creará como
        <strong>borrador</strong>.
      </p>
      <div class="row">
        <label class="kr-btn kr-btn--primary">
          Seleccionar carpeta guardada
          <input type="file" class="kr-visually-hidden" webkitdirectory [disabled]="busy()" (change)="onFiles($event)" />
        </label>
        <label class="kr-btn kr-btn--secondary">
          Seleccionar archivos (.html + imágenes)
          <input type="file" class="kr-visually-hidden" multiple accept=".html,.htm,image/jpeg,image/png,image/webp,image/gif" [disabled]="busy()" (change)="onFiles($event)" />
        </label>
      </div>
      <label class="field">
        <span>URL de origen (opcional)</span>
        <input type="url" inputmode="url" placeholder="https://www.laststicker.com/es/cards/…" [value]="sourceUrl()" [disabled]="busy()" (input)="sourceUrl.set($any($event.target).value)" />
        <small class="muted">Si no tienes las imágenes en local, la Edge Function las descargará de la web usando esta URL como Referer.</small>
      </label>
      @if (fileInfo()) {
        <p class="muted" role="status">{{ fileInfo() }}</p>
      }
    </section>

    @if (checklist(); as c) {
      <section class="card block" aria-labelledby="hm-h">
        <h2 id="hm-h">Datos del álbum</h2>
        <div class="form">
          <label class="field">
            <span>Título *</span>
            <input maxlength="160" required [value]="title()" [disabled]="busy()" (input)="title.set($any($event.target).value)" />
          </label>
          <label class="field">
            <span>Editorial / colección</span>
            <input maxlength="120" [value]="publisher()" [disabled]="busy()" (input)="publisher.set($any($event.target).value)" />
          </label>
          <label class="field">
            <span>Año / temporada</span>
            <input maxlength="40" [value]="seasonYear()" [disabled]="busy()" (input)="seasonYear.set($any($event.target).value)" />
          </label>
          <label class="field">
            <span>Categoría</span>
            <select [disabled]="busy()" (change)="category.set($any($event.target).value)">
              @for (k of categories; track k.id) {
                <option [value]="k.id" [selected]="k.id === category()">{{ k.label }}</option>
              }
            </select>
          </label>
          <label class="field">
            <span>Tipo</span>
            <select [disabled]="busy()" (change)="kind.set($any($event.target).value)">
              @for (k of kinds; track k.id) {
                <option [value]="k.id" [selected]="k.id === kind()">{{ k.label }}</option>
              }
            </select>
          </label>
          <label class="field">
            <span>Descripción</span>
            <input maxlength="2000" [value]="description()" [disabled]="busy()" (input)="description.set($any($event.target).value)" />
          </label>
        </div>
      </section>

      <section class="card block" aria-labelledby="hp-h">
        <h2 id="hp-h">Vista previa</h2>
        <ul class="stats">
          <li><strong>{{ c.stickers.length }}</strong><span>cromos</span></li>
          <li><strong>{{ useSections() ? c.sections.length : 0 }}</strong><span>secciones</span></li>
          <li><strong>{{ matched() }}</strong><span>fotos locales emparejadas</span></li>
          <li><strong>{{ remoteOnly() }}</strong><span>solo con URL remota</span></li>
          <li><strong>{{ coverLabel() }}</strong><span>portada</span></li>
        </ul>
        @for (w of c.warnings; track w) {
          <p class="muted">⚠ {{ w }}</p>
        }
        @if (localCount() > 0 && matched() === 0) {
          <p class="alert alert--error">Se cargaron {{ localCount() }} imágenes, pero ninguna coincide con el HTML. Selecciona la carpeta completa (HTML + <code>*_files</code>).</p>
        }
        <div class="row">
          <label class="check">
            <input type="checkbox" [checked]="useSections()" [disabled]="busy()" (change)="useSections.set($any($event.target).checked)" />
            <span>Crear secciones a partir de los encabezados</span>
          </label>
          <label class="kr-btn kr-btn--secondary kr-btn--small">
            Elegir otra portada…
            <input type="file" class="kr-visually-hidden" accept="image/jpeg,image/png,image/webp,image/gif" [disabled]="busy()" (change)="onCover($event)" />
          </label>
        </div>

        <div class="scroll">
          <table>
            <caption class="kr-visually-hidden">Primeros cromos detectados</caption>
            <thead><tr><th>Sección</th><th>Código</th><th>Nombre</th><th>Variante</th><th>Foto</th></tr></thead>
            <tbody>
              @for (st of c.stickers.slice(0, previewRows); track st.code) {
                <tr>
                  <td>{{ useSections() ? st.section || '—' : '—' }}</td>
                  <td>{{ st.code }}</td>
                  <td>{{ st.name }}</td>
                  <td>{{ st.variant }}</td>
                  <td>{{ st.localFile ? 'local' : st.refs.length > 0 ? 'remota' : '—' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (c.stickers.length > previewRows) {
          <p class="muted">Mostrando los primeros {{ previewRows }} cromos.</p>
        }

        @if (busy()) {
          <div class="progress" role="status" aria-live="polite">
            <div class="bar" [style.width.%]="percent()"></div>
          </div>
          <p class="muted">{{ phase() }}</p>
        }
        @if (createdId()) {
          <p class="alert alert--ok">Borrador creado. {{ resultNote() }}</p>
          <button type="button" class="kr-btn kr-btn--primary" (click)="openAlbum()">Abrir el borrador</button>
        } @else {
          <p class="muted">Se creará como <strong>borrador</strong>: no será visible para los usuarios hasta que lo publiques.</p>
          <button type="button" class="kr-btn kr-btn--primary" [disabled]="!canCreate()" (click)="create()">
            {{ busy() ? 'Creando…' : 'Crear borrador con estos datos' }}
          </button>
        }
      </section>
    }
  `,
  styles: [
    ADMIN_CSS,
    `
      .block { margin-block-start: var(--kr-space-4); }
      .card h2 { margin-block-end: var(--kr-space-2); }
      .pad { margin-block-end: var(--kr-space-3); }
      .row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--kr-space-3); margin-block-end: var(--kr-space-3); }
      .form { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: var(--kr-space-4); }
      .field { display: flex; flex-direction: column; gap: var(--kr-space-1); margin-block-end: var(--kr-space-2); font-size: 0.875rem; font-weight: 500; }
      .check { display: inline-flex; align-items: center; gap: var(--kr-space-2); font-size: 0.875rem; }
      .check input { width: auto; min-height: 0; }
      code { font-size: 0.8125rem; }
      .stats { display: flex; flex-wrap: wrap; gap: var(--kr-space-3); margin: 0 0 var(--kr-space-3); padding: 0; list-style: none; }
      .stats li { display: flex; flex-direction: column; min-width: 8rem; padding: var(--kr-space-3); background: var(--kr-blue-100); border: 1px solid #c3d3f7; border-radius: var(--kr-radius-md); }
      .stats strong { font-family: var(--kr-font-display); font-size: 1.25rem; color: var(--kr-blue-900); }
      .stats span { font-size: 0.75rem; color: var(--kr-muted); }
      .scroll { max-height: 18rem; margin-block-end: var(--kr-space-3); overflow: auto; border: 1px solid var(--kr-line); border-radius: var(--kr-radius-md); }
      table { width: 100%; border-collapse: collapse; font-size: 0.8125rem; }
      th, td { padding: var(--kr-space-2) var(--kr-space-3); text-align: start; border-block-end: 1px solid var(--kr-line); }
      th { position: sticky; top: 0; background: var(--kr-blue-100); color: var(--kr-blue-900); }
      .progress { height: 0.625rem; margin-block-end: var(--kr-space-2); overflow: hidden; background: var(--kr-blue-100); border: 1px solid #c3d3f7; border-radius: var(--kr-radius-full); }
      .bar { height: 100%; background: var(--kr-blue-600); transition: width 0.2s; }
    `
  ]
})
export class AdminAlbumCreateHtmlComponent {
  private readonly data = inject(AdminDataService);
  private readonly parser = inject(HtmlChecklistParserService);
  private readonly router = inject(Router);

  protected readonly categories = demoCategories;
  protected readonly kinds = demoCollectionKinds;
  protected readonly previewRows = PREVIEW_ROWS;

  private images: LocalImageIndex = EMPTY_INDEX;
  private coverOverride: File | null = null;

  protected readonly checklist = signal<HtmlChecklist | null>(null);
  protected readonly fileInfo = signal('');
  protected readonly localCount = signal(0);
  protected readonly sourceUrl = signal('');
  protected readonly useSections = signal(true);
  protected readonly coverFile = signal<File | null>(null);

  protected readonly title = signal('');
  protected readonly publisher = signal('');
  protected readonly seasonYear = signal('');
  protected readonly description = signal('');
  protected readonly category = signal(demoCategories[0]?.id ?? 'otras');
  protected readonly kind = signal(demoCollectionKinds[0]?.id ?? 'cromos');

  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly phase = signal('');
  protected readonly done = signal(0);
  protected readonly total = signal(0);
  protected readonly createdId = signal('');
  protected readonly resultNote = signal('');

  protected readonly matched = computed(() => this.checklist()?.stickers.filter((s) => s.localFile).length ?? 0);
  protected readonly remoteOnly = computed(() => this.checklist()?.stickers.filter((s) => !s.localFile && s.refs.length > 0).length ?? 0);
  protected readonly percent = computed(() => (this.total() > 0 ? Math.round((this.done() / this.total()) * 100) : 0));
  protected readonly coverLabel = computed(() => {
    if (this.coverFile()) return 'local';
    return (this.checklist()?.coverRefs.length ?? 0) > 0 ? 'remota' : 'no';
  });
  protected readonly canCreate = computed(() => {
    const c = this.checklist();
    return !!c && c.stickers.length > 0 && this.title().trim() !== '' && !this.busy() && !this.createdId();
  });

  protected async onFiles(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const list = input.files ? Array.from(input.files) : [];
    input.value = '';
    if (list.length === 0) return;
    this.message.set('');
    this.createdId.set('');
    const picked = this.parser.pickFiles(list);
    if (!picked.html) {
      // Solo imágenes: se añaden a las ya cargadas y se reanaliza el HTML anterior.
      if (this.htmlText && picked.images.count > 0) {
        this.images = this.mergeIndex(this.images, picked.images);
        this.analyze();
      } else {
        this.message.set('No se ha encontrado ningún archivo .html/.htm en la selección.');
      }
      return;
    }
    if (picked.html.size > MAX_HTML_BYTES) {
      this.message.set('El HTML supera los 30 MB.');
      return;
    }
    this.htmlText = await picked.html.text();
    this.images = picked.images;
    this.coverOverride = null;
    const extra = picked.htmlCount > 1 ? ` (se usó «${picked.html.name}» de ${picked.htmlCount} HTML)` : '';
    this.fileInfo.set(`${picked.html.name} · ${picked.images.count} imágenes locales${extra}`);
    this.analyze();
  }

  private htmlText = '';

  private analyze(): void {
    const c = this.parser.parse(this.htmlText, this.images);
    this.localCount.set(this.images.count);
    this.checklist.set(c);
    this.coverFile.set(this.coverOverride ?? c.coverFile);
    if (!this.title()) this.title.set(c.title);
    if (!this.seasonYear()) this.seasonYear.set(c.seasonYear);
    if (c.stickers.length === 0) this.message.set(c.warnings[0] ?? 'No se encontraron cromos en el HTML.');
  }

  protected onCover(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    if (!file) return;
    this.coverOverride = file;
    this.coverFile.set(file);
  }

  protected openAlbum(): void {
    void this.router.navigate(['/admin/albums', this.createdId()]);
  }

  private mergeIndex(a: LocalImageIndex, b: LocalImageIndex): LocalImageIndex {
    return { byPath: new Map([...a.byPath, ...b.byPath]), byName: new Map([...a.byName, ...b.byName]), count: a.count + b.count };
  }

  protected async create(): Promise<void> {
    const c = this.checklist();
    if (!c || !this.canCreate()) return;
    const source = this.sourceUrl().trim();
    if (source && !/^https?:\/\/\S+$/i.test(source)) {
      this.message.set('La URL de origen debe ser una URL http(s) válida.');
      return;
    }
    this.message.set('');
    this.busy.set(true);
    this.done.set(0);
    this.total.set(0);
    const paths: string[] = [];
    try {
      // 1. Álbum en borrador (sin contenido todavía).
      this.phase.set('Creando el borrador…');
      const created = await this.data.saveAlbum({
        title: this.title(),
        publisher: this.publisher(),
        seasonYear: this.seasonYear(),
        coverUrl: '',
        description: this.description(),
        category: this.category(),
        kind: this.kind()
      });
      if (!created.ok) {
        this.message.set(created.error);
        return;
      }
      const albumId = created.value;

      // 2. Subida directa de fotos locales (lotes paralelos) con progreso.
      const names = new Map<string, string>();
      const used = new Set<string>();
      for (const s of c.stickers) {
        let n = safeName(s.code);
        for (let i = 2; used.has(n.toLowerCase()); i++) n = `${safeName(s.code)}-${i}`;
        used.add(n.toLowerCase());
        names.set(s.code, n);
      }
      const cover = this.coverFile();
      const jobs: { key: string; name: string; file: File }[] = c.stickers
        .filter((s) => s.localFile)
        .map((s) => ({ key: s.code, name: `stickers/${names.get(s.code)}`, file: s.localFile as File }));
      if (cover) jobs.unshift({ key: '\u0000cover', name: 'cover', file: cover });
      this.total.set(jobs.length);
      const urls = new Map<string, string>();
      let failed = 0;
      for (let i = 0; i < jobs.length; i += UPLOAD_BATCH) {
        this.phase.set(`Subiendo imágenes… ${this.done()} / ${jobs.length}`);
        await Promise.all(
          jobs.slice(i, i + UPLOAD_BATCH).map(async (job) => {
            let r = await this.data.uploadNamedImage(albumId, job.name, job.file);
            if (!r.ok) r = await this.data.uploadNamedImage(albumId, job.name, job.file); // un reintento
            if (r.ok) {
              urls.set(job.key, r.value.url);
              paths.push(r.value.path);
            } else {
              failed++;
            }
            this.done.update((n) => n + 1);
          })
        );
      }

      // 3. Cromos y secciones en lotes (importInto inserta de 500 en 500) + portada subida.
      this.phase.set('Guardando secciones y cromos…');
      const coverPublic = urls.get('\u0000cover') ?? '';
      const parsed = this.parser.toParsedImport(c, { title: this.title(), coverUrl: coverPublic }, urls, this.useSections());
      const imported = await this.data.importInto(albumId, parsed, 'add', coverPublic !== '');
      if (!imported.ok) {
        await this.data.discardAlbum(albumId, paths);
        this.message.set(`${imported.error} No se ha creado ningún álbum.`);
        return;
      }

      // 4. Sin foto local: se delega la descarga remota en la Edge Function (con Referer = URL origen).
      let remoteNote = '';
      if (source) {
        remoteNote = await this.downloadRemote(albumId, c, source, urls, coverPublic !== '');
      }

      const notes = [`${c.stickers.length} cromos, ${imported.value.sectionsCreated} secciones, ${[...urls.keys()].filter((k) => k !== '\u0000cover').length} fotos subidas.`];
      if (failed > 0) notes.push(`${failed} imágenes no se pudieron subir.`);
      if (remoteNote) notes.push(remoteNote);
      this.resultNote.set(notes.join(' '));
      if (failed === 0 && !remoteNote) {
        await this.router.navigate(['/admin/albums', albumId]);
        return;
      }
      this.createdId.set(albumId);
    } catch {
      this.message.set('La importación se interrumpió. Revisa tu conexión y el estado de los álbumes.');
    } finally {
      this.busy.set(false);
    }
  }

  /** Descarga por lotes (la función tiene límite de tiempo) las fotos y la portada que no estaban en local. */
  private async downloadRemote(albumId: string, c: HtmlChecklist, source: string, uploaded: ReadonlyMap<string, string>, hasCover: boolean): Promise<string> {
    let pending = c.stickers
      .filter((s) => !uploaded.has(s.code))
      .map((s) => ({ code: s.code, urls: this.parser.remoteUrls(s.refs, source).slice(0, 3) }))
      .filter((j) => j.urls.length > 0);
    const coverUrls = hasCover ? [] : this.parser.remoteUrls(c.coverRefs, source);
    if (pending.length === 0 && coverUrls.length === 0) return '';

    this.done.set(0);
    this.total.set(pending.length);
    const initial = pending.length;
    let ok = 0;
    let coverDone = false;
    let cover = coverUrls;
    for (let round = 0; round < REMOTE_CHUNK_GUARD && (pending.length > 0 || cover.length > 0); round++) {
      this.phase.set(`Descargando imágenes remotas… ${initial - pending.length} / ${initial}`);
      let size = REMOTE_BATCH;
      let r = await this.data.callAlbumFunction<RemoteResponse>({ action: 'continue_images', albumId, referer: source, limit: size, items: pending.slice(0, size), coverUrls: cover });
      if (!r.ok) {
        // Error transitorio (546/504…): un único reintento con un lote más pequeño.
        size = REMOTE_RETRY_BATCH;
        r = await this.data.callAlbumFunction<RemoteResponse>({ action: 'continue_images', albumId, referer: source, limit: size, items: pending.slice(0, size), coverUrls: cover });
      }
      if (!r.ok) return `La descarga remota falló: ${r.error} Puedes reintentarlo desde el editor.`;
      ok += r.value.imagesUploaded;
      coverDone ||= r.value.coverUploaded === true;
      cover = []; // la portada solo se intenta en la primera llamada
      const next = [...r.value.pendingImages, ...pending.slice(size)];
      const progress = pending.length - next.length;
      pending = next;
      this.done.set(initial - pending.length);
      if (progress <= 0) break; // sin avance: evita bucles infinitos
    }
    const missing = initial - ok;
    const parts = [`Descarga remota: ${ok} de ${initial} fotos`];
    if (coverUrls.length > 0) parts.push(coverDone ? 'portada descargada' : 'portada no disponible');
    return missing > 0 || (coverUrls.length > 0 && !coverDone) ? `${parts.join(', ')}. Las que faltan puedes añadirlas desde el editor.` : '';
  }
}
