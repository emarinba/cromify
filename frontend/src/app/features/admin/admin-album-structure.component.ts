import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDragPlaceholder, CdkDragPreview, CdkDropList } from '@angular/cdk/drag-drop';
import { Component, OnInit, computed, effect, inject, input, output, signal } from '@angular/core';
import { AdminDataService, AdminSection, AdminSticker, StickerPatch } from './admin-data.service';
import { STICKER_VARIANTS, isSpecialVariant } from './album-io';
import { ADMIN_CSS } from './admin-styles';

type Filter = 'all' | 'nophoto' | 'special';

interface AiPreview {
  readonly sections: readonly string[];
  readonly assignments: readonly { id: string; code: string; section: string; variant: string }[];
  readonly unassigned: number;
}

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
/** Cromos por llamada a `classify_sections` (la función responde en pocos segundos por lote). */
const CHUNK_SIZE = 75;

/** Pestaña «Secciones y cromos»: secciones (`album_sections`) y checklist (`stickers`) editables. */
@Component({
  selector: 'app-admin-album-structure',
  standalone: true,
  imports: [CdkDropList, CdkDrag, CdkDragHandle, CdkDragPlaceholder, CdkDragPreview],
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
      <section class="card block" aria-labelledby="sec-h">
        <h2 id="sec-h">Secciones del álbum</h2>
        <div class="chips wrap" role="group" aria-label="Filtrar por sección">
          <button type="button" class="chip" [class.on]="sectionFilter() === 'all'" [attr.aria-pressed]="sectionFilter() === 'all'" (click)="sectionFilter.set('all')">Todas ({{ stickers().length }})</button>
          <button type="button" class="chip chip--warn" [class.on]="sectionFilter() === 'none'" [attr.aria-pressed]="sectionFilter() === 'none'" (click)="sectionFilter.set('none')">Sin sección ({{ noSectionCount() }})</button>
          @for (s of sections(); track s.id) {
            <button type="button" class="chip" [class.on]="sectionFilter() === s.id" [attr.aria-pressed]="sectionFilter() === s.id" (click)="sectionFilter.set(s.id)">{{ s.title }} ({{ countOf(s.id) }})</button>
          }
        </div>
        <form class="row" (submit)="addSection($event, sectionName)">
          <input #sectionName aria-label="Nueva sección" placeholder="Nombre de la sección (p. ej. Athletic Club)" maxlength="120" />
          <button type="submit" class="kr-btn kr-btn--primary kr-btn--small">+ Añadir sección</button>
          <button type="button" class="kr-btn kr-btn--secondary kr-btn--small" [disabled]="aiBusy() || stickers().length === 0" (click)="detectSections()">
            {{ aiBusy() ? aiProgress() || 'Analizando con IA…' : 'Detectar y asignar secciones con IA' }}
          </button>
        </form>
        <p class="muted">
          {{ sections().length === 0 ? 'Aún no hay secciones.' : sections().length + ' secciones.' }}
          Renombra, reordena o elimina cada sección desde su cabecera, más abajo (sus cromos pasan a «Sin sección»).
        </p>
        @if (aiPreview(); as p) {
          <div class="ai-preview" role="region" aria-label="Propuesta de la IA">
            <strong>Propuesta de la IA: {{ p.assignments.length }} cromos en {{ aiSummary().length }} secciones</strong>
            @if (p.unassigned > 0) {
              <span class="muted"> · {{ p.unassigned }} sin clasificar</span>
            }
            <ul class="ai-list">
              @for (r of aiSummary(); track r.title) {
                <li><span>{{ r.title }}</span><span class="pill">{{ r.count }}</span>@if (r.isNew) {<span class="badge badge--admin">nueva</span>}</li>
              }
            </ul>
            <div class="row">
              <button type="button" class="kr-btn kr-btn--primary kr-btn--small" [disabled]="busy()" (click)="applyAi()">{{ busy() ? 'Aplicando…' : 'Aplicar propuesta' }}</button>
              <button type="button" class="kr-btn kr-btn--secondary kr-btn--small" [disabled]="busy()" (click)="aiPreview.set(null)">Descartar</button>
            </div>
          </div>
        }
      </section>

      <div class="grid2">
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

      <div class="card selbar" role="group" aria-label="Seleccionar cromos">
        <label class="mini"><span>Desde #</span><input type="number" min="1" [value]="rangeFrom()" (input)="rangeFrom.set($any($event.target).value)" /></label>
        <label class="mini"><span>Hasta #</span><input type="number" min="1" [value]="rangeTo()" (input)="rangeTo.set($any($event.target).value)" /></label>
        <button type="button" class="kr-btn kr-btn--secondary kr-btn--small" (click)="selectRange()">Seleccionar rango</button>
        <button type="button" class="kr-btn kr-btn--secondary kr-btn--small" [disabled]="visibleCount() === 0" (click)="selectVisible()">Seleccionar filtrados ({{ visibleCount() }})</button>
        <span class="muted">El número # es la posición en el álbum. Con Shift + clic en una casilla seleccionas un bloque entero.</span>
      </div>

      @if (selected().size > 0) {
        <div class="card bulk" role="region" aria-label="Acciones sobre la selección">
          <strong>{{ selected().size }} seleccionados</strong>
          <select aria-label="Sección de destino" (change)="bulkSection.set($any($event.target).value)">
            <option value="__pick" [selected]="bulkSection() === '__pick'">Elegir sección…</option>
            <option value="__none" [selected]="bulkSection() === '__none'">Sin sección</option>
            @for (s of sections(); track s.id) {
              <option [value]="s.id" [selected]="bulkSection() === s.id">{{ s.title }}</option>
            }
            <option value="__new" [selected]="bulkSection() === '__new'">+ Nueva sección…</option>
          </select>
          @if (bulkSection() === '__new') {
            <input class="bulk-new" aria-label="Nombre de la nueva sección" placeholder="Nombre de la nueva sección" maxlength="120" [value]="bulkNew()" (input)="bulkNew.set($any($event.target).value)" />
          }
          <button type="button" class="kr-btn kr-btn--primary kr-btn--small" [disabled]="busy() || bulkSection() === '__pick'" (click)="assignSection()">Asignar sección</button>
          <select aria-label="Variante o rareza" (change)="bulkVariant.set($any($event.target).value)">
            <option value="__pick" [selected]="bulkVariant() === '__pick'">Variante…</option>
            @for (v of variants; track v.id) {
              <option [value]="v.id" [selected]="bulkVariant() === v.id">{{ v.label }}</option>
            }
          </select>
          <button type="button" class="kr-btn kr-btn--primary kr-btn--small" [disabled]="busy() || bulkVariant() === '__pick'" (click)="assignVariant()">Asignar variante</button>
          <button type="button" class="kr-btn kr-btn--danger kr-btn--small" [disabled]="busy()" (click)="askDeleteSelected()">Eliminar seleccionados</button>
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

      <p class="muted drag-hint">Arrastra el tirador <span aria-hidden="true">⋮⋮</span> para reordenar secciones y cromos{{ filtering() ? ' (desactiva búsqueda y filtros para poder arrastrar)' : '' }}.</p>
      <div cdkDropList class="acc-list" [cdkDropListDisabled]="filtering()" (cdkDropListDropped)="dropSection($event)">
      @for (g of groups(); track g.key) {
        <section class="acc" cdkDrag [cdkDragDisabled]="!g.section || filtering()" [class.open]="isOpen(g)" [attr.aria-label]="g.title">
          <div class="drag-placeholder" *cdkDragPlaceholder></div>
          <div class="drag-preview" *cdkDragPreview><span aria-hidden="true">⋮⋮</span> {{ g.title }}</div>
          <div class="acc-head" cdkDropList cdkDropListOrientation="vertical" [cdkDropListSortingDisabled]="true" [id]="'head-' + g.key" [cdkDropListData]="g" [cdkDropListDisabled]="filtering()" (cdkDropListDropped)="dropOnHeader($event, g)">
            @if (g.section) {
              <span class="handle" cdkDragHandle [attr.aria-label]="'Arrastrar para reordenar ' + g.title" title="Arrastrar para reordenar">⋮⋮</span>
            }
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
                  <label class="pos">
                    <span class="kr-visually-hidden">Posición de {{ g.title }}</span>
                    <input type="number" min="1" [max]="sections().length" [value]="indexOf(sec) + 1" [attr.aria-label]="'Posición de ' + g.title" (change)="moveTo(sec, +$any($event.target).value); $any($event.target).value = indexOf(sec) + 1" />
                  </label>
                  <button type="button" class="icon-btn" [disabled]="indexOf(sec) === 0" [attr.aria-label]="'Mover ' + g.title + ' al principio'" title="Al principio" (click)="moveTo(sec, 1)">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 5h12" /><path d="m6 15 6-6 6 6" /></svg>
                  </button>
                  <button type="button" class="icon-btn" [disabled]="indexOf(sec) === sections().length - 1" [attr.aria-label]="'Mover ' + g.title + ' al final'" title="Al final" (click)="moveTo(sec, sections().length)">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 19h12" /><path d="m6 9 6 6 6-6" /></svg>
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
            <ul class="stickers" [id]="'acc-' + g.key" cdkDropList cdkDropListOrientation="vertical" [cdkDropListData]="g" [cdkDropListConnectedTo]="stickerListIds()" [cdkDropListDisabled]="filtering()" (cdkDropListDropped)="dropSticker($event, g)">
              @for (st of g.stickers; track st.id) {
                <li class="srow" cdkDrag [cdkDragData]="st" [cdkDragDisabled]="filtering()" [class.picked]="selected().has(st.id)">
                  <div class="drag-placeholder drag-placeholder--row" *cdkDragPlaceholder></div>
                  <div class="drag-preview" *cdkDragPreview><span aria-hidden="true">⋮⋮</span> {{ st.code }} {{ st.name }}</div>
                  <span class="handle handle--row" cdkDragHandle [attr.aria-label]="'Arrastrar para reordenar ' + st.code" title="Arrastrar para reordenar">⋮⋮</span>
                  <label class="pick"><input type="checkbox" [attr.aria-label]="'Seleccionar ' + st.code" [checked]="selected().has(st.id)" (click)="pick(st, $event)" /><small>#{{ position(st) }}</small></label>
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
                  <select class="move" [attr.aria-label]="'Mover ' + st.code + ' a otra sección'" (change)="moveStickerTo(st, $any($event.target).value); $any($event.target).value = ''">
                    <option value="">Mover a otra sección…</option>
                    @if (g.id !== null) { <option value="__none">Sin sección</option> }
                    @for (o of sections(); track o.id) {
                      @if (o.id !== g.id) { <option [value]="o.id">{{ o.title }}</option> }
                    }
                  </select>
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
      </div>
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
      .chips.wrap { flex-wrap: wrap; margin-block-end: var(--kr-space-3); }
      .chip--warn:not(.on) { color: var(--kr-orange-600); border-color: var(--kr-orange-500); }
      .block { margin-block-end: var(--kr-space-4); }
      .selbar { display: flex; flex-wrap: wrap; align-items: end; gap: var(--kr-space-3); margin-block-end: var(--kr-space-3); }
      .mini { display: flex; flex-direction: column; gap: var(--kr-space-1); font-size: 0.75rem; font-weight: 600; }
      .mini input { width: 6rem; }
      .bulk-new { width: 14rem; }
      .ai-preview { margin-block-start: var(--kr-space-3); padding: var(--kr-space-3); background: var(--kr-blue-100); border: 1px solid #c3d3f7; border-radius: var(--kr-radius-md); }
      .ai-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: var(--kr-space-1) var(--kr-space-3); max-height: 14rem; margin: var(--kr-space-2) 0 var(--kr-space-3); padding: 0; overflow: auto; list-style: none; font-size: 0.875rem; }
      .ai-list li { display: flex; align-items: center; gap: var(--kr-space-2); }
      .chip { min-height: 2.25rem; padding: 0 var(--kr-space-3); font: inherit; font-size: 0.8125rem; font-weight: 600; color: var(--kr-blue-700); background: var(--kr-surface); border: 1px solid var(--kr-line-strong); border-radius: var(--kr-radius-full); cursor: pointer; }
      .chip.on { color: #fff; background: var(--kr-blue-600); border-color: var(--kr-blue-600); box-shadow: 2px 2px 0 var(--kr-orange-500); }
      .bulk { position: sticky; top: var(--kr-space-2); z-index: 5; box-shadow: 0 2px 8px rgb(0 0 0 / 0.08); }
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
      .srow { display: grid; grid-template-columns: auto auto 2.5rem minmax(4.5rem, 7rem) 1fr; grid-template-areas: 'drag pick thumb code name' '. . . variant variant' '. . . url url' '. . . move move' '. . . up up'; align-items: center; gap: var(--kr-space-2); padding: var(--kr-space-2) var(--kr-space-3); border-block-end: 1px solid var(--kr-line); }
      .srow:last-child { border-block-end: 0; }
      .srow.picked { background: var(--kr-blue-100); }
      .pick { grid-area: pick; display: flex; flex-direction: column; align-items: center; gap: 0.125rem; cursor: pointer; }
      .pick input { width: 1.25rem; min-height: 1.25rem; }
      .pick small { font-size: 0.625rem; color: var(--kr-muted); }
      .thumb { grid-area: thumb; display: flex; align-items: center; justify-content: center; width: 2.5rem; aspect-ratio: 3 / 4; overflow: hidden; background: var(--kr-bg); border: 1px dashed var(--kr-line-strong); border-radius: 0.375rem; }
      .thumb img { width: 100%; height: 100%; object-fit: cover; }
      .nophoto { font-size: 0.5625rem; text-align: center; color: var(--kr-muted); }
      .handle { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 2.25rem; min-height: 2.75rem; font-size: 1.125rem; font-weight: 700; letter-spacing: -0.2em; color: var(--kr-muted); cursor: grab; user-select: none; touch-action: none; }
      .handle:hover { color: var(--kr-blue-700); }
      .handle:active { cursor: grabbing; }
      .handle--row { grid-area: drag; width: 1.75rem; min-height: 2.25rem; }
      .pos input { width: 3.5rem; min-height: 2.25rem; padding-inline: var(--kr-space-2); text-align: center; }
      .drag-hint { margin-block-end: var(--kr-space-2); }
      .drag-placeholder { min-height: 3rem; background: var(--kr-blue-100); border: 2px dashed var(--kr-blue-600); border-radius: var(--kr-radius-lg); }
      .drag-placeholder--row { border-radius: var(--kr-radius-md); }
      .drag-preview { display: flex; align-items: center; gap: var(--kr-space-2); max-width: 90vw; padding: var(--kr-space-2) var(--kr-space-4); font-weight: 600; color: var(--kr-ink); background: var(--kr-surface); border: 1px solid var(--kr-blue-600); border-radius: var(--kr-radius-md); box-shadow: 0 6px 18px rgb(15 27 51 / 0.2); }
      .acc-list.cdk-drop-list-dragging .acc:not(.cdk-drag-placeholder),
      .stickers.cdk-drop-list-dragging .srow:not(.cdk-drag-placeholder) { transition: transform 250ms cubic-bezier(0, 0, 0.2, 1); }
      .cdk-drag-animating { transition: transform 250ms cubic-bezier(0, 0, 0.2, 1); }
      @media (prefers-reduced-motion: reduce) { .acc-list.cdk-drop-list-dragging .acc, .stickers.cdk-drop-list-dragging .srow, .cdk-drag-animating { transition: none; } }
      .code { grid-area: code; min-width: 0; }
      .name { grid-area: name; min-width: 0; }
      .variant { grid-area: variant; }
      .url { grid-area: url; min-width: 0; }
      .move { grid-area: move; min-width: 0; }
      /* Cabecera como zona de suelta (sirve con la sección plegada): el hueco del cromo no se muestra dentro de ella. */
      .acc-head .drag-placeholder { display: none; }
      .acc-head.cdk-drop-list-receiving { outline: 2px dashed var(--kr-blue-600); outline-offset: -2px; }
      .acc-head.cdk-drop-list-dragging { background: var(--kr-blue-100); }
      .upload { grid-area: up; justify-self: start; position: relative; }
      @media (min-width: 64rem) {
        .srow { grid-template-columns: auto auto 2.5rem 7rem minmax(8rem, 1fr) 9rem minmax(8rem, 1fr) 10rem auto; grid-template-areas: 'drag pick thumb code name variant url move up'; }
        .srow input, .srow select { min-height: 2.25rem; }
      }
    `
  ]
})
export class AdminAlbumStructureComponent implements OnInit {
  readonly albumId = input.required<string>();
  /** Título del álbum (contexto para la IA de secciones). */
  readonly albumTitle = input('');
  /** Se emite tras cualquier cambio de secciones o cromos (el editor refresca los contadores). */
  readonly changed = output<void>();

  private readonly data = inject(AdminDataService);

  protected readonly emptySet: ReadonlySet<string> = new Set<string>();
  protected readonly variants = STICKER_VARIANTS;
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
  /** `all` | `none` (sin sección) | id de sección. */
  protected readonly sectionFilter = signal<string>('all');
  protected readonly rangeFrom = signal('');
  protected readonly rangeTo = signal('');
  protected readonly bulkSection = signal('__pick');
  protected readonly bulkNew = signal('');
  protected readonly bulkVariant = signal('__pick');
  protected readonly aiBusy = signal(false);
  protected readonly aiProgress = signal('');
  protected readonly aiPreview = signal<AiPreview | null>(null);
  private lastPicked: string | null = null;
  protected readonly target = signal<string | null>(null);
  protected readonly selected = signal<ReadonlySet<string>>(this.emptySet);
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly isError = signal(false);
  protected readonly confirmation = signal<{ text: string; run: () => Promise<void> } | null>(null);

  private readonly sectionIds = computed(() => new Set(this.sections().map((s) => s.id)));

  private isUnsectioned(st: AdminSticker): boolean {
    return !st.sectionId || !this.sectionIds().has(st.sectionId);
  }

  protected readonly noSectionCount = computed(() => this.stickers().filter((s) => this.isUnsectioned(s)).length);

  private readonly sectionCounts = computed(() => {
    const map = new Map<string, number>();
    for (const st of this.stickers()) if (st.sectionId) map.set(st.sectionId, (map.get(st.sectionId) ?? 0) + 1);
    return map;
  });

  /** Posición (1..n) de cada cromo en el orden del álbum. */
  private readonly positions = computed(() => new Map(this.stickers().map((s, i) => [s.id, i + 1] as const)));

  protected readonly aiSummary = computed(() => {
    const p = this.aiPreview();
    if (!p) return [];
    const counts = new Map<string, number>();
    for (const a of p.assignments) if (a.section) counts.set(normalize(a.section), (counts.get(normalize(a.section)) ?? 0) + 1);
    const known = new Set(this.sections().map((s) => normalize(s.title)));
    return p.sections.map((title) => ({ title, count: counts.get(normalize(title)) ?? 0, isNew: !known.has(normalize(title)) }));
  });

  private readonly visible = computed(() => {
    const q = normalize(this.query());
    const f = this.filter();
    const sf = this.sectionFilter();
    return this.stickers().filter((s) => {
      if (sf === 'none' && !this.isUnsectioned(s)) return false;
      if (sf !== 'all' && sf !== 'none' && s.sectionId !== sf) return false;
      if (f === 'nophoto' && s.imageUrl) return false;
      if (f === 'special' && !isSpecialVariant(s.variant)) return false;
      return !q || normalize(`${s.code} ${s.name}`).includes(q);
    });
  });

  protected readonly visibleCount = computed(() => this.visible().length);

  protected readonly filtering = computed(() => this.query().trim() !== '' || this.filter() !== 'all' || this.sectionFilter() !== 'all');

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

  /** Reordena las secciones: renumera 1..n y guarda solo las que cambian de `sort_order`. */
  private async applySectionOrder(next: readonly AdminSection[]): Promise<void> {
    const before = this.sections();
    const renumbered = next.map((s, i) => ({ ...s, sortOrder: i + 1 }));
    const changed = renumbered.filter((s) => before.find((b) => b.id === s.id)?.sortOrder !== s.sortOrder);
    if (changed.length === 0) return;
    this.sections.set(renumbered);
    const r = await this.data.setSectionOrders(changed.map((s) => ({ id: s.id, sortOrder: s.sortOrder })));
    if (!r.ok) {
      this.fail(`No se pudo guardar el orden: ${r.error}`);
      await this.load();
      return;
    }
    this.changed.emit();
  }

  protected async dropSection(event: CdkDragDrop<unknown>): Promise<void> {
    const list = [...this.sections()];
    // El grupo «Sin sección» (si existe) va siempre al final y no cuenta como sección.
    const from = event.previousIndex;
    const to = Math.min(event.currentIndex, list.length - 1);
    if (from === to || from >= list.length) return;
    const [moved] = list.splice(from, 1);
    list.splice(to, 0, moved);
    await this.applySectionOrder(list);
  }

  /** Atajo para saltos largos: mueve la sección a la posición numérica indicada (1 = al principio). */
  protected async moveTo(sec: AdminSection, position: number): Promise<void> {
    const list = [...this.sections()];
    const from = list.findIndex((s) => s.id === sec.id);
    const to = Math.min(Math.max(Math.trunc(position) || 1, 1), list.length) - 1;
    if (from < 0 || from === to) return;
    const [moved] = list.splice(from, 1);
    list.splice(to, 0, moved);
    await this.applySectionOrder(list);
  }

  /** Reordena los cromos de una sección sin tocar a los demás: sus huecos en el orden global se rellenan en el nuevo orden. */
  protected async dropSticker(event: CdkDragDrop<Group>, g: Group): Promise<void> {
    if (event.previousContainer !== event.container) {
      // Viene de otra sección: cambia de sección en la posición exacta donde se suelta.
      const card = event.item.data as AdminSticker | undefined;
      if (card) await this.relocate(card.id, g.id, event.currentIndex);
      return;
    }
    if (event.previousIndex === event.currentIndex) return;
    const all = this.stickers();
    const own = all.filter((st) => (g.id === null ? !st.sectionId || !this.sectionIds().has(st.sectionId) : st.sectionId === g.id));
    if (own.length !== g.stickers.length) return; // con filtros activos el arrastre está desactivado
    const reordered = [...own];
    const [moved] = reordered.splice(event.previousIndex, 1);
    reordered.splice(event.currentIndex, 0, moved);
    const slots = new Set(own.map((st) => st.id));
    let k = 0;
    const merged = all.map((st) => (slots.has(st.id) ? reordered[k++] : st));
    const renumbered = merged.map((st, i) => ({ ...st, sortOrder: i + 1 }));
    const changed = renumbered.filter((st) => all.find((b) => b.id === st.id)?.sortOrder !== st.sortOrder);
    this.stickers.set(renumbered);
    const r = await this.data.setStickerOrders(changed.map((st) => ({ id: st.id, sortOrder: st.sortOrder })));
    if (!r.ok) {
      this.fail(`No se pudo guardar el orden: ${r.error}`);
      await this.load();
      return;
    }
    this.changed.emit();
  }

  /** Identificadores de todas las zonas de suelta de cromos: la lista de cada sección abierta y la cabecera de cada una. */
  protected readonly stickerListIds = computed(() => this.groups().flatMap((g) => [`acc-${g.key}`, `head-${g.key}`]));

  private belongsTo(st: AdminSticker, sectionId: string | null): boolean {
    return sectionId === null ? this.isUnsectioned(st) : st.sectionId === sectionId;
  }

  /**
   * Mueve un cromo a otra sección (`null` = «Sin sección») en la posición `index` de esa sección (`null` = al final).
   * Actualiza `section_id` y renumera el `sort_order` global; los cromos de otras secciones conservan su orden relativo.
   * Es optimista: si Supabase falla, se restaura la vista anterior y se recarga el estado real.
   */
  protected async relocate(cardId: string, targetId: string | null, index: number | null): Promise<void> {
    const before = this.stickers();
    const card = before.find((s) => s.id === cardId);
    if (!card || this.belongsTo(card, targetId)) return;
    const rest = before.filter((s) => s.id !== cardId);
    const targetList = rest.filter((s) => this.belongsTo(s, targetId));
    let at: number;
    if (targetList.length > 0) {
      const k = index === null ? targetList.length : Math.min(Math.max(index, 0), targetList.length);
      at = k < targetList.length ? rest.indexOf(targetList[k]) : rest.indexOf(targetList[targetList.length - 1]) + 1;
    } else if (targetId === null) {
      at = rest.length;
    } else {
      // Sección vacía: justo después del último cromo de la sección anterior que tenga cromos.
      at = 0;
      const sections = this.sections();
      for (let i = sections.findIndex((s) => s.id === targetId) - 1; i >= 0; i--) {
        const prev = rest.filter((s) => s.sectionId === sections[i].id);
        if (prev.length > 0) {
          at = rest.indexOf(prev[prev.length - 1]) + 1;
          break;
        }
      }
    }
    const next = [...rest];
    next.splice(at, 0, { ...card, sectionId: targetId });
    const renumbered = next.map((s, i) => ({ ...s, sortOrder: i + 1 }));
    const changed = renumbered.filter((s) => s.id !== cardId && before.find((b) => b.id === s.id)?.sortOrder !== s.sortOrder);
    this.stickers.set(renumbered);
    const r = await this.data.moveStickerToSection(cardId, targetId, changed.map((s) => ({ id: s.id, sortOrder: s.sortOrder })));
    if (!r.ok) {
      this.stickers.set(before); // vuelve a mostrarse donde estaba
      this.fail(`No se pudo mover el cromo: ${r.error}`);
      await this.load();
      return;
    }
    this.changed.emit();
  }

  /** Selector de cada fila: mueve el cromo al final de otra sección sin arrastrar. */
  protected moveStickerTo(st: AdminSticker, value: string): Promise<void> {
    if (!value) return Promise.resolve();
    return this.relocate(st.id, value === '__none' ? null : value, null);
  }

  /** Soltar un cromo sobre la cabecera de una sección (también plegada o vacía): lo añade al final. */
  protected async dropOnHeader(event: CdkDragDrop<Group>, g: Group): Promise<void> {
    const card = event.item.data as AdminSticker | undefined;
    if (card) await this.relocate(card.id, g.id, null);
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

  protected position(st: AdminSticker): number {
    return this.positions().get(st.id) ?? 0;
  }

  protected countOf(sectionId: string): number {
    return this.sectionCounts().get(sectionId) ?? 0;
  }

  /** Casilla de una fila: clic normal alterna; Shift + clic aplica el mismo estado a todo el bloque desde la última marcada. */
  protected pick(st: AdminSticker, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const order = this.groups().flatMap((g) => g.stickers.map((x) => x.id));
    let ids = [st.id];
    if ((event as MouseEvent).shiftKey && this.lastPicked) {
      const a = order.indexOf(this.lastPicked);
      const b = order.indexOf(st.id);
      if (a >= 0 && b >= 0) ids = order.slice(Math.min(a, b), Math.max(a, b) + 1);
    }
    this.selected.update((set) => {
      const next = new Set(set);
      for (const id of ids) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
    this.lastPicked = st.id;
  }

  /** Selecciona por posición los cromos del rango que pasan el filtro actual. */
  protected selectRange(): void {
    const from = Math.trunc(Number(this.rangeFrom()));
    const to = Math.trunc(Number(this.rangeTo()));
    if (!this.rangeFrom() || !this.rangeTo() || !Number.isFinite(from) || !Number.isFinite(to) || from < 1 || to < from) {
      return this.fail('Rango no válido: indica «Desde #» y «Hasta #» (Hasta ≥ Desde).');
    }
    const visible = new Set(this.visible().map((s) => s.id));
    const ids = this.stickers().slice(from - 1, to).map((s) => s.id).filter((id) => visible.has(id));
    this.selected.update((set) => new Set([...set, ...ids]));
    this.ok(`${ids.length} cromos del rango #${from}–#${to} seleccionados${ids.length < to - from + 1 ? ' (los demás no pasan el filtro actual)' : ''}.`);
  }

  protected selectVisible(): void {
    const ids = this.visible().map((s) => s.id);
    this.selected.update((set) => new Set([...set, ...ids]));
    this.ok(`${ids.length} cromos seleccionados.`);
  }

  /** Asigna la sección elegida (o una nueva escrita al vuelo) a la selección, en lotes. */
  protected async assignSection(): Promise<void> {
    const ids = [...this.selected()];
    const choice = this.bulkSection();
    if (ids.length === 0 || choice === '__pick') return;
    this.busy.set(true);
    try {
      let target: AdminSection | null = null;
      if (choice === '__new') {
        const title = this.bulkNew().trim();
        if (!title) return this.fail('Escribe el nombre de la nueva sección.');
        target = this.sections().find((s) => normalize(s.title) === normalize(title)) ?? null;
        if (!target) {
          const order = this.sections().reduce((m, s) => Math.max(m, s.sortOrder), 0) + 1;
          const created = await this.data.addSection(this.albumId(), title, order);
          if (!created.ok) return this.fail(created.error);
          target = created.value;
          const added = created.value;
          this.sections.update((l) => [...l, added]);
        }
      } else if (choice !== '__none') {
        target = this.sections().find((s) => s.id === choice) ?? null;
        if (!target) return this.fail('La sección elegida ya no existe.');
      }
      const sectionId = target?.id ?? null;
      const r = await this.data.moveStickers(ids, sectionId);
      if (!r.ok) return this.fail(r.error);
      const moved = new Set(ids);
      this.stickers.update((l) => l.map((s) => (moved.has(s.id) ? { ...s, sectionId } : s)));
      this.selected.set(this.emptySet);
      this.lastPicked = null;
      if (choice === '__new' && target) {
        this.bulkSection.set(target.id);
        this.bulkNew.set('');
      }
      this.ok(`${ids.length} cromos asignados a «${target?.title ?? 'Sin sección'}».`);
      this.changed.emit();
    } finally {
      this.busy.set(false);
    }
  }

  protected async assignVariant(): Promise<void> {
    const ids = [...this.selected()];
    const variant = this.bulkVariant();
    if (ids.length === 0 || variant === '__pick') return;
    this.busy.set(true);
    const r = await this.data.setStickersVariant(ids, variant);
    this.busy.set(false);
    if (!r.ok) return this.fail(r.error);
    const changedIds = new Set(ids);
    this.stickers.update((l) => l.map((s) => (changedIds.has(s.id) ? { ...s, variant } : s)));
    this.selected.set(this.emptySet);
    this.lastPicked = null;
    this.ok(`${ids.length} cromos marcados como «${variant}».`);
  }

  /* ---- IA: detectar secciones ---- */

  /**
   * Clasifica los cromos sin sección (o todos) en lotes de 120 para no superar el límite de tiempo de la función.
   * Cada lote recibe las secciones ya detectadas para reutilizar nombres. Si un lote falla se conserva lo obtenido.
   */
  protected async detectSections(): Promise<void> {
    const pending = this.stickers().filter((s) => this.isUnsectioned(s));
    const list = pending.length > 0 ? pending : this.stickers();
    const batches = Math.ceil(list.length / CHUNK_SIZE);
    const sections: string[] = [];
    const known = new Set<string>();
    const assignments: AiPreview['assignments'][number][] = [];
    let unassigned = 0;
    let failure = '';

    this.aiBusy.set(true);
    this.aiPreview.set(null);
    this.message.set('');
    for (let b = 0; b < batches; b++) {
      this.aiProgress.set(`Clasificando cromos con IA (lote ${b + 1}/${batches})…`);
      const chunk = list.slice(b * CHUNK_SIZE, (b + 1) * CHUNK_SIZE);
      const r = await this.data.callAlbumFunction<AiPreview>({
        action: 'classify_sections',
        albumTitle: this.albumTitle(),
        existingSections: [...new Set([...this.sections().map((s) => s.title), ...sections])],
        stickers: chunk.map((s) => ({ id: s.id, code: s.code, name: s.name }))
      });
      if (!r.ok) {
        failure = `El lote ${b + 1} de ${batches} falló: ${r.error}`;
        break;
      }
      for (const t of r.value.sections ?? []) {
        if (!known.has(normalize(t))) {
          known.add(normalize(t));
          sections.push(t);
        }
      }
      assignments.push(...(r.value.assignments ?? []));
      unassigned += r.value.unassigned ?? 0;
    }
    this.aiBusy.set(false);
    this.aiProgress.set('');

    if (assignments.length === 0) {
      return this.fail(failure || 'La IA no pudo deducir secciones con los nombres disponibles. Asígnalas a mano con la selección masiva.');
    }
    this.aiPreview.set({ sections, assignments, unassigned });
    if (failure) this.fail(`${failure}. Se conserva la propuesta de los lotes anteriores (${assignments.length} cromos): puedes aplicarla y volver a pulsar el botón para clasificar el resto.`);
  }

  protected async applyAi(): Promise<void> {
    const p = this.aiPreview();
    if (!p) return;
    this.busy.set(true);
    try {
      const byKey = new Map(this.sections().map((s) => [normalize(s.title), s] as const));
      let order = this.sections().reduce((m, s) => Math.max(m, s.sortOrder), 0);
      for (const title of p.sections) {
        const key = normalize(title);
        if (byKey.has(key)) continue;
        const created = await this.data.addSection(this.albumId(), title, ++order);
        if (!created.ok) return this.fail(created.error);
        const sec = created.value;
        byKey.set(key, sec);
        this.sections.update((l) => [...l, sec]);
      }
      const current = new Map(this.stickers().map((s) => [s.id, s] as const));
      const bySection = new Map<string, string[]>();
      const byVariant = new Map<string, string[]>();
      for (const a of p.assignments) {
        const st = current.get(a.id);
        if (!st) continue;
        const sec = a.section ? byKey.get(normalize(a.section)) : undefined;
        if (sec) bySection.set(sec.id, [...(bySection.get(sec.id) ?? []), st.id]);
        if (a.variant && a.variant !== 'normal' && st.variant === 'normal') byVariant.set(a.variant, [...(byVariant.get(a.variant) ?? []), st.id]);
      }
      const sectionOf = new Map<string, string>();
      for (const [secId, ids] of bySection) {
        const r = await this.data.moveStickers(ids, secId);
        if (!r.ok) return this.fail(r.error);
        for (const id of ids) sectionOf.set(id, secId);
      }
      const variantOf = new Map<string, string>();
      for (const [variant, ids] of byVariant) {
        const r = await this.data.setStickersVariant(ids, variant);
        if (!r.ok) return this.fail(r.error);
        for (const id of ids) variantOf.set(id, variant);
      }
      this.stickers.update((l) => l.map((s) => ({ ...s, sectionId: sectionOf.get(s.id) ?? s.sectionId, variant: variantOf.get(s.id) ?? s.variant })));
      this.aiPreview.set(null);
      this.ok(`Propuesta aplicada: ${sectionOf.size} cromos asignados a sección y ${variantOf.size} con rareza.`);
      this.changed.emit();
    } finally {
      this.busy.set(false);
    }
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
