import { Component, computed, inject, input, output, signal } from '@angular/core';
import { AdminDataService } from './admin-data.service';
import { ADMIN_CSS } from './admin-styles';
import { ParsedImport, parseImport, toCsv, toJson } from './album-io';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const PREVIEW_ROWS = 50;

/** Pestaña «Importar / Exportar»: JSON y CSV (formato documentado en `album-io.ts`). */
@Component({
  selector: 'app-admin-album-io',
  standalone: true,
  template: `
    @if (message()) {
      <p class="alert" [class.alert--error]="isError()" [class.alert--ok]="!isError()" [attr.role]="isError() ? 'alert' : 'status'">{{ message() }}</p>
    }

    <section class="card" aria-labelledby="exp-h">
      <h2 id="exp-h">Exportar</h2>
      <p class="muted pad">Descarga el álbum completo (metadatos, secciones y cromos).</p>
      <div class="row">
        <button type="button" class="kr-btn kr-btn--secondary" [disabled]="busy()" (click)="download('json')">Exportar JSON</button>
        <button type="button" class="kr-btn kr-btn--secondary" [disabled]="busy()" (click)="download('csv')">Exportar CSV</button>
      </div>
    </section>

    <section class="card block" aria-labelledby="imp-h">
      <h2 id="imp-h">Importar</h2>
      @if (isPublished()) {
        <p class="alert alert--error" role="status">Este álbum está publicado. Pásalo a borrador para poder importar; el álbum seguirá siendo borrador tras importar.</p>
      }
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

      @if (parsed(); as p) {
        <div class="preview">
          @if (p.errors.length > 0) {
            <div class="alert alert--error" role="alert">
              <strong>Errores que impiden importar:</strong>
              <ul>
                @for (e of p.errors; track e) {
                  <li>{{ e }}</li>
                }
              </ul>
            </div>
          }
          @if (p.warnings.length > 0) {
            <p class="muted">{{ p.warnings.length }} avisos (p. ej. {{ p.warnings[0] }})</p>
          }
          <p><strong>{{ p.sections.length }}</strong> secciones · <strong>{{ p.stickers.length }}</strong> cromos detectados</p>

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
              <thead><tr><th>Sección</th><th>Código</th><th>Nombre</th><th>Tipo</th><th>Foto</th></tr></thead>
              <tbody>
                @for (st of p.stickers.slice(0, previewRows); track st.code) {
                  <tr><td>{{ st.section || '—' }}</td><td>{{ st.code }}</td><td>{{ st.name }}</td><td>{{ st.variant }}</td><td>{{ st.imageUrl ? 'Sí' : '—' }}</td></tr>
                }
              </tbody>
            </table>
          </div>
          @if (p.stickers.length > previewRows) {
            <p class="muted">Mostrando los primeros {{ previewRows }} cromos.</p>
          }

          <fieldset class="modes">
            <legend>Modo de importación</legend>
            <label><input type="radio" name="mode" value="add" [checked]="mode() === 'add'" (change)="mode.set('add'); confirmReplace.set(false)" /> Añadir a lo existente (los códigos que ya existen se omiten)</label>
            <label><input type="radio" name="mode" value="replace" [checked]="mode() === 'replace'" (change)="mode.set('replace')" /> Reemplazar checklist del borrador</label>
          </fieldset>
          @if (mode() === 'replace') {
            <label class="check">
              <input type="checkbox" [checked]="confirmReplace()" (change)="confirmReplace.set($any($event.target).checked)" />
              <span>Entiendo que se borrarán todas las secciones y cromos actuales de este álbum.</span>
            </label>
          }
          @if (hasMeta()) {
            <label class="check">
              <input type="checkbox" [checked]="updateMeta()" (change)="updateMeta.set($any($event.target).checked)" />
              <span>Actualizar también los datos del álbum (título, editorial, temporada, descripción y portada) si vienen en el fichero.</span>
            </label>
          }
          <p class="muted">El álbum se mantiene como <strong>borrador</strong>: importar nunca lo publica.</p>
          <button type="button" class="kr-btn kr-btn--primary" [disabled]="!canImport()" (click)="runImport()">
            {{ busy() ? 'Importando…' : 'Confirmar importación' }}
          </button>
        </div>
      }
    </section>
  `,
  styles: [
    ADMIN_CSS,
    `
      .block { margin-block-start: var(--kr-space-4); }
      .card h2 { margin-block-end: var(--kr-space-2); }
      .pad { margin-block-end: var(--kr-space-3); }
      .row { display: flex; flex-wrap: wrap; gap: var(--kr-space-2); margin-block-end: var(--kr-space-3); }
      .field { display: flex; flex-direction: column; gap: var(--kr-space-1); margin-block-end: var(--kr-space-3); font-size: 0.875rem; font-weight: 500; }
      textarea { font-family: ui-monospace, Menlo, monospace; font-size: 0.8125rem; }
      .preview { margin-block-start: var(--kr-space-5); padding-block-start: var(--kr-space-4); border-block-start: 1px solid var(--kr-line); }
      .scroll { max-height: 18rem; margin-block-end: var(--kr-space-3); overflow: auto; border: 1px solid var(--kr-line); border-radius: var(--kr-radius-md); }
      table { width: 100%; border-collapse: collapse; font-size: 0.8125rem; }
      th, td { padding: var(--kr-space-2) var(--kr-space-3); text-align: start; border-block-end: 1px solid var(--kr-line); }
      th { position: sticky; top: 0; background: var(--kr-blue-100); color: var(--kr-blue-900); }
      .modes { display: grid; gap: var(--kr-space-2); margin: var(--kr-space-3) 0; padding: var(--kr-space-3); border: 1px solid var(--kr-line); border-radius: var(--kr-radius-md); }
      .modes label, .check { display: flex; align-items: center; gap: var(--kr-space-2); font-size: 0.9375rem; }
      .modes input, .check input { width: 1.25rem; min-height: 1.25rem; flex: none; }
      .check { margin-block-end: var(--kr-space-3); }
    `
  ]
})
export class AdminAlbumIoComponent {
  readonly albumId = input.required<string>();
  /** Solo `true` estricto bloquea la importación; `false`, `null` o `undefined` son borrador. */
  readonly published = input<boolean | null | undefined>(false);
  readonly changed = output<void>();
  /** Se emite cuando la importación ha actualizado los datos del álbum (título, portada…). */
  readonly metaChanged = output<void>();

