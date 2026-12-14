import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { demoCategories, demoCollectionKinds } from '../catalog-demo/demo-albums';
import { AdminDataService, AlbumDraft } from './admin-data.service';
import { ADMIN_CSS } from './admin-styles';
import { ParsedImport, parseImport } from './album-io';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const PREVIEW_ROWS = 50;

/**
 * Modo 1 de `/admin/albums/new`: alta completa desde CSV/JSON. Siempre crea el álbum como borrador
 * (`published = false`) y redirige a su editor.
 */
@Component({
  selector: 'app-admin-album-create-import',
  standalone: true,
  template: `
    @if (message()) {
      <p class="alert alert--error" role="alert">{{ message() }}</p>
    }

    <section class="card" aria-labelledby="ci-h">
      <h2 id="ci-h">Importar álbum completo</h2>
      <p class="muted pad">Sube un fichero .json o .csv (formato de «Exportar» del editor) o pega su contenido. El álbum se creará como <strong>borrador</strong>.</p>
      <div class="row">
        <label class="kr-btn kr-btn--secondary">
          Elegir fichero .json / .csv
          <input type="file" class="kr-visually-hidden" accept=".json,.csv,application/json,text/csv" (change)="readFile($event)" />
        </label>
      </div>
      <label class="field">
        <span>…o pega el contenido (CSV o JSON)</span>
        <textarea rows="6" spellcheck="false" [value]="text()" (input)="text.set($any($event.target).value)"></textarea>
      </label>
      <button type="button" class="kr-btn kr-btn--primary" [disabled]="!text().trim()" (click)="analyze()">Previsualizar</button>
    </section>

    @if (parsed(); as p) {
      @if (p.errors.length > 0) {
        <div class="alert alert--error block" role="alert">
          <strong>Errores que impiden crear el álbum:</strong>
          <ul>
            @for (e of p.errors; track e) {
              <li>{{ e }}</li>
            }
          </ul>
        </div>
      }

      <section class="card block" aria-labelledby="meta-h">
        <h2 id="meta-h">Datos del álbum</h2>
        @if (!hasTitle()) {
          <p class="muted pad">El fichero no trae título: escríbelo para poder crear el álbum.</p>
        }
        <div class="form">
          <label class="field">
            <span>Título *</span>
            <input maxlength="160" required [value]="title()" (input)="title.set($any($event.target).value)" />
          </label>
          <label class="field">
            <span>Editorial / colección</span>
            <input maxlength="120" [value]="publisher()" (input)="publisher.set($any($event.target).value)" />
          </label>
          <label class="field">
            <span>Año / temporada</span>
            <input maxlength="40" [value]="seasonYear()" (input)="seasonYear.set($any($event.target).value)" />
          </label>
          <label class="field">
            <span>Categoría</span>
            <select (change)="category.set($any($event.target).value)">
              @for (c of categories; track c.id) {
                <option [value]="c.id" [selected]="c.id === category()">{{ c.label }}</option>
              }
            </select>
          </label>
          <label class="field">
            <span>Tipo</span>
            <select (change)="kind.set($any($event.target).value)">
              @for (k of kinds; track k.id) {
                <option [value]="k.id" [selected]="k.id === kind()">{{ k.label }}</option>
              }
            </select>
          </label>
          <label class="field">
            <span>URL de la portada</span>
            <input type="url" inputmode="url" placeholder="https://…" [value]="coverUrl()" (input)="coverUrl.set($any($event.target).value)" />
          </label>
          <label class="field wide">
            <span>Descripción</span>
            <textarea maxlength="2000" [value]="description()" (input)="description.set($any($event.target).value)"></textarea>
          </label>
        </div>
      </section>

      <section class="card block" aria-labelledby="det-h">
        <h2 id="det-h">Contenido detectado</h2>
        <p><strong>{{ p.sections.length }}</strong> secciones · <strong>{{ p.stickers.length }}</strong> cromos</p>
        @if (p.warnings.length > 0) {
          <p class="muted">{{ p.warnings.length }} avisos (p. ej. {{ p.warnings[0] }})</p>
        }
        <div class="scroll">
          <table>
            <caption class="kr-visually-hidden">Secciones detectadas</caption>
            <thead><tr><th>Orden</th><th>Sección</th><th>Cromos</th></tr></thead>
            <tbody>
              @for (s of p.sections; track s.title) {
                <tr><td>{{ s.sortOrder }}</td><td>{{ s.title }}</td><td>{{ countIn(p, s.title) }}</td></tr>
              }
              @if (withoutSection(p) > 0) {
                <tr><td>—</td><td><em>Sin sección</em></td><td>{{ withoutSection(p) }}</td></tr>
              }
            </tbody>
          </table>
        </div>
        <div class="scroll">
          <table>
            <caption class="kr-visually-hidden">Primeros cromos detectados</caption>
            <thead><tr><th>Sección</th><th>Código</th><th>Nombre</th><th>Variante</th></tr></thead>
            <tbody>
              @for (st of p.stickers.slice(0, previewRows); track st.code) {
                <tr><td>{{ st.section || '—' }}</td><td>{{ st.code }}</td><td>{{ st.name }}</td><td>{{ st.variant }}</td></tr>
              }
            </tbody>
          </table>
        </div>
        @if (p.stickers.length > previewRows) {
          <p class="muted">Mostrando los primeros {{ previewRows }} cromos.</p>
        }
        <p class="muted">Se creará como <strong>borrador</strong>: no será visible para los usuarios hasta que lo publiques.</p>
        <button type="button" class="kr-btn kr-btn--primary" [disabled]="!canCreate()" (click)="create()">
          {{ busy() ? 'Creando…' : 'Crear borrador con estos datos' }}
        </button>
      </section>
    }
  `,
  styles: [
    ADMIN_CSS,
    `
      .block { margin-block-start: var(--kr-space-4); }
      .card h2 { margin-block-end: var(--kr-space-2); }
      .pad { margin-block-end: var(--kr-space-3); }
      .row { display: flex; flex-wrap: wrap; gap: var(--kr-space-2); margin-block-end: var(--kr-space-3); }
      .form { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: var(--kr-space-4); }
      .wide { grid-column: 1 / -1; }
      .field { display: flex; flex-direction: column; gap: var(--kr-space-1); margin-block-end: var(--kr-space-2); font-size: 0.875rem; font-weight: 500; }
      textarea { font-family: ui-monospace, Menlo, monospace; font-size: 0.8125rem; }
      .form textarea { font-family: inherit; font-size: 0.9375rem; }
      .scroll { max-height: 18rem; margin-block-end: var(--kr-space-3); overflow: auto; border: 1px solid var(--kr-line); border-radius: var(--kr-radius-md); }
      table { width: 100%; border-collapse: collapse; font-size: 0.8125rem; }
      th, td { padding: var(--kr-space-2) var(--kr-space-3); text-align: start; border-block-end: 1px solid var(--kr-line); }
      th { position: sticky; top: 0; background: var(--kr-blue-100); color: var(--kr-blue-900); }
    `
  ]
})
export class AdminAlbumCreateImportComponent {
  private readonly data = inject(AdminDataService);
  private readonly router = inject(Router);

