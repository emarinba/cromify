import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { demoCategories, demoCollectionKinds } from '../catalog-demo/demo-albums';
import { AdminDataService, AlbumDraft } from './admin-data.service';
import { ADMIN_CSS } from './admin-styles';

/**
 * Alta y edición básica de metadatos de un álbum. Se enlaza en `/admin/albums/new` (sin `albumId`)
 * y `/admin/albums/:albumId`. Secciones y cromos llegarán en la Fase 2.
 */
@Component({
  selector: 'app-admin-album-form',
  standalone: true,
  imports: [RouterLink],
  template: `
    <header class="kr-page-header">
      <h2>{{ albumId ? 'Editar álbum' : 'Nuevo álbum' }}</h2>
      <a class="kr-link" routerLink="/admin/albums">Volver a álbumes</a>
    </header>

    @if (state() === 'loading') {
      <p class="muted" role="status">Cargando álbum…</p>
    } @else if (state() === 'missing') {
      <p class="alert alert--error" role="alert">No se ha encontrado el álbum.</p>
    } @else {
      @if (message()) {
        <p class="alert" [class.alert--error]="isError()" [class.alert--ok]="!isError()" [attr.role]="isError() ? 'alert' : 'status'">{{ message() }}</p>
      }
      <form class="card form" (submit)="save($event)" novalidate>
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
          <span>URL de la portada</span>
          <input name="cover" type="url" inputmode="url" placeholder="https://…" [value]="coverUrl()" (input)="coverUrl.set($any($event.target).value)" />
        </label>
        <label class="field wide">
          <span>Descripción</span>
          <textarea name="description" maxlength="2000" [value]="description()" (input)="description.set($any($event.target).value)"></textarea>
        </label>
        <label class="check wide">
          <input type="checkbox" name="published" [checked]="published()" (change)="published.set($any($event.target).checked)" />
          <span>Publicado (visible en el catálogo)</span>
        </label>
        <div class="actions wide">
          <button type="submit" class="kr-btn kr-btn--primary" [disabled]="saving()">{{ saving() ? 'Guardando…' : 'Guardar' }}</button>
          <a class="kr-btn kr-btn--secondary" routerLink="/admin/albums">Cancelar</a>
        </div>
      </form>
    }
  `,
  styles: [
    ADMIN_CSS,
    `
      .form { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: var(--kr-space-4); }
      .field { display: flex; flex-direction: column; gap: var(--kr-space-1); font-size: 0.875rem; font-weight: 500; }
      .wide { grid-column: 1 / -1; }
      .check { display: flex; align-items: center; gap: var(--kr-space-2); font-size: 0.9375rem; }
      .check input { width: 1.25rem; min-height: 1.25rem; }
      .actions { display: flex; flex-wrap: wrap; gap: var(--kr-space-2); }
    `
  ]
})
export class AdminAlbumFormComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  /** Id del álbum en `/admin/albums/:albumId`; `undefined` en `/admin/albums/new`. */
  protected readonly albumId: string | undefined = this.route.snapshot.paramMap.get('albumId') ?? undefined;

  private readonly data = inject(AdminDataService);
  private readonly router = inject(Router);

  protected readonly categories = demoCategories;
  protected readonly kinds = demoCollectionKinds;

  protected readonly state = signal<'loading' | 'ready' | 'missing'>('ready');
  protected readonly saving = signal(false);
  protected readonly message = signal('');
  protected readonly isError = signal(false);

  protected readonly title = signal('');
  protected readonly publisher = signal('');
  protected readonly seasonYear = signal('');
  protected readonly coverUrl = signal('');
  protected readonly description = signal('');
  protected readonly category = signal(demoCategories[0]?.id ?? 'otras');
  protected readonly kind = signal(demoCollectionKinds[0]?.id ?? 'cromos');
  protected readonly published = signal(false);

  async ngOnInit(): Promise<void> {
    const id = this.albumId;
    if (!id) return;
    this.state.set('loading');
    const result = await this.data.getAlbum(id);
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
    this.title.set(album.title);
    this.publisher.set(album.publisher ?? '');
    this.seasonYear.set(album.seasonYear ?? '');
    this.coverUrl.set(album.coverUrl ?? '');
    this.description.set(album.description ?? '');
    this.category.set(album.category);
    this.kind.set(album.kind);
    this.published.set(album.published);
    this.state.set('ready');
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
      kind: this.kind(),
      published: this.published()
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
