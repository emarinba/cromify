import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { albumCategories, collectionKinds } from '../catalog/albums';
import { AdminDataService, AlbumDraft } from './admin-data.service';
import { ADMIN_CSS } from './admin-styles';
import { MAX_IMPORT_STICKERS, ParsedImport } from './album-io';
import { parseChecklistText } from './text-checklist-parser';

interface PCard {
  readonly uid: number;
  readonly code: string;
  readonly name: string;
}

interface PSection {
  readonly uid: number;
  readonly title: string;
  readonly declared: number | null;
  readonly cards: readonly PCard[];
  /** Líneas del bloque que el análisis estructural no pudo interpretar. */
  readonly unparsed: readonly string[];
}

const norm = (t: string): string => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Modo «Importar desde texto pegado» de `/admin/albums/new`. Agnóstico a la temática: el texto se divide en bloques por
 * sus encabezados reales (nunca por la IA) y cada cromo queda en el encabezado bajo el que aparece. La IA solo se usa,
 * a petición, para leer líneas dudosas de un bloque concreto, con su encabezado fijado como contexto. Antes de crear
 * el borrador se pueden renombrar secciones, fusionarlas y mover cromos.
 */
@Component({
  selector: 'app-admin-album-create-text',
  standalone: true,
  template: `
    @if (message()) {
      <p class="alert alert--error" role="alert">{{ message() }}</p>
    }
    @if (info()) {
      <p class="alert alert--ok" role="status">{{ info() }}</p>
    }

    <section class="card" aria-labelledby="ct-h">
      <h2 id="ct-h">Importar desde texto pegado</h2>
      <p class="muted pad">
        Pega la lista tal cual la copias de la web (puedes ir pegando varias páginas seguidas). Cada cromo se queda en la sección bajo cuyo
        encabezado aparece; los índices o menús con contadores se ignoran. Funciona igual para cualquier temática.
      </p>
      <label class="field">
        <span>Texto de la colección</span>
        <textarea rows="8" spellcheck="false" [value]="draft()" (input)="draft.set($any($event.target).value)"
          placeholder="Comunes 0/65&#10;001 Bulbasaur&#10;002 Ivysaur&#10;Raras 0/24&#10;066 Machop…"></textarea>
      </label>
      <button type="button" class="kr-btn kr-btn--primary" [disabled]="!draft().trim()" (click)="addText()">
        {{ sections().length > 0 ? 'Añadir este texto al análisis' : 'Analizar texto' }}
      </button>
    </section>

    @if (sections().length > 0) {
      <section class="card block" aria-labelledby="cp-h">
        <h2 id="cp-h">Vista previa por secciones</h2>
        <p class="muted pad"><strong>{{ sections().length }}</strong> secciones · <strong>{{ total() }}</strong> cromos. Revisa y corrige antes de crear el borrador.</p>
        @if (ignored().length > 0) {
          <p class="muted pad">Ignorados por ser índice o menú sin cromos: {{ ignored().join(', ') }}.</p>
        }
        @if (unparsedTotal() > 0) {
          <div class="alert alert--error" role="status">
            {{ unparsedTotal() }} líneas no se han podido interpretar. Puedes pedir a la IA que las lea <strong>sin cambiarlas de sección</strong>.
            <div class="row"><button type="button" class="kr-btn kr-btn--secondary kr-btn--small" [disabled]="aiBusy()" (click)="resolveWithAi()">{{ aiBusy() ? 'Leyendo…' : 'Leer líneas dudosas con IA' }}</button>
            <button type="button" class="kr-btn kr-btn--small" [disabled]="aiBusy()" (click)="discardUnparsed()">Descartarlas</button></div>
          </div>
        }

        @for (s of sections(); track s.uid) {
          <details class="sec">
            <summary>
              <strong>{{ s.title }} ({{ s.cards.length }})</strong>
              @if (s.declared !== null && s.declared !== s.cards.length) {
                <span class="warn">el texto indicaba {{ s.declared }}</span>
              }
            </summary>
            <div class="tools">
              <label class="field">
                <span>Renombrar sección</span>
                <input maxlength="120" [value]="s.title" (change)="rename(s.uid, $any($event.target).value); $any($event.target).value = s.title" />
              </label>
              @if (sections().length > 1) {
                <label class="field">
                  <span>Fusionar con otra sección</span>
                  <select (change)="merge(s.uid, +$any($event.target).value); $any($event.target).value = ''">
                    <option value="">Elegir destino…</option>
                    @for (o of sections(); track o.uid) {
                      @if (o.uid !== s.uid) { <option [value]="o.uid">{{ o.title }}</option> }
                    }
                  </select>
                </label>
              }
            </div>
            <div class="scroll">
              <table>
                <caption class="kr-visually-hidden">Cromos de {{ s.title }}</caption>
                <thead><tr><th>Código</th><th>Nombre</th><th>Mover a</th><th><span class="kr-visually-hidden">Quitar</span></th></tr></thead>
                <tbody>
                  @for (c of s.cards; track c.uid) {
                    <tr>
                      <td>{{ c.code }}</td>
                      <td>{{ c.name }}</td>
                      <td>
                        <select [attr.aria-label]="'Mover ' + c.code + ' a otra sección'" (change)="move(c.uid, +$any($event.target).value); $any($event.target).value = ''">
                          <option value="">—</option>
                          @for (o of sections(); track o.uid) {
                            @if (o.uid !== s.uid) { <option [value]="o.uid">{{ o.title }}</option> }
                          }
                        </select>
                      </td>
                      <td><button type="button" class="kr-btn kr-btn--small" [attr.aria-label]="'Quitar ' + c.code" (click)="removeCard(c.uid)">Quitar</button></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </details>
        }
        <button type="button" class="kr-btn kr-btn--small" (click)="reset()">Empezar de nuevo</button>
      </section>

      <section class="card block" aria-labelledby="cm-h">
        <h2 id="cm-h">Datos del álbum</h2>
        <div class="form">
          <label class="field"><span>Título *</span><input maxlength="160" required [value]="title()" (input)="title.set($any($event.target).value)" /></label>
          <label class="field"><span>Editorial / colección</span><input maxlength="120" [value]="publisher()" (input)="publisher.set($any($event.target).value)" /></label>
          <label class="field"><span>Año / temporada</span><input maxlength="40" [value]="seasonYear()" (input)="seasonYear.set($any($event.target).value)" /></label>
          <label class="field">
            <span>Categoría</span>
            <select (change)="category.set($any($event.target).value)">
              @for (c of categories; track c.id) { <option [value]="c.id" [selected]="c.id === category()">{{ c.label }}</option> }
            </select>
          </label>
          <label class="field">
            <span>Tipo</span>
            <select (change)="kind.set($any($event.target).value)">
              @for (k of kinds; track k.id) { <option [value]="k.id" [selected]="k.id === kind()">{{ k.label }}</option> }
            </select>
          </label>
        </div>
        <p class="muted pad">Se creará como <strong>borrador</strong>: no será visible hasta que lo publiques.</p>
        <button type="button" class="kr-btn kr-btn--primary" [disabled]="!canCreate()" (click)="create()">{{ busy() ? 'Creando…' : 'Crear borrador con estas secciones' }}</button>
      </section>
    }
  `,
  styles: [
    ADMIN_CSS,
    `
      .block { margin-block-start: var(--kr-space-4); }
      .pad { margin-block-end: var(--kr-space-3); }
      .row { display: flex; flex-wrap: wrap; gap: var(--kr-space-2); margin-block-start: var(--kr-space-2); }
      .form { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: var(--kr-space-4); margin-block-end: var(--kr-space-3); }
      .field { display: flex; flex-direction: column; gap: var(--kr-space-1); margin-block-end: var(--kr-space-2); font-size: 0.875rem; font-weight: 500; }
      textarea { font-family: ui-monospace, Menlo, monospace; font-size: 0.8125rem; }
      .sec { margin-block-end: var(--kr-space-2); border: 1px solid var(--kr-line); border-radius: var(--kr-radius-md); }
      .sec summary { display: flex; flex-wrap: wrap; align-items: center; gap: var(--kr-space-2); min-height: 2.75rem; padding: 0 var(--kr-space-3); cursor: pointer; }
      .warn { font-size: 0.75rem; color: var(--kr-orange-600); }
      .tools { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: var(--kr-space-3); padding: var(--kr-space-3); }
      .scroll { max-height: 18rem; overflow: auto; border-block-start: 1px solid var(--kr-line); }
      table { width: 100%; border-collapse: collapse; font-size: 0.8125rem; }
      th, td { padding: var(--kr-space-2) var(--kr-space-3); text-align: start; border-block-end: 1px solid var(--kr-line); }
      th { position: sticky; top: 0; background: var(--kr-blue-100); color: var(--kr-blue-900); }
    `
  ]
})
export class AdminAlbumCreateTextComponent {
  private readonly data = inject(AdminDataService);
  private readonly router = inject(Router);
  private nextUid = 1;

