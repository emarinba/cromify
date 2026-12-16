import { Component, computed, inject, input, model, signal } from '@angular/core';
import { AdminDataService } from './admin-data.service';
import { ADMIN_CSS } from './admin-styles';
import { compressImage } from './image-compress';

interface CoverCandidate {
  readonly imageUrl: string;
  readonly thumbnailUrl: string;
  readonly source: string;
  readonly pageUrl: string;
}

/**
 * Portada del álbum: vista previa siempre visible y tres vías para cambiarla —búsqueda asistida por IA (candidatas a
 * elegir), subida desde el dispositivo (redimensionada a ≤ 900 px en WebP/JPEG) o URL manual—. La imagen resultante se
 * guarda SIEMPRE en el bucket público `album-covers` (URL propia, sin hotlinking). El valor se aplica al álbum al
 * guardar el formulario que contiene este campo.
 */
@Component({
  selector: 'app-admin-cover-field',
  standalone: true,
  template: `
    <div class="cover">
      <div class="preview" [class.has]="!!coverUrl()">
        @if (coverUrl()) {
          <img [src]="coverUrl()" [alt]="'Portada actual de ' + (title() || 'el álbum')" />
        } @else {
          <span>Sin portada</span>
        }
      </div>
      <div class="fields">
        <span class="lbl">Portada</span>
        <div class="row">
          <button type="button" class="kr-btn kr-btn--primary kr-btn--small" [disabled]="busy() || title().trim().length < 2" (click)="search()">
            {{ searching() ? 'Buscando…' : 'Buscar portada con IA' }}
          </button>
          <label class="kr-btn kr-btn--secondary kr-btn--small" [class.off]="busy()">
            {{ uploading() ? 'Subiendo…' : coverUrl() ? 'Cambiar imagen' : 'Subir imagen' }}
            <input type="file" class="kr-visually-hidden" accept="image/*" [disabled]="busy()" (change)="upload($event)" />
          </label>
          @if (coverUrl()) {
            <button type="button" class="kr-btn kr-btn--small kr-btn--danger" [disabled]="busy()" (click)="remove()">Quitar portada</button>
          }
        </div>
        @if (title().trim().length < 2) {
          <span class="muted">Escribe el título del álbum para poder buscar su portada con IA.</span>
        }

        @if (candidates().length > 0) {
          <div class="cands" role="group" aria-label="Candidatas de portada">
            <span class="muted">Elige la correcta con un clic:</span>
            <ul>
              @for (c of candidates(); track c.imageUrl; let i = $index) {
                <li>
                  <button type="button" class="cand" [disabled]="busy()" [attr.aria-label]="'Usar la candidata ' + (i + 1) + (c.source ? ' de ' + c.source : '')" (click)="choose(c)">
                    <img [src]="c.thumbnailUrl || c.imageUrl" alt="" loading="lazy" referrerpolicy="no-referrer" />
                    <small>{{ c.source || 'Candidata ' + (i + 1) }}</small>
                  </button>
                </li>
              }
            </ul>
          </div>
        }

        <label class="field">
          <span>…o pega una URL</span>
          <input type="url" inputmode="url" placeholder="https://…" [value]="manualUrl()" (input)="manualUrl.set($any($event.target).value)" />
        </label>
        @if (needsImport()) {
          <button type="button" class="kr-btn kr-btn--secondary kr-btn--small" [disabled]="busy()" (click)="importManual()">
            {{ importing() ? 'Guardando…' : 'Descargar y guardar en Kromly' }}
          </button>
        }
        @if (message()) {
          <p class="msg" [class.msg--error]="isError()" [attr.role]="isError() ? 'alert' : 'status'">{{ message() }}</p>
        }
        <span class="muted">La portada se guarda en el almacenamiento de Kromly y se aplica al álbum al pulsar «Guardar».</span>
      </div>
    </div>
  `,
  styles: [
    ADMIN_CSS,
    `
      :host { display: block; }
      .cover { display: flex; flex-wrap: wrap; gap: var(--kr-space-4); }
      .preview { display: flex; align-items: center; justify-content: center; flex: none; width: 9rem; aspect-ratio: 3 / 4; overflow: hidden; font-size: 0.75rem; color: var(--kr-muted); background: var(--kr-bg); border: 1px dashed var(--kr-line-strong); border-radius: var(--kr-radius-md); }
      .preview.has { border-style: solid; }
      .preview img { width: 100%; height: 100%; object-fit: cover; }
      .fields { display: flex; flex: 1; min-width: 14rem; flex-direction: column; align-items: flex-start; gap: var(--kr-space-2); }
      .lbl { font-size: 0.875rem; font-weight: 500; }
      .row { display: flex; flex-wrap: wrap; gap: var(--kr-space-2); }
      .muted { margin: 0; font-size: 0.8125rem; color: var(--kr-muted); }
      .field { display: flex; width: 100%; flex-direction: column; gap: var(--kr-space-1); font-size: 0.875rem; font-weight: 500; }
      .off { opacity: 0.6; pointer-events: none; }
      .cands ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr)); gap: var(--kr-space-2); margin: var(--kr-space-1) 0 0; padding: 0; list-style: none; }
      .cand { display: flex; width: 100%; flex-direction: column; gap: 0.25rem; padding: var(--kr-space-1); font: inherit; color: var(--kr-ink); text-align: center; cursor: pointer; background: var(--kr-surface); border: 1px solid var(--kr-line-strong); border-radius: var(--kr-radius-md); }
      .cand:hover:not([disabled]) { border-color: var(--kr-blue-600); background: var(--kr-blue-100); }
      .cand:focus-visible { outline: 3px solid var(--kr-blue-600); outline-offset: 2px; }
      .cand[disabled] { cursor: progress; opacity: 0.6; }
      .cand img { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; border-radius: var(--kr-radius-sm, 4px); background: var(--kr-bg); }
      .cand small { overflow: hidden; font-size: 0.6875rem; color: var(--kr-muted); text-overflow: ellipsis; white-space: nowrap; }
      .msg { margin: 0; font-size: 0.8125rem; color: var(--kr-green-700); }
      .msg--error { color: var(--kr-red-700); }
    `
  ]
})
export class AdminCoverFieldComponent {
  private readonly data = inject(AdminDataService);

