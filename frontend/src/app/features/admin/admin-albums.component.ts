import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { demoCategories } from '../catalog-demo/demo-albums';
import { AdminAlbum, AdminDataService } from './admin-data.service';
import { ADMIN_CSS } from './admin-styles';

type StatusFilter = 'all' | 'published' | 'draft';
type SortKey = 'recent' | 'alpha' | 'stickers';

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

    @switch (state()) {
      @case ('loading') {
        <p class="muted" role="status">Cargando álbumes…</p>
      }
      @case ('error') {
        <p class="alert alert--error" role="alert">{{ error() }}</p>
        <button type="button" class="kr-btn kr-btn--secondary" (click)="load()">Reintentar</button>
      }
      @default {
        <div class="filters card">
          <label class="search">
            <span class="kr-visually-hidden">Buscar álbumes</span>
            <input type="search" placeholder="Buscar por título, editorial o temporada" [value]="query()" (input)="query.set($any($event.target).value)" />
          </label>

          <div class="segments" role="group" aria-label="Filtrar por estado">
            @for (s of statusOptions; track s.id) {
              <button type="button" class="seg" [class.on]="status() === s.id" [attr.aria-pressed]="status() === s.id" (click)="status.set(s.id)">
                {{ s.label }} ({{ statusCount(s.id) }})
              </button>
            }
          </div>

          <div class="selects">
            @if (categoryOptions().length > 1) {
              <label class="sel">
                <span class="kr-visually-hidden">Categoría</span>
                <select (change)="category.set($any($event.target).value)">
                  <option value="" [selected]="category() === ''">Todas las categorías</option>
                  @for (c of categoryOptions(); track c.id) {
                    <option [value]="c.id" [selected]="category() === c.id">{{ c.label }}</option>
                  }
                </select>
              </label>
            }
            @if (publisherOptions().length > 1) {
              <label class="sel">
                <span class="kr-visually-hidden">Editorial</span>
                <select (change)="publisher.set($any($event.target).value)">
                  <option value="" [selected]="publisher() === ''">Todas las editoriales</option>
                  @for (p of publisherOptions(); track p) {
                    <option [value]="p" [selected]="publisher() === p">{{ p }}</option>
                  }
                </select>
              </label>
            }
            <label class="sel">
              <span class="kr-visually-hidden">Ordenar por</span>
              <select (change)="sort.set($any($event.target).value)">
                @for (o of sortOptions; track o.id) {
                  <option [value]="o.id" [selected]="sort() === o.id">{{ o.label }}</option>
                }
              </select>
            </label>
            @if (hasFilters()) {
              <button type="button" class="kr-btn kr-btn--secondary kr-btn--small" (click)="clear()">Limpiar filtros</button>
            }
          </div>

          <p class="muted summary" role="status">Mostrando {{ filtered().length }} de {{ albums().length }} álbumes</p>
        </div>

        @if (filtered().length === 0) {
          <p class="card muted">{{ albums().length === 0 ? 'Aún no hay álbumes. Crea el primero.' : 'Ningún álbum coincide con los filtros.' }}</p>
        } @else {
          <ul class="list">
            @for (album of filtered(); track album.id) {
              <li>
                <a class="item" [class.item--published]="album.published === true" [class.item--draft]="album.published !== true" [routerLink]="['/admin/albums', album.id]">
                  <span class="cover" aria-hidden="true">
                    @if (album.coverUrl) {
                      <img [src]="album.coverUrl" alt="" loading="lazy" />
                    } @else {
                      {{ album.title.charAt(0).toUpperCase() }}
                    }
                  </span>
                  <span class="info">
                    <span class="title" [attr.title]="album.title">{{ album.title }}</span>
                    <span class="muted line">{{ meta(album) }}</span>
                    <span class="muted line">{{ album.sectionCount }} {{ album.sectionCount === 1 ? 'sección' : 'secciones' }} · {{ album.stickerCount }} {{ album.stickerCount === 1 ? 'cromo' : 'cromos' }}</span>
                  </span>
                  <span class="badge" [class.badge--published]="album.published === true" [class.badge--draft]="album.published !== true">{{ album.published === true ? 'Publicado' : 'Borrador' }}</span>
                  <svg class="go" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m9 6 6 6-6 6" /></svg>
                </a>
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
      .filters { display: grid; gap: var(--kr-space-3); margin-block-end: var(--kr-space-4); }
      .segments { display: flex; flex-wrap: wrap; gap: var(--kr-space-1); }
      .seg { min-height: 2.25rem; padding: 0 var(--kr-space-3); font: inherit; font-size: 0.8125rem; font-weight: 600; color: var(--kr-blue-700); background: var(--kr-surface); border: 1px solid var(--kr-line-strong); border-radius: var(--kr-radius-full); cursor: pointer; }
      .seg:hover { background: var(--kr-blue-100); }
      .seg.on { color: #fff; background: var(--kr-blue-600); border-color: var(--kr-blue-600); box-shadow: 2px 2px 0 var(--kr-orange-500); }
      .selects { display: flex; flex-wrap: wrap; align-items: center; gap: var(--kr-space-2); }
      .sel { flex: 1 1 11rem; max-width: 16rem; }
      .sel select { min-height: 2.5rem; }
      .summary { margin: 0; }
      .list { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr)); gap: var(--kr-space-2); margin: 0; padding: 0; list-style: none; }
      .list > li { min-width: 0; }
      .item { display: flex; align-items: center; gap: var(--kr-space-2); box-sizing: border-box; width: 100%; min-width: 0; height: 4.5rem; overflow: hidden; padding: var(--kr-space-2) var(--kr-space-3); color: var(--kr-ink); text-decoration: none; cursor: pointer; border: 1px solid var(--kr-line); border-inline-start-width: 5px; border-radius: var(--kr-radius-lg); transition: box-shadow 0.15s, border-color 0.15s, background-color 0.15s; }
      .item--published { background: #f3faf5; border-color: #cfe7d8; border-inline-start-color: #3f9b68; }
      .item--draft { background: #f1f2f5; border-color: #dcdfe6; border-inline-start-color: #a4abbb; }
      .item--draft .title { color: #3c465c; }
      .item:hover { box-shadow: var(--kr-shadow-hover); }
      .item--published:hover { background: #e9f6ee; border-color: #3f9b68; }
      .item--draft:hover { background: #e8eaf0; border-color: var(--kr-line-strong); }
      .item:focus-visible { outline: 3px solid var(--kr-blue-600); outline-offset: 2px; }
      .cover { display: flex; align-items: center; justify-content: center; flex: none; width: 2.25rem; aspect-ratio: 3 / 4; overflow: hidden; font-family: var(--kr-font-display); font-weight: 700; color: var(--kr-blue-700); background: var(--kr-blue-100); border-radius: 0.375rem; }
      .cover img { width: 100%; height: 100%; object-fit: cover; }
      .info { display: flex; flex: 1; flex-direction: column; min-width: 0; gap: 0.125rem; }
      .title { overflow: hidden; font-family: var(--kr-font-display); font-weight: 600; color: var(--kr-blue-900); text-overflow: ellipsis; white-space: nowrap; }
      .line { min-width: 0; overflow: hidden; font-size: 0.75rem; line-height: 1.3; text-overflow: ellipsis; white-space: nowrap; }
      .item .badge { flex: none; max-width: 5.5rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .item .badge--published { color: #17744a; background: #dff2e6; border: 1px solid #b9e0c9; }
      .item .badge--draft { color: #4a5468; background: #e4e7ee; border: 1px solid #cfd4df; }
      .go { flex: none; width: 1rem; height: 1rem; color: var(--kr-line-strong); }
      @media (min-width: 48rem) {
        .go { display: none; }
        .filters { grid-template-columns: 1fr auto; align-items: center; }
        .search { grid-column: 1 / -1; }
      }
    `
  ]
})
export class AdminAlbumsComponent implements OnInit {
  private readonly data = inject(AdminDataService);

  protected readonly statusOptions: readonly { id: StatusFilter; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'published', label: 'Publicados' },
    { id: 'draft', label: 'Borradores' }
  ];
  protected readonly sortOptions: readonly { id: SortKey; label: string }[] = [
    { id: 'recent', label: 'Más recientes' },
    { id: 'alpha', label: 'Alfabético (A–Z)' },
    { id: 'stickers', label: 'Más cromos' }
  ];

  protected readonly albums = signal<readonly AdminAlbum[]>([]);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal('');

  protected readonly query = signal('');
  protected readonly status = signal<StatusFilter>('all');
  protected readonly category = signal('');
  protected readonly publisher = signal('');
  protected readonly sort = signal<SortKey>('recent');

  protected readonly hasFilters = computed(
    () => this.query().trim() !== '' || this.status() !== 'all' || this.category() !== '' || this.publisher() !== ''
  );

  protected readonly categoryOptions = computed(() => {
    const ids = [...new Set(this.albums().map((a) => a.category).filter((c) => !!c))];
    return ids
      .map((id) => ({ id, label: demoCategories.find((c) => c.id === id)?.label ?? id }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es'));
  });

  protected readonly publisherOptions = computed(() =>
    [...new Set(this.albums().map((a) => a.publisher?.trim() ?? '').filter((p) => p !== ''))].sort((a, b) => a.localeCompare(b, 'es'))
  );

  /** Álbumes que cumplen texto, categoría y editorial (los contadores de estado parten de aquí). */
  private readonly base = computed(() => {
    const q = normalize(this.query());
    const category = this.category();
    const publisher = this.publisher();
    return this.albums().filter((a) => {
      if (category && a.category !== category) return false;
      if (publisher && (a.publisher?.trim() ?? '') !== publisher) return false;
      return !q || normalize([a.title, a.publisher ?? '', a.seasonYear ?? ''].join(' ')).includes(q);
    });
  });

  protected readonly filtered = computed(() => {
    const status = this.status();
    const list = this.base().filter((a) => status === 'all' || (status === 'published' ? a.published === true : a.published !== true));
    const sort = this.sort();
    const time = (a: AdminAlbum): number => (a.createdAt ? Date.parse(a.createdAt) || 0 : 0);
    return [...list].sort((a, b) => {
      if (sort === 'alpha') return a.title.localeCompare(b.title, 'es');
      if (sort === 'stickers') return b.stickerCount - a.stickerCount || a.title.localeCompare(b.title, 'es');
      return time(b) - time(a) || a.title.localeCompare(b.title, 'es');
    });
  });

  ngOnInit(): void {
    void this.load();
  }

  protected statusCount(id: StatusFilter): number {
    const list = this.base();
    if (id === 'all') return list.length;
    return list.filter((a) => (id === 'published' ? a.published === true : a.published !== true)).length;
  }

  protected clear(): void {
    this.query.set('');
    this.status.set('all');
    this.category.set('');
    this.publisher.set('');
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
