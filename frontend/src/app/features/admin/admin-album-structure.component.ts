import { Component, OnInit, computed, effect, inject, input, output, signal } from '@angular/core';
import { AdminDataService, AdminSection, AdminSticker, StickerPatch } from './admin-data.service';
import { STICKER_VARIANTS, isSpecialVariant } from './album-io';
import { ADMIN_CSS } from './admin-styles';

type Filter = 'all' | 'nophoto' | 'special';

interface Group {
  readonly id: string | null;
  readonly key: string;
  readonly title: string;
  readonly section: AdminSection | null;
  /** Cromos que pasan el filtro actual. */
  readonly stickers: readonly AdminSticker[];
  /** Totales de la sección sin filtrar. */
  readonly total: number;
  readonly withPhoto: number;
  readonly special: number;
}

const normalize = (t: string): string =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const MAX_RANGE = 1000;

/** Pestaña «Secciones y cromos»: secciones (`album_sections`) y checklist (`stickers`) editables. */
@Component({
  selector: 'app-admin-album-structure',
  standalone: true,
  template: `
    @if (message()) {
      <p class="alert" [class.alert--error]="isError()" [class.alert--ok]="!isError()" [attr.role]="isError() ? 'alert' : 'status'">{{ message() }}</p>
    }
    @if (confirmation(); as c) {
      <div class="alert alert--error confirm" role="alertdialog" aria-label="Confirmar eliminación">
        <span>{{ c.text }}</span>
        <button type="button" class="kr-btn kr-btn--danger kr-btn--small" (click)="runConfirmed()">Eliminar</button>
        <button type="button" class="kr-btn kr-btn--secondary kr-btn--small" (click)="confirmation.set(null)">Cancelar</button>
      </div>
    }

    @if (state() === 'loading') {
      <p class="muted" role="status">Cargando…</p>
    } @else if (state() === 'error') {
      <button type="button" class="kr-btn kr-btn--secondary" (click)="load()">Reintentar carga</button>
    } @else {
      <div class="grid2">
        <section class="card" aria-labelledby="sec-h">
          <h2 id="sec-h">Secciones</h2>
          <form class="row" (submit)="addSection($event, sectionName)">
            <input #sectionName aria-label="Nueva sección" placeholder="Nombre de la sección" maxlength="120" />
            <button type="submit" class="kr-btn kr-btn--primary kr-btn--small">Añadir sección</button>
          </form>
          <p class="muted pad">
            {{ sections().length === 0 ? 'Aún no hay secciones.' : sections().length + ' secciones.' }}
            Renombra, reordena o elimina cada sección desde su cabecera, más abajo.
          </p>
        </section>

        <section class="card" aria-labelledby="add-h">
          <h2 id="add-h">Añadir cromos</h2>
          <label class="field">
            <span>Sección de destino</span>
            <select (change)="target.set($any($event.target).value || null)">
              <option value="" [selected]="target() === null">Sin sección</option>
              @for (s of sections(); track s.id) {
                <option [value]="s.id" [selected]="target() === s.id">{{ s.title }}</option>
              }
            </select>
          </label>
          <form class="row" (submit)="addOne($event, oneCode, oneName)">
            <input #oneCode aria-label="Código del cromo" placeholder="Código (p. ej. 12)" maxlength="40" />
            <input #oneName aria-label="Nombre del cromo" placeholder="Nombre (opcional)" maxlength="160" />
            <button type="submit" class="kr-btn kr-btn--primary kr-btn--small">Añadir cromo</button>
          </form>
          <form class="range" (submit)="addRange($event, prefix, from, to, pad)">
            <p class="muted">Rango rápido</p>
            <div class="row">
              <input #prefix aria-label="Prefijo del código" placeholder="Prefijo (LIG-)" maxlength="20" />
              <input #from aria-label="Desde" type="number" min="0" placeholder="Desde" value="1" />
              <input #to aria-label="Hasta" type="number" min="0" placeholder="Hasta" value="20" />
              <input #pad aria-label="Cifras (relleno con ceros)" type="number" min="0" max="6" placeholder="Cifras" value="0" />
              <button type="submit" class="kr-btn kr-btn--primary kr-btn--small" [disabled]="busy()">Añadir rango</button>
            </div>
          </form>
        </section>
      </div>

      <div class="card toolbar">
        <input type="search" aria-label="Buscar cromos" placeholder="Buscar por código o nombre" [value]="query()" (input)="query.set($any($event.target).value)" />
        <div class="chips" role="group" aria-label="Filtro">
          @for (f of filters; track f.id) {
            <button type="button" class="chip" [class.on]="filter() === f.id" [attr.aria-pressed]="filter() === f.id" (click)="filter.set(f.id)">{{ f.label }}</button>
          }
        </div>
        <p class="muted">{{ visibleCount() }} de {{ stickers().length }} cromos</p>
      </div>

      @if (selected().size > 0) {
        <div class="card bulk" role="region" aria-label="Acciones sobre la selección">
          <strong>{{ selected().size }} seleccionados</strong>
          <select aria-label="Mover a sección" (change)="moveSelected($any($event.target))">
            <option value="__none">Mover a…</option>
            <option value="">Sin sección</option>
            @for (s of sections(); track s.id) {
              <option [value]="s.id">{{ s.title }}</option>
            }
          </select>
          <button type="button" class="kr-btn kr-btn--danger kr-btn--small" (click)="askDeleteSelected()">Eliminar selección</button>
          <button type="button" class="kr-btn kr-btn--secondary kr-btn--small" (click)="selected.set(emptySet)">Quitar selección</button>
        </div>
      }

      <div class="accbar" role="group" aria-label="Secciones">
        <h2 class="accbar-title">Cromos por sección</h2>
        <button type="button" class="kr-btn kr-btn--secondary kr-btn--small" (click)="expandAll()">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m7 6 5 5 5-5" /><path d="m7 13 5 5 5-5" /></svg>
          Expandir todo
        </button>
        <button type="button" class="kr-btn kr-btn--secondary kr-btn--small" (click)="collapseAll()">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m7 11 5-5 5 5" /><path d="m7 18 5-5 5 5" /></svg>
          Contraer todo
        </button>
      </div>

      @for (g of groups(); track g.key) {
        <section class="acc" [class.open]="isOpen(g)" [attr.aria-label]="g.title">
          <div class="acc-head">
            @if (g.section && renaming() === g.id) {
              <form class="rename" (submit)="commitRename($event, g.section, rn)">
                <input #rn [attr.aria-label]="'Nuevo nombre de ' + g.title" [value]="g.title" maxlength="120" (keydown.escape)="renaming.set(null)" />
                <button type="submit" class="kr-btn kr-btn--primary kr-btn--small">Guardar nombre</button>
                <button type="button" class="kr-btn kr-btn--secondary kr-btn--small" (click)="renaming.set(null)">Cancelar</button>
              </form>
            } @else {
              <button type="button" class="acc-toggle" [attr.aria-expanded]="isOpen(g)" [attr.aria-controls]="'acc-' + g.key" (click)="toggleGroup(g)">
                <svg class="chev" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6" /></svg>
                <span class="acc-title">{{ g.title }}</span>
                <span class="pill">{{ countLabel(g) }}</span>
                @if (g.total > 0) {
                  <span class="meta">{{ g.withPhoto }} con foto · {{ g.special }} especiales</span>
                }
              </button>
              @if (g.section; as sec) {
                <div class="acc-tools" role="group" [attr.aria-label]="'Controles de ' + g.title" (click)="$event.stopPropagation()">
                  <button type="button" class="icon-btn" [attr.aria-label]="'Renombrar ' + g.title" (click)="renaming.set(sec.id)">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
                  </button>
                  <button type="button" class="icon-btn" [disabled]="indexOf(sec) === 0" [attr.aria-label]="'Subir ' + g.title" (click)="move(indexOf(sec), -1)">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 15 6-6 6 6" /></svg>
                  </button>
                  <button type="button" class="icon-btn" [disabled]="indexOf(sec) === sections().length - 1" [attr.aria-label]="'Bajar ' + g.title" (click)="move(indexOf(sec), 1)">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6" /></svg>
                  </button>
                  <button type="button" class="icon-btn icon-btn--danger" [attr.aria-label]="'Eliminar ' + g.title" (click)="askDeleteSection(sec)">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M6 6l1 14h10l1-14" /></svg>
                  </button>
                </div>
              }
            }
          </div>

          @if (isOpen(g)) {
            <ul class="stickers" [id]="'acc-' + g.key">
              @for (st of g.stickers; track st.id) {
                <li class="srow" [class.picked]="selected().has(st.id)">
                  <input type="checkbox" class="pick" [attr.aria-label]="'Seleccionar ' + st.code" [checked]="selected().has(st.id)" (change)="toggle(st.id)" />
                  <span class="thumb" aria-hidden="true">
                    @if (st.imageUrl) {
                      <img [src]="st.imageUrl" alt="" loading="lazy" />
                    } @else {
                      <span class="nophoto">Sin foto</span>
                    }
                  </span>
                  <input class="code" [attr.aria-label]="'Código de ' + st.code" [value]="st.code" maxlength="40" (change)="edit(st, { code: $any($event.target).value }, $event)" />
                  <input class="name" [attr.aria-label]="'Nombre de ' + st.code" [value]="st.name" placeholder="Nombre / jugador" maxlength="160" (change)="edit(st, { name: $any($event.target).value }, $event)" />
                  <select class="variant" [attr.aria-label]="'Tipo de ' + st.code" (change)="edit(st, { variant: $any($event.target).value }, $event)">
                    @for (v of variantsFor(st); track v.id) {
                      <option [value]="v.id" [selected]="v.id === st.variant">{{ v.label }}</option>
                    }
                  </select>
                  <input class="url" type="url" [attr.aria-label]="'URL de la foto de ' + st.code" [value]="st.imageUrl ?? ''" placeholder="URL de la foto" (change)="edit(st, { imageUrl: $any($event.target).value }, $event)" />
                  <label class="kr-btn kr-btn--secondary kr-btn--small upload">
                    Subir foto
                    <input type="file" class="kr-visually-hidden" accept="image/jpeg,image/png,image/webp,image/gif" (change)="upload(st, $event)" />
                  </label>
                </li>
              } @empty {
                <li class="empty muted">{{ g.total === 0 ? 'Esta sección aún no tiene cromos.' : 'Ningún cromo coincide con el filtro.' }}</li>
              }
            </ul>
          }
        </section>
      } @empty {
        <p class="card muted">{{ stickers().length === 0 && sections().length === 0 ? 'Aún no hay secciones ni cromos. Añade una sección, cromos, o importa un fichero.' : 'Ningún cromo coincide con el filtro.' }}</p>
      }
    }
  `,
  styles: [
    ADMIN_CSS,
    `
      .grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr)); gap: var(--kr-space-4); margin-block-end: var(--kr-space-4); }
      .card h2 { margin-block-end: var(--kr-space-3); }
      .row { display: flex; flex-wrap: wrap; gap: var(--kr-space-2); margin-block-end: var(--kr-space-2); align-items: center; }
      .row input { flex: 1; min-width: 5rem; }
      .range input[type='number'] { max-width: 6rem; }
      .pad { padding-block: var(--kr-space-2); }
      .sections { margin: 0; padding: 0; list-style: none; }
      .field { display: flex; flex-direction: column; gap: var(--kr-space-1); margin-block-end: var(--kr-space-3); font-size: 0.875rem; font-weight: 500; }
      .toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--kr-space-3); margin-block-end: var(--kr-space-3); }
      .toolbar input[type='search'] { flex: 1; min-width: 12rem; width: auto; }
      .chips { display: flex; gap: var(--kr-space-1); }
      .chip { min-height: 2.25rem; padding: 0 var(--kr-space-3); font: inherit; font-size: 0.8125rem; font-weight: 600; color: var(--kr-blue-700); background: var(--kr-surface); border: 1px solid var(--kr-line-strong); border-radius: var(--kr-radius-full); cursor: pointer; }
      .chip.on { color: #fff; background: var(--kr-blue-600); border-color: var(--kr-blue-600); box-shadow: 2px 2px 0 var(--kr-orange-500); }
      .bulk, .confirm { display: flex; flex-wrap: wrap; align-items: center; gap: var(--kr-space-3); margin-block-end: var(--kr-space-3); }
      .bulk select { width: auto; }
      .accbar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--kr-space-2); margin: var(--kr-space-5) 0 var(--kr-space-3); }
      .accbar-title { flex: 1 1 auto; margin: 0; }
      .acc { margin-block-end: var(--kr-space-3); overflow: hidden; background: var(--kr-surface); border: 1px solid var(--kr-line); border-radius: var(--kr-radius-lg); }
      .acc.open { border-color: #c3d3f7; box-shadow: 0 1px 0 var(--kr-line); }
      .acc-head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--kr-space-2); padding-inline-end: var(--kr-space-3); background: linear-gradient(180deg, #fff, var(--kr-bg)); }
      .acc.open .acc-head { border-block-end: 1px solid var(--kr-line); border-inline-start: 4px solid var(--kr-orange-500); }
      .acc-toggle { display: flex; flex: 1 1 14rem; align-items: center; flex-wrap: wrap; gap: var(--kr-space-2); min-height: 3rem; padding: var(--kr-space-2) var(--kr-space-3); font: inherit; color: var(--kr-ink); text-align: start; background: none; border: 0; cursor: pointer; }
      .acc-toggle:hover .acc-title { color: var(--kr-blue-700); }
      .chev { flex: none; color: var(--kr-blue-600); transition: transform 0.2s ease; transform: rotate(-90deg); }
      .acc.open .chev { transform: rotate(0deg); }
      .acc-title { font-family: var(--kr-font-display); font-size: 1rem; font-weight: 600; }
      .pill { padding: 0.125rem var(--kr-space-2); font-size: 0.75rem; font-weight: 700; color: var(--kr-blue-700); background: var(--kr-blue-100); border: 1px solid #c3d3f7; border-radius: var(--kr-radius-full); white-space: nowrap; }
      .meta { font-size: 0.75rem; color: var(--kr-muted); }
      .acc-tools { display: flex; gap: var(--kr-space-1); margin-inline-start: auto; }
      .icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 2.25rem; height: 2.25rem; color: var(--kr-blue-700); background: var(--kr-surface); border: 1px solid var(--kr-line-strong); border-radius: var(--kr-radius-md); cursor: pointer; }
      .icon-btn:hover:not([disabled]) { background: var(--kr-blue-100); }
      .icon-btn:active:not([disabled]) { transform: translateY(1px); }
      .icon-btn[disabled] { cursor: not-allowed; opacity: 0.4; }
      .icon-btn--danger { color: var(--kr-red-700); border-color: var(--kr-red-700); }
      .icon-btn--danger:hover:not([disabled]) { background: #fdecec; }
      .rename { display: flex; flex: 1; flex-wrap: wrap; align-items: center; gap: var(--kr-space-2); padding: var(--kr-space-2) var(--kr-space-3); }
      .rename input { flex: 1 1 10rem; width: auto; }
      .stickers { margin: 0; padding: 0; list-style: none; animation: acc-in 0.18s ease-out; }
      @keyframes acc-in { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
      @media (prefers-reduced-motion: reduce) { .stickers { animation: none; } .chev { transition: none; } }
      .empty { padding: var(--kr-space-4); }
      .srow { display: grid; grid-template-columns: auto 2.5rem minmax(4.5rem, 7rem) 1fr; grid-template-areas: 'pick thumb code name' '. . variant variant' '. . url url' '. . up up'; align-items: center; gap: var(--kr-space-2); padding: var(--kr-space-2) var(--kr-space-3); border-block-end: 1px solid var(--kr-line); }
      .srow:last-child { border-block-end: 0; }
      .srow.picked { background: var(--kr-blue-100); }
      .pick { grid-area: pick; width: 1.25rem; min-height: 1.25rem; }
      .thumb { grid-area: thumb; display: flex; align-items: center; justify-content: center; width: 2.5rem; aspect-ratio: 3 / 4; overflow: hidden; background: var(--kr-bg); border: 1px dashed var(--kr-line-strong); border-radius: 0.375rem; }
      .thumb img { width: 100%; height: 100%; object-fit: cover; }
      .nophoto { font-size: 0.5625rem; text-align: center; color: var(--kr-muted); }
      .code { grid-area: code; min-width: 0; }
      .name { grid-area: name; min-width: 0; }
      .variant { grid-area: variant; }
      .url { grid-area: url; min-width: 0; }
      .upload { grid-area: up; justify-self: start; position: relative; }
      @media (min-width: 64rem) {
        .srow { grid-template-columns: auto 2.5rem 7rem minmax(8rem, 1fr) 9rem minmax(8rem, 1fr) auto; grid-template-areas: 'pick thumb code name variant url up'; }
        .srow input, .srow select { min-height: 2.25rem; }
      }
    `
  ]
})
export class AdminAlbumStructureComponent implements OnInit {
  readonly albumId = input.required<string>();
  /** Se emite tras cualquier cambio de secciones o cromos (el editor refresca los contadores). */
  readonly changed = output<void>();

