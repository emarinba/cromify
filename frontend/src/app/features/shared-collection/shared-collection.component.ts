import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Meta } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { distinctUntilChanged, map } from 'rxjs';
import { AuthSessionService } from '../../core/auth/auth-session.service';
import { AppFooterComponent } from '../../shared/ui/app-footer.component';
import { BrandLogoComponent } from '../../shared/ui/brand-logo/brand-logo.component';
import { CoverComponent } from '../../shared/ui/cover/cover.component';
import { albumCategories, collectionKinds } from '../catalog/albums';
import { CatalogStore } from '../catalog/catalog-store';
import { StickerFaceComponent } from '../catalog/sticker-face.component';
import { ListExportModalComponent } from '../catalog/list-export-modal.component';
import { CheckNumbersModalComponent } from './check-numbers-modal.component';
import { CollectionStore } from '../catalog/collection-store';
import { AlbumContent, Section, Sticker, childSections, childStickers, stickerIdsInSubtree } from '../catalog/stickers';
import { rememberReturnUrl } from '../../core/auth/return-url';
import { MatchGroup, MatchesSummaryModalComponent } from './matches-summary-modal.component';
import { SharedCollection, SharedCollectionService } from './shared-collection.service';

type ViewKey = 'all' | 'missing' | 'owned' | 'duplicates' | 'obtained';
type CardState = 'missing' | 'owned' | 'obtained';
type LoadState = 'loading' | 'ready' | 'unavailable' | 'error';
type Badge = 'owned' | 'dup' | 'missing' | 'traded';

interface Group {
  readonly id: string;
  readonly title: string;
  readonly depth: number;
  readonly stickers: readonly Sticker[];
}

interface SectionOption {
  readonly id: string;
  readonly label: string;
}

/** Tiempo máximo de espera de la carga antes de mostrar el error. */
const LOAD_TIMEOUT_MS = 15000;

class TimeoutError extends Error {}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TimeoutError()), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const labelOf = (list: readonly { readonly id: string; readonly label: string }[], id: string): string => list.find((i) => i.id === id)?.label ?? id;

/**
 * Vista pública de solo lectura de una colección compartida (`/c/:code`).
 * Aislada: no usa la barra privada ni accede a otras colecciones del propietario, y no modifica ningún estado.
 */
