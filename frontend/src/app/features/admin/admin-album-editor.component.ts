import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { albumCategories, collectionKinds } from '../catalog/albums';
import { AdminAlbumAiComponent } from './admin-album-ai.component';
import { AdminAlbumCreateHtmlComponent } from './admin-album-create-html.component';
import { AdminAlbumCreateTextComponent } from './admin-album-create-text.component';
import { AdminAlbumCreateImportComponent } from './admin-album-create-import.component';
import { AdminAlbumIoComponent } from './admin-album-io.component';
import { AdminAlbumStructureComponent } from './admin-album-structure.component';
import { AdminAlbum, AdminDataService, AlbumDraft } from './admin-data.service';
import { ADMIN_CSS } from './admin-styles';

type Tab = 'data' | 'structure' | 'io';

/**
 * Editor de álbum en `/admin/albums/new` (solo «Datos y portada») y `/admin/albums/:albumId` (3 pestañas).
 * Todo álbum nace como borrador; solo el botón de la cabecera lo publica o despublica.
 */
@Component({
  selector: 'app-admin-album-editor',
  standalone: true,
  imports: [RouterLink, AdminAlbumStructureComponent, AdminAlbumIoComponent, AdminAlbumCreateImportComponent, AdminAlbumCreateTextComponent, AdminAlbumCreateHtmlComponent, AdminAlbumAiComponent],
  template: `
    <header class="kr-page-header">
      <h2>{{ albumId ? title() || 'Editar álbum' : 'Nuevo álbum' }}</h2>
      <a class="back-pill" routerLink="/admin/albums">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg>
        Volver a álbumes
      </a>
    </header>

    @if (state() === 'loading') {
      <p class="muted" role="status">Cargando álbum…</p>
    } @else if (state() === 'missing') {
      <p class="alert alert--error" role="alert">No se ha encontrado el álbum.</p>
    } @else {
      @if (albumId) {
        <div class="statusbar card" [class.is-published]="published()">
          <span class="status" [class.status--published]="published()" [class.status--draft]="!published()">
            {{ published() ? 'PUBLICADO — Visible en catálogo' : 'BORRADOR — Solo visible para administradores' }}
          </span>
          <span class="muted counts">{{ counts().sections }} secciones · {{ counts().stickers }} cromos</span>
          @if (published()) {
            <button type="button" class="kr-btn kr-btn--secondary" [disabled]="busy()" (click)="prepare(false)">Pasar a borrador (despublicar)</button>
            <span class="muted hint">Despublícalo primero para poder eliminarlo</span>
          } @else {
            <button type="button" class="kr-btn kr-btn--primary" [disabled]="busy()" (click)="prepare(true)">Publicar álbum</button>
            <button type="button" class="kr-btn kr-btn--danger" [disabled]="busy()" (click)="prepareDelete()">Eliminar álbum</button>
          }
        </div>
      } @else {
        <div class="modes" role="group" aria-label="Cómo quieres empezar">
          <button type="button" class="mode" [class.on]="mode() === 'import'" [attr.aria-pressed]="mode() === 'import'" (click)="mode.set('import')">
            <strong>Importar desde CSV / JSON</strong>
            <span>Álbum completo: metadatos, secciones y cromos de golpe. Ideal para colecciones enteras.</span>
          </button>
          <button type="button" class="mode" [class.on]="mode() === 'ai'" [attr.aria-pressed]="mode() === 'ai'" (click)="mode.set('ai')">
            <strong>Asistente IA (Búsqueda automática)</strong>
            <span>Investiga la colección en la web y crea el borrador con secciones, cromos y fotos.</span>
          </button>
          <button type="button" class="mode" [class.on]="mode() === 'html'" [attr.aria-pressed]="mode() === 'html'" (click)="mode.set('html')">
            <strong>Importar desde HTML guardado</strong>
            <span>Página de checklist guardada con Ctrl + S (con su carpeta de imágenes): cromos, secciones, portada y fotos reales.</span>
          </button>
          <button type="button" class="mode" [class.on]="mode() === 'text'" [attr.aria-pressed]="mode() === 'text'" (click)="seed.set(null); mode.set('text')">
            <strong>Importar desde texto pegado</strong>
            <span>Pega la lista de cualquier colección: cada cromo se queda en la sección de su encabezado. Revisas y editas antes de crear.</span>
          </button>
          <button type="button" class="mode" [class.on]="mode() === 'manual'" [attr.aria-pressed]="mode() === 'manual'" (click)="mode.set('manual')">
            <strong>Creación manual desde cero</strong>
            <span>Solo los datos básicos; secciones y cromos se añaden después en el editor.</span>
          </button>
        </div>
        @if (mode() === 'manual') {
          <p class="alert alert--ok">El álbum se creará como <strong>borrador</strong>. Podrás publicarlo desde su editor cuando esté listo.</p>
        }
      }

      @if (statusMessage()) {
        <p class="alert" [class.alert--error]="statusError()" [class.alert--ok]="!statusError()" [attr.role]="statusError() ? 'alert' : 'status'">{{ statusMessage() }}</p>
      }

      @if (albumId) {
        <div class="tabs" role="tablist" aria-label="Secciones del editor">
          @for (t of tabs; track t.id) {
            <button type="button" role="tab" class="tab" [class.active]="tab() === t.id" [attr.aria-selected]="tab() === t.id" (click)="tab.set(t.id)">{{ t.label }}</button>
          }
        </div>
      }

      @switch (tab()) {
        @case ('structure') {
          <app-admin-album-structure [albumId]="albumId!" [albumTitle]="title()" (changed)="refreshCounts()" />
        }
        @case ('io') {
          <app-admin-album-io [albumId]="albumId!" [published]="published()" (changed)="refreshCounts()" (metaChanged)="reloadAlbum()" />
        }
        @default {
          @if (!albumId && mode() === 'import') {
            <app-admin-album-create-import />
          } @else if (!albumId && mode() === 'text') {
            <app-admin-album-create-text [seedText]="seed()?.text ?? ''" [seedTitle]="seed()?.title ?? ''" [seedNotice]="seed()?.notice ?? ''" />
          } @else if (!albumId && mode() === 'html') {
            <app-admin-album-create-html />
          } @else if (!albumId && mode() === 'ai') {
            <app-admin-album-ai (goImport)="mode.set('import')" (importText)="onImportText($event)" />
          } @else {
          @if (message()) {
            <p class="alert" [class.alert--error]="isError()" [class.alert--ok]="!isError()" [attr.role]="isError() ? 'alert' : 'status'">{{ message() }}</p>
          }
          <form class="card form" (submit)="save($event)" novalidate>
            <div class="cover wide">
              <div class="preview" aria-hidden="true">
                @if (coverUrl()) {
                  <img [src]="coverUrl()" alt="" />
                } @else {
                  <span>Sin portada</span>
                }
              </div>
              <div class="cover-fields">
                <span class="lbl">Portada</span>
                <label class="kr-btn kr-btn--secondary kr-btn--small">
                  {{ uploading() ? 'Subiendo…' : 'Subir imagen' }}
                  <input type="file" class="kr-visually-hidden" accept="image/jpeg,image/png,image/webp,image/gif" [disabled]="uploading() || !albumId" (change)="uploadCover($event)" />
                </label>
                @if (!albumId) {
                  <span class="muted">Crea el álbum para poder subir imágenes; mientras tanto puedes pegar una URL.</span>
                }
                <label class="field">
                  <span>…o pega una URL</span>
                  <input name="cover" type="url" inputmode="url" placeholder="https://…" [value]="coverUrl()" (input)="coverUrl.set($any($event.target).value)" />
                </label>
                <span class="muted">La imagen subida se guarda en el álbum al pulsar «Guardar cambios».</span>
              </div>
            </div>
            <label class="field">
              <span>Título *</span>
              <input name="title" required maxlength="160" [value]="title()" (input)="title.set($any($event.target).value)" />
            </label>
            <label class="field">
              <span>Editorial / colección</span>
              <input name="publisher" maxlength="120" [value]="publisher()" (input)="publisher.set($any($event.target).value)" />
            </label>
            <label class="field">
              <span>Año / temporada</span>
              <input name="season" maxlength="40" placeholder="2024-25" [value]="seasonYear()" (input)="seasonYear.set($any($event.target).value)" />
            </label>
            <label class="field">
              <span>Categoría</span>
              <select name="category" (change)="category.set($any($event.target).value)">
                @for (c of categories; track c.id) {
                  <option [value]="c.id" [selected]="c.id === category()">{{ c.label }}</option>
                }
              </select>
            </label>
            <label class="field">
              <span>Tipo</span>
              <select name="kind" (change)="kind.set($any($event.target).value)">
                @for (k of kinds; track k.id) {
                  <option [value]="k.id" [selected]="k.id === kind()">{{ k.label }}</option>
                }
              </select>
            </label>
            <label class="field wide">
              <span>Descripción</span>
              <textarea name="description" maxlength="2000" [value]="description()" (input)="description.set($any($event.target).value)"></textarea>
            </label>
            <div class="actions wide">
              <button type="submit" class="kr-btn kr-btn--primary" [disabled]="saving()">{{ saving() ? 'Guardando…' : albumId ? 'Guardar cambios' : 'Crear borrador' }}</button>
              <a class="kr-btn kr-btn--secondary" routerLink="/admin/albums">Cancelar</a>
            </div>
          </form>
          }
        }
      }
    }

    <dialog #deleteDialog class="dialog dialog--danger" aria-labelledby="del-title" (cancel)="$event.preventDefault(); closeDelete()" (close)="del.set(null)">
      @if (del(); as d) {
        <h2 id="del-title">Eliminar álbum</h2>
        @if (d.loading) {
          <p class="muted" role="status">Calculando el impacto…</p>
        } @else if (d.error) {
          <p class="alert alert--error" role="alert">{{ d.error }}</p>
        } @else {
          <p>
            Se eliminará definitivamente «{{ title() }}» con <strong>{{ d.stickers }} {{ d.stickers === 1 ? 'cromo' : 'cromos' }}</strong>, sus secciones, la portada y todas las fotos de Storage. No se puede deshacer.
          </p>
          @if (d.users > 0) {
            <p class="alert alert--error" role="alert">
              <strong>Atención:</strong> este álbum está en la colección de <strong>{{ d.users }} {{ d.users === 1 ? 'usuario' : 'usuarios' }}</strong>. Se borrará su progreso y sus cromos repetidos, sin posibilidad de deshacerlo.
            </p>
            <label class="field">
              <span>Escribe <strong>ELIMINAR</strong> o el nombre del álbum para confirmar</span>
              <input name="confirmDelete" autocomplete="off" [value]="d.typed" (input)="typeDelete($any($event.target).value)" />
            </label>
          }
        }
        @if (d.deleting) {
          <p class="muted" role="status">Eliminando álbum y archivos...</p>
        }
        <div class="actions">
          <button type="button" class="kr-btn kr-btn--danger" [disabled]="!canDelete()" (click)="confirmDelete()">{{ d.deleting ? 'Eliminando…' : 'Eliminar definitivamente' }}</button>
          <button type="button" class="kr-btn kr-btn--secondary" [disabled]="d.deleting" (click)="closeDelete()">Cancelar</button>
        </div>
      }
    </dialog>

    <dialog #dialog class="dialog" aria-labelledby="dlg-title" (close)="pending.set(null)">
      @if (pending(); as p) {
        <h2 id="dlg-title">{{ p.publish ? 'Publicar álbum' : 'Pasar a borrador' }}</h2>
        <p>
          «{{ title() }}» tiene <strong>{{ p.sections }} secciones</strong> y <strong>{{ p.stickers }} cromos</strong>.
          @if (p.publish) {
            Al publicarlo será visible para todos los usuarios en el catálogo.
          } @else {
            Dejará de verse en el catálogo; los usuarios que ya lo tengan en sus colecciones dejarán de verlo hasta que se vuelva a publicar.
          }
        </p>
        @if (p.publish && p.stickers === 0) {
          <p class="alert alert--error" role="alert">No se puede publicar un álbum sin cromos.</p>
        }
        <div class="actions">
          <button type="button" class="kr-btn" [class.kr-btn--primary]="p.publish" [class.kr-btn--danger]="!p.publish" [disabled]="busy() || (p.publish && p.stickers === 0)" (click)="confirm()">
            {{ p.publish ? 'Sí, publicar' : 'Sí, pasar a borrador' }}
          </button>
          <button type="button" class="kr-btn kr-btn--secondary" (click)="closeDialog()">Cancelar</button>
        </div>
      }
    </dialog>
  `,
  styles: [
    ADMIN_CSS,
    `
      .statusbar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--kr-space-3); margin-block-end: var(--kr-space-4); border-inline-start: 6px solid var(--kr-orange-500); }
      .statusbar.is-published { border-inline-start-color: var(--kr-green-700); }
      .status { padding: var(--kr-space-2) var(--kr-space-3); font-size: 0.8125rem; font-weight: 700; letter-spacing: 0.02em; border-radius: var(--kr-radius-md); }
      .status--draft { color: #7a3300; background: #ffe9d4; border: 1px solid var(--kr-orange-500); }
      .status--published { color: var(--kr-green-700); background: var(--kr-green-100); border: 1px solid #b9e0c9; }
      .counts { flex: 1; min-width: 8rem; }
      .modes { display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: var(--kr-space-3); margin-block-end: var(--kr-space-4); }
      .mode { display: flex; flex-direction: column; gap: var(--kr-space-1); padding: var(--kr-space-4); font: inherit; color: var(--kr-ink); text-align: start; background: var(--kr-surface); border: 1px solid var(--kr-line-strong); border-radius: var(--kr-radius-lg); cursor: pointer; }
      .mode strong { font-family: var(--kr-font-display); color: var(--kr-blue-700); }
      .mode span { font-size: 0.8125rem; color: var(--kr-muted); }
      .mode:hover { background: var(--kr-blue-100); }
      .mode.on { background: var(--kr-blue-100); border-color: var(--kr-blue-600); box-shadow: inset 4px 0 0 var(--kr-orange-500); }
      .tabs { display: flex; gap: var(--kr-space-1); margin-block-end: var(--kr-space-4); overflow-x: auto; border-block-end: 1px solid var(--kr-line); }
      .tab { min-height: 2.75rem; padding: 0 var(--kr-space-4); font: inherit; font-size: 0.9375rem; font-weight: 500; color: var(--kr-muted); white-space: nowrap; background: none; border: 0; border-block-end: 3px solid transparent; margin-block-end: -1px; cursor: pointer; }
      .tab.active { font-weight: 700; color: var(--kr-blue-700); border-block-end-color: var(--kr-orange-500); }
      .form { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: var(--kr-space-4); }
      .field { display: flex; flex-direction: column; gap: var(--kr-space-1); font-size: 0.875rem; font-weight: 500; }
      .lbl { font-size: 0.875rem; font-weight: 500; }
      .wide { grid-column: 1 / -1; }
      .cover { display: flex; flex-wrap: wrap; gap: var(--kr-space-4); }
      .preview { display: flex; align-items: center; justify-content: center; flex: none; width: 7.5rem; aspect-ratio: 3 / 4; overflow: hidden; font-size: 0.75rem; color: var(--kr-muted); background: var(--kr-bg); border: 1px dashed var(--kr-line-strong); border-radius: var(--kr-radius-md); }
      .preview img { width: 100%; height: 100%; object-fit: cover; }
      .cover-fields { display: flex; flex: 1; min-width: 14rem; flex-direction: column; align-items: flex-start; gap: var(--kr-space-2); }
      .cover-fields .field { width: 100%; }
      .actions { display: flex; flex-wrap: wrap; gap: var(--kr-space-2); }
      .dialog { max-width: 28rem; padding: var(--kr-space-5); color: var(--kr-ink); background: var(--kr-surface); border: 0; border-block-start: 4px solid var(--kr-orange-500); border-radius: var(--kr-radius-lg); box-shadow: var(--kr-shadow-hover); }
      .hint { align-self: center; }
      .dialog--danger { border-block-start-color: var(--kr-red-700); }
      .dialog--danger .field { margin-block-end: var(--kr-space-4); }
      .dialog--danger .alert { margin-block-end: var(--kr-space-3); }
      .dialog::backdrop { background: rgba(15, 27, 51, 0.5); }
    `
  ]
})
export class AdminAlbumEditorComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly data = inject(AdminDataService);

  /** `undefined` en `/admin/albums/new`. */
  protected readonly albumId: string | undefined = this.route.snapshot.paramMap.get('albumId') ?? undefined;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly deleteDialog = viewChild.required<ElementRef<HTMLDialogElement>>('deleteDialog');

  protected readonly categories = albumCategories;
  protected readonly kinds = collectionKinds;
  protected readonly tabs: readonly { id: Tab; label: string }[] = [
    { id: 'data', label: 'Datos y portada' },
    { id: 'structure', label: 'Secciones y cromos' },
    { id: 'io', label: 'Importar / Exportar' }
  ];

  protected readonly tab = signal<Tab>('data');
  /** Modo de alta en `/new`. */
  /** Texto entregado por el Asistente IA al importador de texto pegado. */
  protected readonly seed = signal<{ text: string; title: string; notice: string } | null>(null);

  protected onImportText(payload: { text: string; title: string; notice: string }): void {
    this.seed.set(payload);
    this.mode.set('text');
  }

  protected readonly mode = signal<'import' | 'manual' | 'ai' | 'html' | 'text'>('import');
  protected readonly state = signal<'loading' | 'ready' | 'missing'>('ready');
  protected readonly saving = signal(false);
  protected readonly uploading = signal(false);
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly isError = signal(false);
  protected readonly statusMessage = signal('');
  protected readonly statusError = signal(false);
  protected readonly counts = signal({ sections: 0, stickers: 0 });
  protected readonly pending = signal<{ publish: boolean; sections: number; stickers: number } | null>(null);

  protected readonly del = signal<{ loading: boolean; deleting: boolean; error: string; stickers: number; users: number; typed: string } | null>(null);
  protected readonly canDelete = computed(() => {
    const d = this.del();
    if (!d || d.loading || d.deleting || d.error) return false;
    if (d.users === 0) return true;
    const t = d.typed.trim().toLowerCase();
    return t === 'eliminar' || (t !== '' && t === this.title().trim().toLowerCase());
  });

  protected readonly published = signal(false);
  protected readonly title = signal('');
  protected readonly publisher = signal('');
  protected readonly seasonYear = signal('');
  protected readonly coverUrl = signal('');
  protected readonly description = signal('');
  protected readonly category = signal(albumCategories[0]?.id ?? 'otras');
  protected readonly kind = signal(collectionKinds[0]?.id ?? 'cromos');

  async ngOnInit(): Promise<void> {
    const id = this.albumId;
    if (!id) return;
    this.state.set('loading');
    const [result] = await Promise.all([this.data.getAlbum(id), this.refreshCounts()]);
    if (!result.ok) {
      this.state.set('ready');
      this.fail(result.error);
      return;
    }
    const album = result.value;
    if (!album) {
      this.state.set('missing');
      return;
    }
    this.applyAlbum(album);
    this.state.set('ready');
  }

  /** Recarga los datos del álbum (tras una importación que actualizó sus metadatos). */
  protected async reloadAlbum(): Promise<void> {
    if (!this.albumId) return;
    const r = await this.data.getAlbum(this.albumId);
    if (r.ok && r.value) this.applyAlbum(r.value);
  }

  private applyAlbum(album: AdminAlbum): void {
    this.title.set(album.title);
    this.publisher.set(album.publisher ?? '');
    this.seasonYear.set(album.seasonYear ?? '');
    this.coverUrl.set(album.coverUrl ?? '');
    this.description.set(album.description ?? '');
    this.category.set(album.category);
    this.kind.set(album.kind);
    this.published.set(album.published === true);
  }

  protected async refreshCounts(): Promise<void> {
    if (!this.albumId) return;
    const r = await this.data.countContent(this.albumId);
    if (r.ok) this.counts.set(r.value);
  }

  /* ---- publicación explícita ---- */

  protected async prepare(publish: boolean): Promise<void> {
    if (!this.albumId) return;
    this.busy.set(true);
    const r = await this.data.countContent(this.albumId);
    this.busy.set(false);
    if (!r.ok) {
      this.statusError.set(true);
      this.statusMessage.set(r.error);
      return;
    }
    this.counts.set(r.value);
    this.pending.set({ publish, ...r.value });
    this.dialog().nativeElement.showModal();
  }

  protected closeDialog(): void {
    this.dialog().nativeElement.close();
  }

  protected async confirm(): Promise<void> {
    const p = this.pending();
    if (!p || !this.albumId || this.busy()) return;
    this.busy.set(true);
    const r = await this.data.setPublished(this.albumId, p.publish);
    this.busy.set(false);
    this.closeDialog();
    if (!r.ok) {
      this.statusError.set(true);
      this.statusMessage.set(r.error);
      return;
    }
    this.published.set(r.value);
    this.statusError.set(false);
    this.statusMessage.set(r.value ? 'Álbum publicado: ya es visible en el catálogo.' : 'Álbum pasado a borrador: solo lo ven los administradores.');
  }

  /* ---- eliminación completa (solo borradores) ---- */

  protected async prepareDelete(): Promise<void> {
    if (!this.albumId || this.published()) return;
    this.del.set({ loading: true, deleting: false, error: '', stickers: 0, users: 0, typed: '' });
    this.deleteDialog().nativeElement.showModal();
    const r = await this.data.getAlbumDeletionImpact(this.albumId);
    if (!this.del()) return;
    this.del.set(
      r.ok
        ? { loading: false, deleting: false, error: '', stickers: r.value.stickersCount, users: r.value.userAlbumsCount, typed: '' }
        : { loading: false, deleting: false, error: r.error, stickers: 0, users: 0, typed: '' }
    );
  }

  protected typeDelete(value: string): void {
    this.del.update((d) => (d ? { ...d, typed: value } : d));
  }

  protected closeDelete(): void {
    if (this.del()?.deleting) return;
    this.deleteDialog().nativeElement.close();
  }

  protected async confirmDelete(): Promise<void> {
    if (!this.albumId || !this.canDelete()) return;
    this.del.update((d) => (d ? { ...d, deleting: true } : d));
    const r = await this.data.deleteAlbumCompletely(this.albumId);
    if (!r.ok) {
      this.del.update((d) => (d ? { ...d, deleting: false, error: r.error } : d));
      return;
    }
    this.deleteDialog().nativeElement.close();
    await this.router.navigate(['/admin/albums']);
  }

  /* ---- datos y portada ---- */

  protected async uploadCover(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.albumId) return;
    this.uploading.set(true);
    const r = await this.data.uploadImage(this.albumId, file, 'cover');
    this.uploading.set(false);
    if (!r.ok) return this.fail(r.error);
    this.coverUrl.set(r.value);
    this.isError.set(false);
    this.message.set('Imagen subida. Pulsa «Guardar cambios» para aplicarla a la portada.');
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.saving()) return;
    if (!this.title().trim()) return this.fail('El título es obligatorio.');
    const cover = this.coverUrl().trim();
    if (cover && !/^https?:\/\/\S+$/i.test(cover)) return this.fail('La portada debe ser una URL http(s) válida.');

    const draft: AlbumDraft = {
      title: this.title(),
      publisher: this.publisher(),
      seasonYear: this.seasonYear(),
      coverUrl: cover,
      description: this.description(),
      category: this.category(),
      kind: this.kind()
    };
    this.saving.set(true);
    const result = await this.data.saveAlbum(draft, this.albumId);
    this.saving.set(false);
    if (!result.ok) return this.fail(result.error);
    if (!this.albumId) {
      await this.router.navigate(['/admin/albums', result.value]);
      return;
    }
    this.isError.set(false);
    this.message.set('Cambios guardados.');
  }

  private fail(text: string): void {
    this.isError.set(true);
    this.message.set(text);
  }
}