  protected readonly categories = albumCategories;
  protected readonly kinds = collectionKinds;

  /** Texto ya leído de URLs por el Asistente IA: se analiza al abrir el modo. */
  readonly seedText = input('');
  readonly seedTitle = input('');
  readonly seedNotice = input('');

  protected readonly draft = signal('');
  protected readonly sections = signal<readonly PSection[]>([]);
  protected readonly ignored = signal<readonly string[]>([]);
  protected readonly busy = signal(false);
  protected readonly aiBusy = signal(false);
  protected readonly message = signal('');
  protected readonly info = signal('');

  protected readonly title = signal('');
  protected readonly publisher = signal('');
  protected readonly seasonYear = signal('');
  protected readonly category = signal(albumCategories[0]?.id ?? 'otras');
  protected readonly kind = signal(collectionKinds[0]?.id ?? 'cromos');

  protected readonly total = computed(() => this.sections().reduce((n, s) => n + s.cards.length, 0));
  protected readonly unparsedTotal = computed(() => this.sections().reduce((n, s) => n + s.unparsed.length, 0));
  protected readonly canCreate = computed(() => this.total() > 0 && this.title().trim() !== '' && !this.busy() && !this.aiBusy());

  constructor() {
    effect(() => {
      const text = this.seedText();
      const title = this.seedTitle();
      const notice = this.seedNotice();
      untracked(() => {
        if (title && !this.title()) this.title.set(title);
        if (!text) return;
        this.draft.set(text);
        this.addText();
        if (notice) this.info.set(`${this.info()} Aviso: ${notice}`.trim());
      });
    });
  }