@Component({
  selector: 'app-shared-collection',
  standalone: true,
  imports: [AppFooterComponent, RouterLink, NgTemplateOutlet, BrandLogoComponent, CoverComponent, StickerFaceComponent, ListExportModalComponent, CheckNumbersModalComponent, MatchesSummaryModalComponent],
  template: `
    <header class="topbar">
      <a class="brand" routerLink="/" aria-label="Kromly, ir al inicio"><app-brand-logo size="md" /></a>
      <nav class="bar-actions" aria-label="Acceso">
        @if (auth.isAuthenticated()) {
          <a class="kr-btn kr-btn--secondary" routerLink="/colecciones">Mis colecciones</a>
        } @else {
          <a class="kr-btn kr-btn--secondary" routerLink="/entrar" [queryParams]="authQuery('login')" (click)="rememberReturn()">Entrar</a>
          <a class="kr-btn kr-btn--primary" routerLink="/entrar" [queryParams]="authQuery('registro')" (click)="rememberReturn()">Crear cuenta</a>
        }
      </nav>
    </header>

    <main id="main-content" tabindex="-1" class="page">
      @switch (state()) {
        @case ('loading') {
          <p class="status" role="status">Cargando la colección…</p>
          <p class="step" aria-hidden="true">Paso: {{ step() }}</p>
        }
        @case ('error') {
          <div class="none" role="alert">
            <h1>No hemos podido cargar la colección</h1>
            <p>{{ errorText() }}</p>
            <button type="button" class="kr-btn kr-btn--secondary" (click)="reload()">Reintentar</button>
          </div>
        }
        @case ('unavailable') {
          <div class="none">
            <h1>Este enlace no está disponible o ha dejado de compartirse</h1>
            <p>Pídele a quien te lo envió que vuelva a compartirlo, o descubre Kromly y crea tu propia colección.</p>
            <a class="kr-btn kr-btn--primary" routerLink="/">Ir a Kromly</a>
          </div>
        }
        @default {
          @if (shared(); as data) {
            <section aria-labelledby="shared-heading">
              <p class="readonly-banner" role="note">
                Colección compartida · solo lectura.
                @if (auth.isAuthenticated()) {
                  <a class="kr-link" routerLink="/albums/{{ data.album.id }}/collection">{{ hasAlbum() ? 'Gestionar mi propia colección' : 'Añadir este álbum a mis colecciones' }}</a>
                } @else {
                  <a class="kr-link" routerLink="/entrar" [queryParams]="authQuery('registro')" (click)="rememberReturn()">Regístrate</a> o
                  <a class="kr-link" routerLink="/entrar" [queryParams]="authQuery('login')" (click)="rememberReturn()">identifícate en Kromly</a>
                  para gestionar la tuya.
                }
              </p>

              <header class="head">
                <div class="cover-box">
                  <app-cover [title]="data.album.title" [coverUrl]="data.album.coverUrl" [priority]="true" />
                </div>
                <div class="head-main">
                  <div class="title-row">
                    <div class="title-text">
                      <h1 id="shared-heading">{{ data.album.title }}</h1>
                      <p class="subtitle">{{ caption() }}</p>
                      @if (data.album.description) {
                        <p class="subtitle desc">{{ data.album.description }}</p>
                      }
                    </div>
                  </div>
                  <div class="stats" role="group" aria-label="Resumen de progreso">
                    <div class="progress">
                      <div class="bar" role="progressbar" aria-label="Progreso de la colección" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="percent()">
                        <span class="fill" [style.width.%]="percent()"></span>
                      </div>
                      <span class="pct">{{ percent() }}%</span>
                    </div>
                    <ul class="legend">
                      <li><span class="dot have" aria-hidden="true"></span><strong>{{ counts().owned }}</strong> tiene</li>
                      <li><span class="dot miss" aria-hidden="true"></span><strong>{{ counts().missing }}</strong> faltan</li>
                      <li><span class="dot dup" aria-hidden="true"></span><strong>{{ counts().duplicates }}</strong> repes</li>
                      <li><span class="dot swap" aria-hidden="true"></span><strong>{{ counts().obtained }}</strong> cambiados</li>
                    </ul>
                  </div>
                </div>
              </header>

              <div class="tabs" role="group" aria-label="Vista del álbum">
                <button type="button" class="tab" [attr.aria-pressed]="true">Colección</button>
                <button type="button" class="tab" aria-haspopup="dialog" (click)="listModal.set(true)">Listas</button>
                <button type="button" class="tab" aria-haspopup="dialog" (click)="checkOpen.set(true)">Comprobar números</button>
              </div>

              <div class="toolbar">
                <div class="search-row">
                  <label class="field search">
                    <span class="kr-visually-hidden">Buscar por número o nombre</span>
                    <input type="search" autocomplete="off" placeholder="Buscar #145 o nombre..." [value]="query()" (input)="query.set($any($event.target).value)" />
                    @if (query()) {
                      <button type="button" class="clear-search" aria-label="Borrar búsqueda" (click)="query.set('')"><span aria-hidden="true">✕</span></button>
                    }
                  </label>
                  <label class="order">
                    <span class="kr-visually-hidden">Ordenar</span>
                    <svg class="order-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7 4v16" /><path d="m3 16 4 4 4-4" /><path d="M17 20V4" /><path d="m13 8 4-4 4 4" /></svg>
                    <select [value]="order()" (change)="order.set($any($event.target).value)">
                      <option value="asc">Orden del álbum</option>
                      <option value="desc">Orden inverso</option>
                    </select>
                  </label>
                </div>

                @if (sectionOptions().length > 0) {
                  <label class="field">
                    <span class="kr-visually-hidden">Sección</span>
                    <select aria-label="Sección" (change)="section.set($any($event.target).value)">
                      <option value="" [selected]="section() === ''">Todas las secciones</option>
                      @for (option of sectionOptions(); track option.id) {
                        <option [value]="option.id" [selected]="section() === option.id">{{ option.label }}</option>
                      }
                    </select>
                  </label>
                }

                <div class="filter-strip">
                  <div class="views" role="group" aria-label="Filtrar cromos">
                    @for (option of views; track option.id) {
                      <button type="button" class="view" [attr.aria-pressed]="view() === option.id" (click)="view.set(option.id)">
                        {{ option.label }}@if (option.id !== 'all') { ({{ viewCount(option.id) }}) }
                      </button>
                    }
                  </div>
                </div>
              </div>

              @if (matches(); as m) {
                <section class="match" [class.match--yes]="m.wantCount + m.giveCount > 0" [class.match--no]="m.wantCount + m.giveCount === 0" aria-labelledby="match-title">
                  <div class="match-body">
                    <h2 id="match-title">Coincidencias contigo</h2>
                    @if (m.wantCount + m.giveCount === 0) {
                      <p class="match-text">Por ahora no hay coincidencias: nadie tiene repes que le falten al otro.</p>
                    } @else {
                      <p class="match-text">
                        <strong>{{ m.wantCount }}</strong> que te faltan tiene repes ·
                        <strong>{{ m.giveCount }}</strong> que le faltan tienes repes
                      </p>
                    }
                  </div>
                  @if (m.wantCount + m.giveCount > 0) {
                    <button type="button" class="match-btn" aria-haspopup="dialog" (click)="summaryOpen.set(true)">Ver resumen</button>
                  }
                </section>
              }

              <div class="results-row">
                <p class="results" role="status" aria-live="polite">{{ shownCount() === 1 ? '1 cromo' : shownCount() + ' cromos' }}</p>
                @if (content().sections.length > 0 && groups().length > 0) {
                  <div class="expand-links" role="group" aria-label="Secciones">
                    <button type="button" class="exp-btn" (click)="expandAll()">
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6" /></svg>
                      Expandir todo
                    </button>
                    <button type="button" class="exp-btn" (click)="collapseAll()">
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 15 6-6 6 6" /></svg>
                      Contraer todo
                    </button>
                  </div>
                }
              </div>

              @if (groups().length === 0) {
                <p class="none-inline">Ningún cromo coincide con los filtros.</p>
              } @else {
                @for (group of groups(); track group.id) {
                  @if (group.id === rootId) {
                    @if (content().sections.length > 0) {
                      <h3 class="root-title">Cromos generales</h3>
                    }
                    <ng-container [ngTemplateOutlet]="grid" [ngTemplateOutletContext]="{ stickers: group.stickers }" />
                  } @else {
                    <section class="acc" [attr.data-section]="group.id" [style.--depth]="group.depth > 0 ? group.depth - 1 : 0">
                      <h3 class="acc-head">
                        <button
                          type="button"
                          class="acc-button"
                          [attr.aria-expanded]="isOpen(group.id)"
                          [attr.aria-controls]="'panel-' + group.id"
                          (click)="toggleGroup(group.id)"
                        >
                          <span class="chevron" aria-hidden="true">{{ isOpen(group.id) ? '▾' : '▸' }}</span>
                          <span class="acc-title">{{ group.title }}</span>
                          <span class="acc-progress">{{ group.stickers.length }} {{ group.stickers.length === 1 ? 'cromo' : 'cromos' }}</span>
                        </button>
                      </h3>
                      @if (isOpen(group.id)) {
                        <div class="acc-body" [id]="'panel-' + group.id">
                          <ng-container [ngTemplateOutlet]="grid" [ngTemplateOutletContext]="{ stickers: group.stickers }" />
                        </div>
                      }
                    </section>
                  }
                }

                <ng-template #grid let-stickers="stickers">
                  <ul class="grid">
                    @for (sticker of stickers; track sticker.id) {
                      <li>
                        <app-sticker-face
                          [sticker]="sticker"
                          [state]="stateOf(sticker.id)"
                          [interactive]="false"
                          [dimmed]="stateOf(sticker.id) !== 'owned'"
                          [extras]="extraOf(sticker.id)"
                        />
                        <span class="tag tag--{{ badgeOf(sticker.id) }}">{{ badgeText(sticker.id) }}</span>
                      </li>
                    }
                  </ul>
                </ng-template>
              }

              @if (!auth.isAuthenticated()) {
                <aside class="cta" aria-label="Crea tu colección">
                  <p>¿Coleccionas tú también? Lleva tus faltas y repes en Kromly.</p>
                  <a class="kr-btn kr-btn--primary" routerLink="/entrar" [queryParams]="authQuery('registro')" (click)="rememberReturn()">Regístrate o identifícate en Kromly</a>
                </aside>
              }
            </section>
          }
        }
      }
    </main>
    <app-footer />

    @if (shared(); as data) {
      @if (listModal()) {
        <app-list-export-modal
          [albumTitle]="data.album.title"
          [content]="content()"
          [ownedIds]="data.ownedIds"
          [obtainedIds]="data.obtainedIds"
          [extras]="data.extras"
          [initialList]="'missing'"
          (closed)="listModal.set(false)"
        />
      }
      @if (summaryOpen()) {
        @if (matches(); as m) {
          <app-matches-summary-modal [albumTitle]="data.album.title" [want]="m.want" [give]="m.give" (closed)="summaryOpen.set(false)" />
        }
      }
      @if (checkOpen()) {
        <app-check-numbers-modal
          [albumTitle]="data.album.title"
          [content]="content()"
          [ownedIds]="data.ownedIds"
          [obtainedIds]="data.obtainedIds"
          [extras]="data.extras"
          (closed)="checkOpen.set(false)"
        />
      }
    }

    @if (showTop()) {
      <button type="button" class="to-top" aria-label="Volver arriba" (click)="scrollTop()"><span aria-hidden="true">↑</span></button>
    }
  `,
  styles: [
    `
      :host { display: block; min-height: 100vh; }
      .topbar { display: flex; align-items: center; justify-content: space-between; gap: var(--kr-space-3); padding: var(--kr-space-3) var(--kr-page-margin); background: var(--kr-surface); border-block-end: 1px solid var(--kr-line); }
      .brand { display: inline-flex; align-items: center; text-decoration: none; }
      .bar-actions { display: flex; gap: var(--kr-space-2); }
      .page { max-width: 72.5rem; margin-inline: auto; padding: var(--kr-space-5) var(--kr-page-margin) var(--kr-space-8); }
      .page:focus { outline: none; }
      .step { margin: 0; font-size: 0.6875rem; text-align: center; color: var(--kr-muted); }
      .status { padding: var(--kr-space-8) 0; text-align: center; color: var(--kr-muted); }
      .none { display: flex; flex-direction: column; align-items: center; gap: var(--kr-space-3); max-width: 34rem; margin: var(--kr-space-8) auto; padding: var(--kr-space-6); text-align: center; background: var(--kr-surface); border-radius: var(--kr-radius-lg); }
      .none h1 { margin: 0; font-size: 1.375rem; }
      .none p { margin: 0; color: var(--kr-muted); }
      .readonly-banner { margin: 0 0 var(--kr-space-4); padding: var(--kr-space-3) var(--kr-space-4); font-size: 0.9375rem; color: var(--kr-blue-700); background: var(--kr-blue-100); border: 1px solid #c3d3f7; border-radius: var(--kr-radius-md); }
      .readonly-banner .kr-link { display: inline; min-height: 0; font-weight: 600; text-decoration: underline; }
      .head { display: flex; align-items: flex-start; width: 100%; gap: 0.75rem; margin-block-end: 0.75rem; --owned: #0b6b3a; --missing: #c5221f; }
      .cover-box { flex: 0 0 auto; flex-shrink: 0; width: 6.5rem; }
      .head-main { display: flex; flex: 1; flex-direction: column; gap: 0.25rem; min-width: 0; }
      .head h1 { margin: 0; font-size: 1.25rem; line-height: 1.3; overflow-wrap: anywhere; }
      .subtitle { margin: 0; font-size: 0.8125rem; color: var(--kr-muted, #51607d); }
      .title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.5rem; }
      .title-text { min-width: 0; }
      .stats { display: flex; flex-direction: column; gap: 0.375rem; margin-block-start: 0.25rem; }
      .progress { display: flex; align-items: center; gap: 0.5rem; }
      .progress .bar { flex: 1; max-width: 22rem; }
      .pct { font-size: 0.8125rem; font-weight: 600; font-variant-numeric: tabular-nums; }
      .legend { display: flex; flex-wrap: wrap; gap: 0.125rem 0.75rem; margin: 0; padding: 0; font-size: 0.8125rem; color: var(--kr-muted, #51607d); list-style: none; }
      .legend li { display: inline-flex; align-items: center; gap: 0.25rem; white-space: nowrap; }
      .legend strong { color: var(--kr-ink, #0f1b33); font-variant-numeric: tabular-nums; }
      .dot { width: 0.5rem; height: 0.5rem; border-radius: 50%; }
      .dot.have { background: var(--owned); }
      .dot.miss { background: var(--missing); }
      .dot.dup { background: #1d4ed8; }
      .dot.swap { background: #ea580c; }
      .bar { height: 0.5rem; overflow: hidden; background: #e8eaed; border-radius: 0.25rem; }
      .fill { display: block; height: 100%; background: var(--owned); }
      .tabs { display: flex; gap: 0.25rem; margin-block: 0.5rem 0.75rem; padding: 0.25rem; background: #e7eaf2; border-radius: 0.875rem; }
      .tab { flex: 1 1 0; min-height: 2.5rem; padding: 0 0.5rem; font: inherit; font-size: 0.9375rem; color: var(--kr-ink, #0f1b33); cursor: pointer; touch-action: manipulation; background: none; border: 0; border-radius: 0.625rem; }
      .tab[aria-pressed='true'] { font-weight: 600; color: #1740b8; background: #fff; box-shadow: 0 1px 3px rgba(15, 27, 51, 0.15); }
      .toolbar { display: grid; grid-template-columns: minmax(0, 1fr); min-width: 0; max-width: 100%; gap: 0.75rem; margin-block-start: 1rem; }
      .search-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 0.5rem; }
      .field { display: flex; flex-direction: column; gap: 0.25rem; font-weight: 600; }
      .field input, .field select { box-sizing: border-box; width: 100%; min-height: 2.75rem; padding: 0 0.75rem; font: inherit; font-weight: 400; color: #202124; background: #fff; border: 1px solid #5f6368; border-radius: 0.375rem; }
      .search { position: relative; }
      .search input { padding-inline-end: 2.75rem; }
      .clear-search { position: absolute; inset-block-end: 0; inset-inline-end: 0; width: 2.75rem; height: 2.75rem; font: inherit; color: #5f6368; cursor: pointer; background: none; border: 0; }
      .order { position: relative; display: flex; align-items: center; }
      .order-icon { position: absolute; inset-inline-start: 0.625rem; color: var(--kr-blue-700, #1740b8); pointer-events: none; }
      .order select { width: 100%; min-height: 2.75rem; padding: 0 0.625rem 0 2.125rem; font: inherit; font-size: 0.875rem; color: #202124; background: #fff; border: 1px solid #5f6368; border-radius: 0.375rem; }
      @media (max-width: 29rem) {
        .order select { width: 2.75rem; padding: 0; color: transparent; appearance: none; -webkit-appearance: none; }
        .order select option { color: #202124; }
      }
      .filter-strip { display: contents; }
      .views { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
      .view { min-height: 2.75rem; padding: 0 1rem; font: inherit; color: #202124; cursor: pointer; touch-action: manipulation; background: #fff; border: 1px solid #5f6368; border-radius: 999px; }
      .view[aria-pressed='true'] { font-weight: 700; color: #fff; background: #1a3d7c; border-color: #1a3d7c; }
      .results-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.25rem 1rem; margin-block: 1rem 0.75rem; }
      .results { margin: 0; color: #3c4043; }
      .match { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--kr-space-2); margin-block-start: 0.75rem; padding: var(--kr-space-3) var(--kr-space-4); border: 1px solid; border-radius: var(--kr-radius-md); }
      .match--yes { color: #14532d; background: #dcfce7; border-color: #4ade80; }
      .match--no { color: #7f1d1d; background: #fee2e2; border-color: #f87171; }
      .match-body { flex: 1 1 14rem; min-width: 0; }
      .match h2 { margin: 0; font-size: 1rem; }
      .match-text { margin: 0.125rem 0 0; font-size: 0.9375rem; }
      .match-btn { min-height: 2.5rem; padding: 0 var(--kr-space-4); font: inherit; font-size: 0.875rem; font-weight: 700; color: #fff; cursor: pointer; background: #166534; border: 1px solid #14532d; border-radius: 999px; }
      .match-btn:hover { background: #14532d; }
      .none-inline { padding: var(--kr-space-6); text-align: center; color: var(--kr-muted); background: var(--kr-surface); border-radius: var(--kr-radius-lg); }
      .match { margin-block-end: var(--kr-space-4); padding: var(--kr-space-3) var(--kr-space-4); background: var(--kr-surface); border: 1px solid var(--kr-line); border-inline-start: 4px solid var(--kr-orange-500, #f97316); border-radius: var(--kr-radius-md); }
      .match h2 { margin: 0; font-size: 1rem; }
      .match-text { margin: var(--kr-space-1) 0 0; font-size: 0.9375rem; }
      .expand-links { display: flex; align-items: center; gap: 0.5rem; margin-block-end: var(--kr-space-3); }
      .exp-btn { display: inline-flex; align-items: center; gap: 0.25rem; min-height: 2.5rem; padding: 0 0.75rem 0 0.5rem; font: inherit; font-size: 0.875rem; font-weight: 600; color: var(--kr-blue-700, #1740b8); white-space: nowrap; cursor: pointer; touch-action: manipulation; background: #fff; border: 1px solid #9fb1d6; border-radius: 999px; }
      .exp-btn:hover { background: var(--kr-blue-100, #e7eefd); border-color: var(--kr-blue-600, #1d4fd7); }
      @media (max-width: 29rem) {
        .expand-links { flex: 1 1 100%; }
        .exp-btn { flex: 1 1 0; justify-content: center; }
      }
      .root-title { margin: 1rem 0 0; font-size: 1.0625rem; }
      .acc { margin-block: 0.5rem; margin-inline-start: calc(var(--depth, 0) * 0.5rem); border: 1px solid #bdc1c6; border-radius: 0.5rem; }
      .acc-head { margin: 0; font-size: 1rem; }
      .acc-button { display: grid; grid-template-columns: 1.5rem 1fr; gap: 0.125rem 0.25rem; align-items: center; width: 100%; min-height: 2.75rem; padding: 0.5rem 0.75rem; font: inherit; text-align: start; color: #202124; cursor: pointer; touch-action: manipulation; background: #f8f9fa; border: 0; border-radius: 0.5rem; }
      .acc-button[aria-expanded='true'] { border-end-start-radius: 0; border-end-end-radius: 0; border-block-end: 1px solid #bdc1c6; }
      .acc-title { font-weight: 700; overflow-wrap: anywhere; }
      .acc-progress { grid-column: 2; font-size: 0.875rem; color: #3c4043; }
      .acc-body { padding: 0.5rem; }
      @media (min-width: 40rem) {
        .acc-button { grid-template-columns: 1.5rem auto 1fr; }
        .acc-progress { grid-column: auto; text-align: end; }
      }
      .grid > li { position: relative; }
      /* Insignia de estado dentro de la tarjeta, en la esquina superior derecha (el número y el nombre quedan libres). */
      .tag { position: absolute; z-index: 2; inset-block-start: 0.375rem; inset-inline-end: 0.375rem; max-width: calc(100% - 0.75rem); padding: 0.125rem 0.5rem; font-size: 0.6875rem; font-weight: 700; line-height: 1.35; white-space: nowrap; pointer-events: none; border: 1px solid rgba(255, 255, 255, 0.85); border-radius: var(--kr-radius-full); box-shadow: 0 1px 3px rgba(0, 0, 0, 0.45); }
      .tag--owned { color: #f0fdf4; background: #166534; }
      .tag--missing { color: #fef2f2; background: #991b1b; }
      .tag--traded { color: #fff7ed; background: #c2410c; }
      .tag--dup { color: #eff6ff; background: #1e3a8a; }
      .to-top { position: fixed; inset-inline-end: 1rem; bottom: calc(1rem + env(safe-area-inset-bottom)); z-index: 20; width: 2.75rem; height: 2.75rem; font: inherit; font-size: 1.25rem; color: #fff; cursor: pointer; background: var(--kr-blue-600, #1d4fd7); border: 0; border-radius: 50%; box-shadow: 0 4px 12px rgba(15, 27, 51, 0.3); }
      .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; margin: 0; padding: 0; list-style: none; }
      .grid > li { min-width: 0; }
      .cta { display: flex; flex-direction: column; align-items: center; gap: var(--kr-space-3); margin-block-start: var(--kr-space-8); padding: var(--kr-space-5); text-align: center; background: var(--kr-surface); border: 1px solid var(--kr-line); border-radius: var(--kr-radius-lg); }
      .cta p { margin: 0; }
      /* Móvil: todos los filtros en una única fila deslizable, sin barra visible (igual que la colección). */
      @media (max-width: 47.99rem) {
        .filter-strip {
          display: flex;
          flex-direction: row;
          flex-wrap: nowrap;
          align-items: center;
          gap: 0.375rem;
          width: 100%;
          max-width: 100%;
          min-width: 0;
          overflow-x: auto;
          overflow-y: hidden;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
          -ms-overflow-style: none;
          padding-inline-end: 1.5rem;
          -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 2rem), transparent);
          mask-image: linear-gradient(to right, #000 calc(100% - 2rem), transparent);
        }
        .filter-strip::-webkit-scrollbar { display: none; }
        .filter-strip > .views { display: contents; }
        .filter-strip .view { flex: 0 0 auto; min-height: 2.25rem; padding: 0.3125rem 0.625rem; font-size: 0.75rem; white-space: nowrap; }
      }
      @media (min-width: 48rem) {
        .topbar { padding-inline: var(--kr-space-8); }
        .cover-box { width: 8.75rem; }
        .head { gap: 1.25rem; }
        .head h1 { font-size: 1.75rem; }
        .tabs { display: inline-flex; }
        .tab { flex: none; min-width: 8rem; }
        .grid { grid-template-columns: repeat(auto-fill, minmax(11.5rem, 1fr)); gap: 1rem; }
      }
    `
  ]
})
export class SharedCollectionComponent {
  protected readonly auth = inject(AuthSessionService);
  private readonly service = inject(SharedCollectionService);
  private readonly catalog = inject(CatalogStore);
  private readonly meta = inject(Meta);
  private readonly mine = inject(CollectionStore);