  private readonly data = inject(AdminDataService);

  protected readonly previewRows = PREVIEW_ROWS;
  protected readonly text = signal('');
  protected readonly parsed = signal<ParsedImport | null>(null);
  protected readonly mode = signal<'add' | 'replace'>('add');
  protected readonly confirmReplace = signal(false);
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly isError = signal(false);

  protected readonly isPublished = computed(() => this.published() === true);
  protected readonly updateMeta = signal(false);
  protected readonly hasMeta = computed(() => {
    const a = this.parsed()?.album;
    return !!a && !!(a.title || a.publisher || a.seasonYear || a.description || a.coverUrl);
  });

  protected readonly canImport = computed(() => {
    const p = this.parsed();
    if (!p || p.errors.length > 0 || p.stickers.length === 0 || this.busy() || this.isPublished()) return false;
    return this.mode() === 'add' || this.confirmReplace();
  });

  protected countIn(p: ParsedImport, title: string): number {
    const n = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const k = n(title);
    return p.stickers.filter((s) => n(s.section) === k).length;
  }

  protected withoutSection(p: ParsedImport): number {
    return p.stickers.filter((s) => !s.section).length;
  }

  protected async download(format: 'json' | 'csv'): Promise<void> {
    this.busy.set(true);
    const r = await this.data.exportAlbum(this.albumId());
    this.busy.set(false);
    if (!r.ok) return this.fail(r.error);
    const body = format === 'json' ? toJson(r.value) : toCsv(r.value);
    const slug = r.value.album.title.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'album';
    const blob = new Blob([body], { type: format === 'json' ? 'application/json;charset=utf-8' : 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kromly-${slug}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    this.ok(`Exportación ${format.toUpperCase()} descargada.`);
  }

  protected async readFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return this.fail('El fichero supera los 5 MB.');
    this.text.set(await file.text());
    this.analyze();
  }

  protected analyze(): void {
    this.message.set('');
    this.confirmReplace.set(false);
    this.parsed.set(parseImport(this.text()));
  }

  protected async runImport(): Promise<void> {
    const p = this.parsed();
    if (!p || !this.canImport()) return;
    this.busy.set(true);
    const r = await this.data.importInto(this.albumId(), p, this.mode(), this.updateMeta() && this.hasMeta());
    this.busy.set(false);
    if (!r.ok) return this.fail(r.error);
    const { sectionsCreated, stickersCreated, stickersSkipped, metaUpdated } = r.value;
    this.ok(`Importación completada: ${sectionsCreated} secciones y ${stickersCreated} cromos creados${stickersSkipped ? `, ${stickersSkipped} omitidos por código existente` : ''}.${metaUpdated ? ' Datos del álbum actualizados.' : ''} El álbum sigue en borrador.`);
    this.parsed.set(null);
    this.text.set('');
    this.confirmReplace.set(false);
    this.changed.emit();
    if (metaUpdated) this.metaChanged.emit();
  }

  private ok(text: string): void {
    this.isError.set(false);
    this.message.set(text);
  }

  private fail(text: string): void {
    this.isError.set(true);
    this.message.set(text);
  }
}