  private allCodes(): Set<string> {
    return new Set(this.sections().flatMap((s) => s.cards.map((c) => c.code.toUpperCase())));
  }

  protected addText(): void {
    this.message.set('');
    this.info.set('');
    const result = parseChecklistText(this.draft());
    if (result.blocks.length === 0) {
      this.message.set(
        result.orphanLines.length > 0
          ? 'Hay cromos pero ningún encabezado de sección encima. Pega también la línea del título de la sección (p. ej. «Comunes 0/65»).'
          : 'No he encontrado secciones con cromos en ese texto.'
      );
      return;
    }
    const codes = this.allCodes();
    let duplicates = 0;
    const next = this.sections().map((s) => ({ ...s }));
    for (const block of result.blocks) {
      const key = norm(block.title);
      let target = next.find((s) => norm(s.title) === key);
      if (!target) {
        target = { uid: this.nextUid++, title: block.title, declared: block.declared, cards: [], unparsed: [] };
        next.push(target);
      }
      const cards = [...target.cards];
      for (const c of block.cards) {
        if (codes.has(c.code)) {
          duplicates++;
          continue;
        }
        codes.add(c.code);
        cards.push({ uid: this.nextUid++, code: c.code, name: c.name });
      }
      const merged: PSection = { ...target, cards, unparsed: [...target.unparsed, ...block.unparsed], declared: target.declared ?? block.declared };
      next[next.indexOf(target)] = merged;
    }
    if (next.reduce((n, s) => n + s.cards.length, 0) > MAX_IMPORT_STICKERS) {
      this.message.set(`El límite es de ${MAX_IMPORT_STICKERS} cromos por álbum.`);
      return;
    }
    this.sections.set(next);
    this.ignored.set([...new Set([...this.ignored(), ...result.ignoredHeaders])]);
    this.draft.set('');
    const parts = [`${result.blocks.length} secciones leídas`];
    if (duplicates > 0) parts.push(`${duplicates} códigos repetidos omitidos`);
    if (result.orphanLines.length > 0) parts.push(`${result.orphanLines.length} líneas sin encabezado descartadas`);
    this.info.set(parts.join(' · ') + '.');
  }

