import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminAlbum, AdminDataService } from './admin-data.service';
import { ADMIN_CSS } from './admin-styles';

const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

@Component({
  selector: 'app-admin-albums',
  standalone: true,
  imports: [RouterLink],
  template: `
    <header class="kr-page-header">
      <div>
        <h2>Gestión de álbumes</h2>
        @if (state() === 'ready') {
          <p class="kr-count">{{ albums().length === 1 ? '1 álbum' : albums().length + ' álbumes' }}</p>
        }
      </div>
      <a class="kr-btn kr-btn--primary" routerLink="/admin/albums/new"><span aria-hidden="true">+</span> Nuevo álbum</a>
    </header>

    <label class="search">
      <span class="kr-visually-hidden">Buscar álbumes</span>
      <input type="search" placeholder="Buscar por título, editorial o temporada" [value]="query()" (input)="query.set($any($event.target).value)" />
    </label>

    @switch (state()) {
      @case ('loading') {
        <p class="muted" role="status">Cargando álbumes…</p>
      }
      @case ('error') {
        <p class="alert alert--error" role="alert">{{ error() }}</p>
        <button type="button" class="kr-btn kr-btn--secondary" (click)="load()">Reintentar</button>
      }
      @default {
        @if (filtered().length === 0) {
          <p class="card muted">{{ albums().length === 0 ? 'Aún no hay álbumes. Crea el primero.' : 'Ningún álbum coincide con la búsqueda.' }}</p>
        } @else {
          <ul class="list">
            @for (album of filtered(); track album.id) {
              <li class="card item">
                <div class="cover" aria-hidden="true">
                  @if (album.coverUrl) {
                    <img [src]="album.coverUrl" alt="" loading="lazy" />
                  } @else {
                    {{ album.title.charAt(0).toUpperCase() }}
                  }
                </div>
                <div class="info">
                  <a class="title" [routerLink]="['/admin/albums', album.id]">{{ album.title }}</a>
                  <p class="muted">{{ meta(album) }}</p>
                  <p class="muted">{{ album.sectionCount }} {{ album.sectionCount === 1 ? 'sección' : 'secciones' }} · {{ album.stickerCount }} {{ album.stickerCount === 1 ? 'cromo' : 'cromos' }}</p>
                </div>
                <span class="badge" [class.badge--published]="album.published" [class.badge--draft]="!album.published">{{ album.published ? 'Publicado' : 'Borrador' }}</span>
                <a class="kr-btn kr-btn--secondary kr-btn--small" [routerLink]="['/admin/albums', album.id]">Editar</a>
              </li>
            }
          </ul>
        }
      }
    }
  `,
  styles: [
    ADMIN_CSS,
    `
      .search { display: block; margin-block-end: var(--kr-space-4); }
      .list { display: grid; gap: var(--kr-space-3); margin: 0; padding: 0; list-style: none; }
      .item { display: flex; align-items: center; gap: var(--kr-space-3); flex-wrap: wrap; }
      .cover { display: flex; align-items: center; justify-content: center; flex: none; width: 2.75rem; aspect-ratio: 3 / 4; overflow: hidden; font-family: var(--kr-font-display); font-weight: 700; color: var(--kr-blue-700); background: var(--kr-blue-100); border-radius: 0.375rem; }
      .cover img { width: 100%; height: 100%; object-fit: cover; }
      .info { flex: 1; min-width: 10rem; }
      .title { font-family: var(--kr-font-display); font-weight: 600; color: var(--kr-blue-900); text-decoration: none; }
      .title:hover { text-decoration: underline; }
    `
  ]
})
export class AdminAlbumsComponent implements OnInit {
  private readonly data = inject(AdminDataService);

  protected readonly albums = signal<readonly AdminAlbum[]>([]);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal('');
  protected readonly query = signal('');

  protected readonly filtered = computed(() => {
    const q = normalize(this.query());
    if (!q) return this.albums();
    return this.albums().filter((a) => normalize([a.title, a.publisher ?? '', a.seasonYear ?? ''].join(' ')).includes(q));
  });

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    const result = await this.data.listAlbums();
    if (result.ok) {
      this.albums.set(result.value);
      this.state.set('ready');
    } else {
      this.error.set(result.error);
      this.state.set('error');
    }
  }

  protected meta(album: AdminAlbum): string {
    return [album.publisher, album.seasonYear].filter((part) => !!part).join(' · ') || 'Sin editorial ni temporada';
  }
}