  private readonly code = toSignal(inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('code') ?? '')), { initialValue: '' });

  protected readonly rootId = '__root';

  protected readonly views: readonly { id: ViewKey; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'missing', label: 'Me faltan' },
    { id: 'duplicates', label: 'Repetidos' },
    { id: 'owned', label: 'Tengo' },
    { id: 'obtained', label: 'Cambiados' }
  ];

  protected readonly state = signal<LoadState>('loading');
  /** Paso interno de la carga (diagnóstico visible mientras se muestra «Cargando»). */
  protected readonly step = signal('inicio');
  protected readonly errorText = signal('');
  protected readonly shared = signal<SharedCollection | null>(null);
  protected readonly view = signal<ViewKey>('all');
  protected readonly query = signal('');
  protected readonly section = signal('');
  protected readonly listModal = signal(false);
  protected readonly checkOpen = signal(false);
  protected readonly showTop = signal(false);
  protected readonly summaryOpen = signal(false);
  protected readonly order = signal<'asc' | 'desc'>('asc');
  private readonly collapsed = signal<ReadonlySet<string>>(new Set());

  protected readonly content = computed<AlbumContent>(() => {
    const data = this.shared();
    return data ? this.catalog.contentFor(data.album.id) : { sections: [], stickers: [] };
  });

  protected readonly caption = computed(() => {
    const album = this.shared()?.album;
    if (!album) return '';
    return [labelOf(albumCategories, album.category), labelOf(collectionKinds, album.kind), album.publisher, album.seasonYear]
      .filter((part): part is string => !!part)
      .join(' · ');
  });

  protected readonly counts = computed(() => {
    const data = this.shared();
    const stickers = this.content().stickers;
    let owned = 0;
    let duplicates = 0;
    let obtained = 0;
    if (data) {
      for (const s of stickers) {
        if (data.ownedIds.has(s.id)) owned++;
        else if (data.obtainedIds.has(s.id)) obtained++;
        if ((data.extras.get(s.id) ?? 0) > 0) duplicates++;
      }
    }
    return { owned, missing: stickers.length - owned - obtained, duplicates, obtained };
  });

  protected readonly percent = computed(() => {
    const total = this.content().stickers.length;
    return total === 0 ? 0 : Math.round((this.counts().owned / total) * 100);
  });

  protected readonly sectionOptions = computed<readonly SectionOption[]>(() => {
    const content = this.content();
    const out: SectionOption[] = [];
    const walk = (parent: string | null, depth: number): void => {
      for (const sec of childSections(content, parent)) {
        out.push({ id: sec.id, label: `${'— '.repeat(depth)}${sec.title}` });
        walk(sec.id, depth + 1);
      }
    };
    walk(null, 0);
    return out;
  });

  protected readonly groups = computed<readonly Group[]>(() => {
    const content = this.content();
    const term = normalize(this.query()).replace(/^#/, '');
    const selected = this.section();
    const allowed = selected ? new Set(stickerIdsInSubtree(content, selected)) : null;
    const keep = (s: Sticker): boolean =>
      (!allowed || allowed.has(s.id)) &&
      this.matchesView(s.id) &&
      (!term || normalize(s.visibleCode ?? '').includes(term) || normalize(s.title).includes(term));

    const out: Group[] = [];
    const push = (id: string, title: string, depth: number, stickers: readonly Sticker[]): void => {
      const kept = stickers.filter(keep);
      if (kept.length > 0) out.push({ id, title, depth, stickers: kept });
    };
    const walk = (parent: Section | null, depth: number): void => {
      const parentId = parent?.id ?? null;
      const title = parent ? parent.title : content.sections.length > 0 ? 'General' : '';
      push(parentId ?? '__root', title, depth, childStickers(content, parentId));
      for (const child of childSections(content, parentId)) walk(child, depth + 1);
    };
    walk(null, 0);
    if (this.order() === 'asc') return out;
    return out.reverse().map((g) => ({ ...g, stickers: [...g.stickers].reverse() }));
  });

  protected readonly shownCount = computed(() => this.groups().reduce((sum, g) => sum + g.stickers.length, 0));

  /** El visitante tiene sesión y este mismo álbum en su colección (su estado se carga con la sesión). */
  protected readonly hasAlbum = computed(() => {
    const data = this.shared();
    return !!data && this.auth.isAuthenticated() && this.mine.addedAlbumIds().has(data.album.id);
  });

  /**
   * Cruce con la colección del visitante, solo si la tiene y ya terminó de cargar:
   * - want: el dueño del enlace repite y a ti te falta.
   * - give: al dueño le falta y tú repites.
   * «Me falta» = ni lo tengo ni está en un cambio pendiente.
   */
  protected readonly matches = computed(() => {
    const data = this.shared();
    if (!data || !this.hasAlbum() || this.mine.loading()) return null;
    const content = this.content();
    const myOwned = this.mine.ownedIds();
    const myObtained = this.mine.obtainedIds();
    const myExtras = this.mine.extras();
    const theirMissing = (id: string): boolean => !data.ownedIds.has(id) && !data.obtainedIds.has(id);
    const iMiss = (id: string): boolean => !myOwned.has(id) && !myObtained.has(id);
    const want = this.groupMatches(content, (s) => (data.extras.get(s.id) ?? 0) > 0 && iMiss(s.id));
    const give = this.groupMatches(content, (s) => theirMissing(s.id) && (myExtras.get(s.id) ?? 0) > 0);
    const count = (list: readonly MatchGroup[]): number => list.reduce((sum, g) => sum + g.items.length, 0);
    return { want, give, wantCount: count(want), giveCount: count(give) };
  });

  /** Cromos que cumplen la condición, agrupados por sección en el orden del álbum. */
  private groupMatches(content: AlbumContent, keep: (sticker: Sticker) => boolean): readonly MatchGroup[] {
    const out: MatchGroup[] = [];
    const walk = (parent: Section | null): void => {
      const parentId = parent?.id ?? null;
      const items = childStickers(content, parentId)
        .filter(keep)
        .map((s) => ({ code: s.visibleCode ?? s.title, name: s.visibleCode ? s.title : '' }));
      if (items.length > 0) out.push({ title: parent ? parent.title : content.sections.length > 0 ? 'General' : 'Cromos', items });
      for (const child of childSections(content, parentId)) walk(child);
    };
    walk(null);
    return out;
  }

  constructor() {
    const destroyRef = inject(DestroyRef);
    // Botón «volver arriba»: un único listener pasivo.
    afterNextRender(() => {
      const update = (): void => this.showTop.set(window.scrollY > 350);
      window.addEventListener('scroll', update, { passive: true });
      update();
      destroyRef.onDestroy(() => window.removeEventListener('scroll', update));
    });
    // Los enlaces compartidos no se indexan.
    this.meta.addTag({ name: 'robots', content: 'noindex, nofollow' });
    destroyRef.onDestroy(() => this.meta.removeTag("name='robots'"));
    // La carga depende solo del parámetro `:code` (sin efectos ni lecturas de otras señales).
    inject(ActivatedRoute)
      .paramMap.pipe(
        map((params) => params.get('code') ?? ''),
        distinctUntilChanged(),
        takeUntilDestroyed(destroyRef)
      )
      .subscribe((code) => void this.load(code));
  }

  /** Abierto salvo que se haya plegado; con una búsqueda activa siempre se muestra para no ocultar resultados. */
  protected isOpen(id: string): boolean {
    return this.query().trim() !== '' || !this.collapsed().has(id);
  }

  protected toggleGroup(id: string): void {
    this.collapsed.update((set) => {
      const next = new Set(set);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected collapseAll(): void {
    this.collapsed.set(new Set(this.groups().filter((g) => g.id !== this.rootId).map((g) => g.id)));
  }

  protected expandAll(): void {
    this.collapsed.set(new Set());
  }

  /** Cantidad entre paréntesis de cada filtro de estado. */
  protected viewCount(key: ViewKey): number {
    const c = this.counts();
    switch (key) {
      case 'missing':
        return c.missing;
      case 'owned':
        return c.owned;
      case 'duplicates':
        return c.duplicates;
      case 'obtained':
        return c.obtained;
      default:
        return this.content().stickers.length;
    }
  }

  protected scrollTop(): void {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  }

  protected badgeOf(id: string): Badge {
    if (this.extraOf(id) > 0) return 'dup';
    const state = this.stateOf(id);
    return state === 'owned' ? 'owned' : state === 'obtained' ? 'traded' : 'missing';
  }

  protected badgeText(id: string): string {
    switch (this.badgeOf(id)) {
      case 'dup':
        return `Repe +${this.extraOf(id)}`;
      case 'owned':
        return 'Tengo';
      case 'traded':
        return 'Cambiado';
      default:
        return 'Me falta';
    }
  }

  /** Parámetros de `/entrar`: modo y ruta a la que volver (esta misma colección compartida). */
  protected authQuery(modo: 'login' | 'registro'): { modo: string; returnUrl: string } {
    return { modo, returnUrl: this.returnPath() };
  }

  /** Guarda el destino de retorno como respaldo por si el parámetro se pierde (p. ej. al ir y volver de Google). */
  protected rememberReturn(): void {
    rememberReturnUrl(this.returnPath());
  }

  private returnPath(): string {
    return `/c/${this.code()}`;
  }

  protected reload(): void {
    void this.load(this.code(), true);
  }

  /** Identifica la carga en curso: una respuesta tardía de un código anterior no pisa a la actual. */
  private loadToken = 0;

  private async load(code: string, force = false): Promise<void> {
    const token = ++this.loadToken;
    this.step.set('parámetro leído');
    this.state.set('loading');
    this.shared.set(null);
    this.view.set('all');
    this.query.set('');
    this.section.set('');
    this.collapsed.set(new Set());
    this.summaryOpen.set(false);
    try {
      // El catálogo (secciones y nombres) y el estado compartido se piden a la vez, sin depender de la sesión.
      // Si alguna petición se cuelga, el temporizador corta la espera y se muestra el error con «Reintentar».
      this.step.set('pidiendo catálogo y colección');
      const [, result] = await withTimeout(
        Promise.all([this.catalog.ensureLoaded(force), this.service.fetchShared(code)]),
        LOAD_TIMEOUT_MS
      );
      if (token !== this.loadToken) return;
      this.step.set(`respuesta recibida (catálogo: ${this.catalog.status()})`);
      if (!result.ok) {
        this.fail(result.error);
      } else if (!result.value) {
        this.state.set('unavailable');
      } else if (this.catalog.status() !== 'ready') {
        this.fail('No hemos podido cargar el catálogo del álbum. Comprueba tu conexión.');
      } else {
        this.shared.set(result.value);
        this.step.set('listo');
        this.state.set('ready');
      }
    } catch (error) {
      if (token !== this.loadToken) return;
      this.fail(
        error instanceof TimeoutError
          ? 'La carga está tardando demasiado. Comprueba tu conexión e inténtalo de nuevo.'
          : 'No hemos podido cargar la colección.'
      );
    } finally {
      // Pase lo que pase, nunca se queda en «Cargando».
      if (token === this.loadToken && this.state() === 'loading') this.fail('No hemos podido cargar la colección.');
    }
  }

  private fail(message: string): void {
    this.errorText.set(message);
    this.state.set('error');
  }

  protected stateOf(id: string): CardState {
    const data = this.shared();
    if (!data) return 'missing';
    return data.ownedIds.has(id) ? 'owned' : data.obtainedIds.has(id) ? 'obtained' : 'missing';
  }

  protected extraOf(id: string): number {
    return this.shared()?.extras.get(id) ?? 0;
  }

  private matchesView(id: string): boolean {
    switch (this.view()) {
      case 'missing':
        return this.stateOf(id) === 'missing';
      case 'owned':
        return this.stateOf(id) === 'owned';
      case 'duplicates':
        return this.extraOf(id) > 0;
      case 'obtained':
        return this.stateOf(id) === 'obtained';
      default:
        return true;
    }
  }
}