  /** URL de la portada (enlazable con `[(coverUrl)]`). */
  readonly coverUrl = model('');
  /** `null` mientras el álbum aún no existe (las imágenes van a la carpeta `new/`). */
  readonly albumId = input<string | null>(null);
  readonly title = input('');
  readonly publisher = input('');
  readonly seasonYear = input('');

  protected readonly manualUrl = signal('');
  protected readonly candidates = signal<readonly CoverCandidate[]>([]);
  protected readonly searching = signal(false);
  protected readonly uploading = signal(false);
  protected readonly importing = signal(false);
  protected readonly message = signal('');
  protected readonly isError = signal(false);

  protected readonly busy = computed(() => this.searching() || this.uploading() || this.importing());
  /** La URL escrita es externa (no es ya una imagen de Storage propio) y hay que descargarla y guardarla. */
  protected readonly needsImport = computed(() => /^https?:\/\/\S+$/i.test(this.manualUrl().trim()) && this.manualUrl().trim() !== this.coverUrl());

  private say(text: string, error = false): void {
    this.message.set(text);
    this.isError.set(error);
  }

  protected async search(): Promise<void> {
    if (this.busy()) return;
    this.say('');
    this.candidates.set([]);
    this.searching.set(true);
    const r = await this.data.searchCover({ title: this.title().trim(), publisher: this.publisher().trim(), seasonYear: this.seasonYear().trim() });
    this.searching.set(false);
    if (!r.ok) return this.say(r.error, true);
    this.candidates.set(r.value.candidates ?? []);
    if ((r.value.candidates ?? []).length === 0) this.say('No he encontrado candidatas. Prueba con un título más concreto, sube una imagen o pega una URL.', true);
  }

  protected async choose(c: CoverCandidate): Promise<void> {
    await this.importFrom(c.imageUrl, c.pageUrl);
  }

  protected async importManual(): Promise<void> {
    await this.importFrom(this.manualUrl().trim(), '');
  }

  private async importFrom(url: string, pageUrl: string): Promise<void> {
    if (this.busy()) return;
    this.say('');
    this.importing.set(true);
    const r = await this.data.importCover(this.albumId(), url, pageUrl);
    this.importing.set(false);
    if (!r.ok) return this.say(r.error, true);
    this.coverUrl.set(r.value);
    this.manualUrl.set('');
    this.candidates.set([]);
    this.say('Portada guardada en Kromly. Pulsa «Guardar» para aplicarla al álbum.');
  }

  protected async upload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.busy()) return;
    if (!file.type.startsWith('image/')) return this.say('El fichero no es una imagen.', true);
    this.say('');
    this.uploading.set(true);
    let blob: Blob;
    try {
      blob = await compressImage(file);
    } catch {
      this.uploading.set(false);
      return this.say('No se ha podido leer esa imagen. Prueba con un JPG, PNG o WebP.', true);
    }
    const r = await this.data.uploadCoverBlob(this.albumId(), blob);
    this.uploading.set(false);
    if (!r.ok) return this.say(r.error, true);
    this.coverUrl.set(r.value);
    this.candidates.set([]);
    this.say('Imagen subida. Pulsa «Guardar» para aplicarla al álbum.');
  }

  protected remove(): void {
    this.coverUrl.set('');
    this.manualUrl.set('');
    this.say('Portada quitada. Pulsa «Guardar» para aplicar el cambio.');
  }
}