  private readonly data = inject(AdminDataService);

  protected readonly emptySet: ReadonlySet<string> = new Set<string>();
  protected readonly filters: readonly { id: Filter; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'nophoto', label: 'Sin foto' },
    { id: 'special', label: 'Especiales' }
  ];

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly sections = signal<readonly AdminSection[]>([]);
  protected readonly stickers = signal<readonly AdminSticker[]>([]);
  protected readonly query = signal('');
  protected readonly filter = signal<Filter>('all');
  protected readonly target = signal<string | null>(null);
  protected readonly selected = signal<ReadonlySet<string>>(this.emptySet);
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly isError = signal(false);
  protected readonly confirmation = signal<{ text: string; run: () => Promise<void> } | null>(null);

  private readonly visible = computed(() => {
    const q = normalize(this.query());
    const f = this.filter();
    return this.stickers().filter((s) => {
      if (f === 'nophoto' && s.imageUrl) return false;
      if (f === 'special' && !isSpecialVariant(s.variant)) return false;
      return !q || normalize(`${s.code} ${s.name}`).includes(q);
    });
  });

  protected readonly visibleCount = computed(() => this.visible().length);

  protected readonly filtering = computed(() => this.query().trim() !== '' || this.filter() !== 'all');

  protected readonly groups = computed<readonly Group[]>(() => {
    const visible = this.visible();
    const all = this.stickers();
    const sections = this.sections();
    const belongs = (st: AdminSticker, id: string | null): boolean =>
      id === null ? !st.sectionId || !sections.some((s) => s.id === st.sectionId) : st.sectionId === id;
    const make = (id: string | null, title: string, section: AdminSection | null): Group => {
      const own = all.filter((st) => belongs(st, id));
      return {
        id,
        key: id ?? 'none',
        title,
        section,
        stickers: visible.filter((st) => belongs(st, id)),
        total: own.length,
        withPhoto: own.filter((st) => !!st.imageUrl).length,
        special: own.filter((st) => isSpecialVariant(st.variant)).length
      };
    };
    const list = sections.map((s) => make(s.id, s.title, s));
    list.push(make(null, 'Sin sección', null));
    // «Sin sección» solo aparece si tiene cromos; con filtro activo, solo los grupos con coincidencias.
    return list.filter((g) => (this.filtering() ? g.stickers.length > 0 : g.id !== null || g.total > 0));
  });

  /** Claves de los acordeones abiertos. */
  protected readonly openKeys = signal<ReadonlySet<string>>(new Set<string>());
  protected readonly renaming = signal<string | null>(null);

  constructor() {
    // Con búsqueda o filtro activo, las secciones con coincidencias se abren solas.
    effect(() => {
      if (!this.filtering()) return;
      const matching = this.groups().filter((g) => g.stickers.length > 0).map((g) => g.key);
      this.openKeys.update((set) => new Set([...set, ...matching]));
    });
  }

  ngOnInit(): void {
    void this.load();
  }

  protected isOpen(g: Group): boolean {
    return this.openKeys().has(g.key);
  }

  protected toggleGroup(g: Group): void {
    this.openKeys.update((set) => {
      const next = new Set(set);
      if (!next.delete(g.key)) next.add(g.key);
      return next;
    });
  }

  protected expandAll(): void {
    this.openKeys.set(new Set(this.groups().map((g) => g.key)));
  }

  protected collapseAll(): void {
    this.openKeys.set(new Set<string>());
  }

  protected indexOf(section: AdminSection): number {
    return this.sections().findIndex((s) => s.id === section.id);
  }

  protected countLabel(g: Group): string {
    const noun = g.total === 1 ? 'cromo' : 'cromos';
    return this.filtering() && g.stickers.length !== g.total ? `${g.stickers.length} de ${g.total} ${noun}` : `${g.total} ${noun}`;
  }

  protected async commitRename(event: Event, section: AdminSection, input: HTMLInputElement): Promise<void> {
    event.preventDefault();
    await this.rename(section, input.value);
    this.renaming.set(null);
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    const [sections, stickers] = await Promise.all([this.data.listSections(this.albumId()), this.data.listStickers(this.albumId())]);
    if (!sections.ok || !stickers.ok) {
      this.fail(!sections.ok ? sections.error : !stickers.ok ? stickers.error : '');
      this.state.set('error');
      return;
    }
    this.sections.set(sections.value);
    this.stickers.set(stickers.value);
    this.state.set('ready');
  }

  protected variantsFor(st: AdminSticker): readonly { id: string; label: string }[] {
    return STICKER_VARIANTS.some((v) => v.id === st.variant) ? STICKER_VARIANTS : [...STICKER_VARIANTS, { id: st.variant, label: st.variant }];
  }

  /* ---- secciones ---- */

  protected async addSection(event: Event, input: HTMLInputElement): Promise<void> {
    event.preventDefault();
    const title = input.value.trim();
    if (!title) return this.fail('Escribe un nombre para la sección.');
    const order = this.sections().reduce((m, s) => Math.max(m, s.sortOrder), 0) + 1;
    const r = await this.data.addSection(this.albumId(), title, order);
    if (!r.ok) return this.fail(r.error);
    this.sections.update((l) => [...l, r.value]);
    input.value = '';
    this.ok(`Sección «${title}» creada.`);
  }

  protected async rename(s: AdminSection, value: string): Promise<void> {
    const title = value.trim();
    if (!title || title === s.title) return;
    const r = await this.data.renameSection(s.id, title);
    if (!r.ok) return this.fail(r.error);
    this.sections.update((l) => l.map((x) => (x.id === s.id ? { ...x, title } : x)));
    this.ok('Sección renombrada.');
  }

  protected async move(index: number, delta: -1 | 1): Promise<void> {
    const list = this.sections();
    const a = list[index];
    const b = list[index + delta];
    if (!a || !b) return;
    // Intercambio de `sort_order`. Si ambas comparten valor (p. ej. tras un import), `a` salta más allá de `b`.
    const aNew = a.sortOrder === b.sortOrder ? a.sortOrder + delta : b.sortOrder;
    const bNew = a.sortOrder === b.sortOrder ? b.sortOrder : a.sortOrder;
    const first = await this.data.setSectionOrder(a.id, aNew);
    if (!first.ok) return this.fail(first.error);
    if (bNew !== b.sortOrder) {
      const second = await this.data.setSectionOrder(b.id, bNew);
      if (!second.ok) return this.fail(second.error);
    }
    this.sections.update((l) =>
      l.map((s) => (s.id === a.id ? { ...s, sortOrder: aNew } : s.id === b.id ? { ...s, sortOrder: bNew } : s)).sort((x, y) => x.sortOrder - y.sortOrder)
    );
    this.changed.emit();
  }

  protected askDeleteSection(s: AdminSection): void {
    const count = this.stickers().filter((st) => st.sectionId === s.id).length;
    this.confirmation.set({
      text: `¿Eliminar la sección «${s.title}»? ${count > 0 ? `Sus ${count} cromos pasarán a «Sin sección».` : ''}`,
      run: async () => {
        const r = await this.data.deleteSection(s.id);
        if (!r.ok) return this.fail(r.error);
        this.sections.update((l) => l.filter((x) => x.id !== s.id));
        this.stickers.update((l) => l.map((st) => (st.sectionId === s.id ? { ...st, sectionId: null } : st)));
        this.ok('Sección eliminada.');
      }
    });
  }

  /* ---- cromos ---- */

  private nextOrder(): number {
    return this.stickers().reduce((m, s) => Math.max(m, s.sortOrder), 0) + 1;
  }

  protected async addOne(event: Event, code: HTMLInputElement, name: HTMLInputElement): Promise<void> {
    event.preventDefault();
    const c = code.value.trim();
    if (!c) return this.fail('El código del cromo es obligatorio.');
    const r = await this.data.addStickers(this.albumId(), this.target(), [{ code: c, name: name.value }], this.nextOrder());
    if (!r.ok) return this.fail(r.error);
    this.stickers.update((l) => [...l, ...r.value]);
    code.value = '';
    name.value = '';
    code.focus();
    this.ok(`Cromo ${c} añadido.`);
    this.changed.emit();
  }

  protected async addRange(event: Event, prefix: HTMLInputElement, from: HTMLInputElement, to: HTMLInputElement, pad: HTMLInputElement): Promise<void> {
    event.preventDefault();
    const a = Math.trunc(Number(from.value));
    const b = Math.trunc(Number(to.value));
    const width = Math.min(6, Math.max(0, Math.trunc(Number(pad.value) || 0)));
    if (!Number.isFinite(a) || !Number.isFinite(b) || from.value === '' || to.value === '' || a < 0 || b < a) return this.fail('El rango no es válido: «Hasta» debe ser mayor o igual que «Desde».');
    if (b - a + 1 > MAX_RANGE) return this.fail(`Máximo ${MAX_RANGE} cromos por rango.`);
    const existing = new Set(this.stickers().map((s) => s.code));
    const items: { code: string }[] = [];
    for (let n = a; n <= b; n++) {
      const code = `${prefix.value.trim()}${String(n).padStart(width, '0')}`;
      if (!existing.has(code)) items.push({ code });
    }
    const skipped = b - a + 1 - items.length;
    if (items.length === 0) return this.fail('Todos los códigos de ese rango ya existen.');
    this.busy.set(true);
    const r = await this.data.addStickers(this.albumId(), this.target(), items, this.nextOrder());
    this.busy.set(false);
    if (!r.ok) return this.fail(r.error);
    this.stickers.update((l) => [...l, ...r.value]);
    this.ok(`${items.length} cromos añadidos${skipped ? ` (${skipped} ya existían)` : ''}.`);
    this.changed.emit();
  }

  /** Guarda un campo de un cromo; si falla, restaura el valor anterior en el control. */
  protected async edit(st: AdminSticker, patch: StickerPatch, event: Event): Promise<void> {
    const control = event.target as HTMLInputElement | HTMLSelectElement;
    if (patch.code !== undefined && !patch.code.trim()) {
      control.value = st.code;
      return this.fail('El código no puede quedar vacío.');
    }
    if (patch.imageUrl && !/^https?:\/\/\S+$/i.test(patch.imageUrl.trim())) {
      control.value = st.imageUrl ?? '';
      return this.fail('La foto debe ser una URL http(s) válida.');
    }
    const r = await this.data.updateSticker(st.id, patch);
    if (!r.ok) {
      control.value = patch.code !== undefined ? st.code : patch.name !== undefined ? st.name : patch.variant !== undefined ? st.variant : (st.imageUrl ?? '');
      return this.fail(r.error);
    }
    this.patchLocal(st.id, patch);
    this.ok('Cambio guardado.');
  }

  protected async upload(st: AdminSticker, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.message.set('Subiendo foto…');
    this.isError.set(false);
    const up = await this.data.uploadImage(this.albumId(), file, 'sticker');
    if (!up.ok) return this.fail(up.error);
    const r = await this.data.updateSticker(st.id, { imageUrl: up.value });
    if (!r.ok) return this.fail(r.error);
    this.patchLocal(st.id, { imageUrl: up.value });
    this.ok(`Foto de ${st.code} guardada.`);
  }

  private patchLocal(id: string, patch: StickerPatch): void {
    this.stickers.update((l) =>
      l.map((s) =>
        s.id !== id
          ? s
          : {
              ...s,
              ...(patch.code !== undefined ? { code: patch.code.trim() } : {}),
              ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
              ...(patch.variant !== undefined ? { variant: patch.variant } : {}),
              ...(patch.imageUrl !== undefined ? { imageUrl: patch.imageUrl?.trim() || null } : {})
            }
      )
    );
  }

  /* ---- selección ---- */

  protected toggle(id: string): void {
    this.selected.update((set) => {
      const next = new Set(set);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected askDeleteSelected(): void {
    const ids = [...this.selected()];
    this.confirmation.set({
      text: `¿Eliminar ${ids.length} cromos? También se borrará su progreso en las colecciones de los usuarios.`,
      run: async () => {
        const r = await this.data.deleteStickers(ids);
        if (!r.ok) return this.fail(r.error);
        const gone = new Set(ids);
        this.stickers.update((l) => l.filter((s) => !gone.has(s.id)));
        this.selected.set(this.emptySet);
        this.ok(`${ids.length} cromos eliminados.`);
        this.changed.emit();
      }
    });
  }

  protected async moveSelected(select: HTMLSelectElement): Promise<void> {
    const value = select.value;
    select.value = '__none';
    if (value === '__none') return;
    const ids = [...this.selected()];
    const sectionId = value || null;
    const r = await this.data.moveStickers(ids, sectionId);
    if (!r.ok) return this.fail(r.error);
    const moved = new Set(ids);
    this.stickers.update((l) => l.map((s) => (moved.has(s.id) ? { ...s, sectionId } : s)));
    this.selected.set(this.emptySet);
    this.ok(`${ids.length} cromos movidos.`);
  }

  protected async runConfirmed(): Promise<void> {
    const c = this.confirmation();
    this.confirmation.set(null);
    if (c) await c.run();
    this.changed.emit();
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