  protected async resolveWithAi(): Promise<void> {
    this.aiBusy.set(true);
    this.message.set('');
    const codes = this.allCodes();
    let current = this.sections();
    let failure = '';
    for (const s of current) {
      if (s.unparsed.length === 0) continue;
      const r = await this.data.callAlbumFunction<{ cards: { code: string; name: string }[] }>({ action: 'extract_block', sectionTitle: s.title, lines: s.unparsed });
      if (!r.ok) {
        failure = r.error;
        break;
      }
      // La sección sigue siendo la del encabezado: la IA solo aporta código y nombre.
      const added: PCard[] = [];
      for (const c of r.value.cards ?? []) {
        const code = c.code.toUpperCase();
        if (codes.has(code)) continue;
        codes.add(code);
        added.push({ uid: this.nextUid++, code, name: c.name });
      }
      current = current.map((x) => (x.uid === s.uid ? { ...x, cards: [...x.cards, ...added], unparsed: [] } : x));
    }
    this.sections.set(current);
    this.aiBusy.set(false);
    if (failure) this.message.set(failure);
  }

  protected discardUnparsed(): void {
    this.sections.update((all) => all.map((s) => ({ ...s, unparsed: [] })));
  }

  protected rename(uid: number, value: string): void {
    const title = value.trim();
    if (!title) return;
    const clash = this.sections().some((s) => s.uid !== uid && norm(s.title) === norm(title));
    if (clash) {
      this.message.set('Ya existe una sección con ese nombre: usa «Fusionar con otra sección».');
      return;
    }
    this.message.set('');
    this.sections.update((all) => all.map((s) => (s.uid === uid ? { ...s, title } : s)));
  }

  protected merge(fromUid: number, intoUid: number): void {
    if (!intoUid || fromUid === intoUid) return;
    this.sections.update((all) => {
      const from = all.find((s) => s.uid === fromUid);
      if (!from) return all;
      return all
        .filter((s) => s.uid !== fromUid)
        .map((s) => (s.uid === intoUid ? { ...s, cards: [...s.cards, ...from.cards], unparsed: [...s.unparsed, ...from.unparsed] } : s));
    });
  }

  protected move(cardUid: number, intoUid: number): void {
    if (!intoUid) return;
    this.sections.update((all) => {
      const card = all.flatMap((s) => s.cards).find((c) => c.uid === cardUid);
      if (!card) return all;
      return all.map((s) => ({
        ...s,
        cards: s.uid === intoUid ? [...s.cards.filter((c) => c.uid !== cardUid), card] : s.cards.filter((c) => c.uid !== cardUid)
      }));
    });
  }

  protected removeCard(cardUid: number): void {
    this.sections.update((all) => all.map((s) => ({ ...s, cards: s.cards.filter((c) => c.uid !== cardUid) })));
  }

  protected reset(): void {
    this.sections.set([]);
    this.ignored.set([]);
    this.info.set('');
    this.message.set('');
  }

  protected async create(): Promise<void> {
    if (!this.canCreate()) return;
    const filled = this.sections().filter((s) => s.cards.length > 0);
    let order = 0;
    const parsed: ParsedImport = {
      album: {},
      sections: filled.map((s, i) => ({ title: s.title, sortOrder: i + 1 })),
      stickers: filled.flatMap((s) => s.cards.map((c) => ({ section: s.title, code: c.code, name: c.name, variant: 'normal', imageUrl: '', sortOrder: ++order }))),
      errors: [],
      warnings: []
    };
    const draft: AlbumDraft = {
      title: this.title(),
      publisher: this.publisher(),
      seasonYear: this.seasonYear(),
      coverUrl: '',
      description: '',
      category: this.category(),
      kind: this.kind()
    };
    this.message.set('');
    this.busy.set(true);
    const r = await this.data.createFromImport(draft, parsed);
    this.busy.set(false);
    if (!r.ok) {
      this.message.set(r.error);
      return;
    }
    await this.router.navigate(['/admin/albums', r.value.id]);
  }
}