  protected readonly categories = demoCategories;
  protected readonly kinds = demoCollectionKinds;
  protected readonly previewRows = PREVIEW_ROWS;

  protected readonly text = signal('');
  protected readonly parsed = signal<ParsedImport | null>(null);
  protected readonly busy = signal(false);
  protected readonly message = signal('');

  protected readonly title = signal('');
  protected readonly publisher = signal('');
  protected readonly seasonYear = signal('');
  protected readonly coverUrl = signal('');
  protected readonly description = signal('');
  protected readonly category = signal(demoCategories[0]?.id ?? 'otras');
  protected readonly kind = signal(demoCollectionKinds[0]?.id ?? 'cromos');

  protected readonly hasTitle = computed(() => this.title().trim() !== '');
  protected readonly canCreate = computed(() => {
    const p = this.parsed();
    return !!p && p.errors.length === 0 && (p.stickers.length > 0 || p.sections.length > 0) && this.hasTitle() && !this.busy();
  });

  protected countIn(p: ParsedImport, title: string): number {
    const n = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const k = n(title);
    return p.stickers.filter((s) => n(s.section) === k).length;
  }

  protected withoutSection(p: ParsedImport): number {
    return p.stickers.filter((s) => !s.section).length;
  }

  protected async readFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      this.message.set('El fichero supera los 5 MB.');
      return;
    }
    this.text.set(await file.text());
    this.analyze();
  }

  protected analyze(): void {
    this.message.set('');
    const p = parseImport(this.text());
    this.parsed.set(p);
    const a = p.album;
    this.title.set(a.title ?? '');
    this.publisher.set(a.publisher ?? '');
    this.seasonYear.set(a.seasonYear ?? '');
    this.coverUrl.set(a.coverUrl ?? '');
    this.description.set(a.description ?? '');
    // Categoría y tipo solo se aceptan si son valores conocidos del catálogo.
    this.category.set(this.categories.some((c) => c.id === a.category) && a.category ? a.category : (this.categories[0]?.id ?? 'otras'));
    this.kind.set(this.kinds.some((k) => k.id === a.kind) && a.kind ? a.kind : (this.kinds[0]?.id ?? 'cromos'));
  }

  protected async create(): Promise<void> {
    const p = this.parsed();
    if (!p || !this.canCreate()) return;
    const cover = this.coverUrl().trim();
    if (cover && !/^https?:\/\/\S+$/i.test(cover)) {
      this.message.set('La portada debe ser una URL http(s) válida.');
      return;
    }
    const draft: AlbumDraft = {
      title: this.title(),
      publisher: this.publisher(),
      seasonYear: this.seasonYear(),
      coverUrl: cover,
      description: this.description(),
      category: this.category(),
      kind: this.kind()
    };
    this.message.set('');
    this.busy.set(true);
    const r = await this.data.createFromImport(draft, p);
    this.busy.set(false);
    if (!r.ok) {
      this.message.set(r.error);
      return;
    }
    await this.router.navigate(['/admin/albums', r.value.id]);
  }
}
