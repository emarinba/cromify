import { Component, HostListener, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthSessionService } from '../../core/auth/auth-session.service';
import { UserProfileService } from '../../core/auth/user-profile.service';
import { AVATAR_PRESETS, PRESET_PREFIX } from '../../shared/ui/avatar/avatar-presets';
import { BrandLogoComponent } from '../../shared/ui/brand-logo/brand-logo.component';
import { AvatarComponent } from '../../shared/ui/avatar/avatar.component';
import { CatalogStore } from '../catalog/catalog-store';
import { CollectionStore, Trade, TRADE_COLORS } from '../catalog/collection-store';
import { SupportLinkComponent } from '../../shared/ui/support-link.component';
import { SuggestCollectionModalComponent } from '../collection-requests/suggest-collection-modal.component';

type Tab = 'profile' | 'trades';
type TradeStatus = 'pending' | 'progress' | 'done';

interface TradeCard {
  readonly trade: Trade;
  readonly album: string;
  readonly status: TradeStatus;
  readonly pending: readonly { readonly id: string; readonly code: string; readonly title: string }[];
  readonly received: readonly { readonly id: string; readonly code: string; readonly title: string }[];
}

const STATUS_LABEL: Record<TradeStatus, string> = { pending: 'Pendiente', progress: 'En curso', done: 'Completado' };

/**
 * Perfil de coleccionista: pantalla única (sustituye a «Mi espacio»). Dos pestañas: «Mi perfil» (datos públicos, cuenta y eliminación)
 * e «Intercambios» (cambios en marcha con sus cromos y acciones).
 */
@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [RouterLink, AvatarComponent, BrandLogoComponent, SuggestCollectionModalComponent, SupportLinkComponent],
  template: `
    <section aria-labelledby="profile-heading">
      <h1 id="profile-heading" class="kr-visually-hidden">Perfil de coleccionista</h1>

      <div class="tabs" role="tablist" aria-label="Secciones del perfil">
        <button type="button" role="tab" id="tab-profile" class="tab" [class.active]="tab() === 'profile'" [attr.aria-selected]="tab() === 'profile'" aria-controls="panel-profile" (click)="tab.set('profile')">Mi perfil</button>
        <button type="button" role="tab" id="tab-trades" class="tab" [class.active]="tab() === 'trades'" [attr.aria-selected]="tab() === 'trades'" aria-controls="panel-trades" (click)="tab.set('trades')">
          Intercambios
          @if (activeCount() > 0) {
            <span class="tab-badge" [attr.aria-label]="activeCount() + ' activos'">{{ activeCount() }}</span>
          }
        </button>
      </div>

      @if (tab() === 'profile') {
        <div id="panel-profile" role="tabpanel" aria-labelledby="tab-profile" class="stack">
          <header class="card identity">
            <app-avatar [avatar]="identity.avatar()" [initials]="identity.initials()" [color]="identity.avatarColor()" [size]="5" />
            <div class="who">
              <p class="name">{{ displayName() }}</p>
              @if (identity.effectiveProfile()?.city; as place) {
                <p class="sub">{{ place }}</p>
              }
              <p class="sub mail">{{ identity.email() }}</p>
            </div>
            <ul class="stats" aria-label="Resumen de tu colección">
              <li><strong>{{ albumsActive() }}</strong><span>{{ albumsActive() === 1 ? 'Álbum' : 'Álbumes' }}</span></li>
              <li><strong>{{ owned() }}</strong><span>{{ owned() === 1 ? 'Cromo conseguido' : 'Cromos conseguidos' }}@if (totalStickers() > 0) { · {{ globalPct() }}% }</span></li>
              <li><strong>{{ extras() }}</strong><span>{{ extras() === 1 ? 'Repetido' : 'Repetidos' }} para cambiar</span></li>
            </ul>
            @if (advanced(); as best) {
              <a class="advanced" [routerLink]="['/albums', best.id, 'collection']">
                <span class="adv-label">Más avanzado</span>
                <span class="adv-title">{{ best.title }}</span>
                <span class="adv-pct">{{ best.pct }}%</span>
              </a>
            } @else if (albumsActive() > 0) {
              <p class="advanced advanced--done">Más avanzado: todos tus álbumes están al 100 % 🎉</p>
            }
            <div class="avatar-pick" role="group" aria-label="Elige tu avatar">
              @if (avatarMsg()) {
                <p class="msg msg--error" role="alert">{{ avatarMsg() }}</p>
              }
              <div class="options">
                <button type="button" class="opt" [class.on]="identity.avatar() === null" [attr.aria-pressed]="identity.avatar() === null" [disabled]="avatarBusy()" (click)="pick(null)" title="Iniciales">
                  <app-avatar [avatar]="null" [initials]="identity.initials()" [color]="identity.avatarColor()" [size]="2.5" />
                  <span>Iniciales</span>
                </button>
                @if (identity.googleAvatarUrl(); as photo) {
                  <button type="button" class="opt" [class.on]="identity.avatar() === photo" [attr.aria-pressed]="identity.avatar() === photo" [disabled]="avatarBusy()" (click)="pick(photo)" title="Foto de Google">
                    <app-avatar [avatar]="photo" [size]="2.5" />
                    <span>Foto</span>
                  </button>
                }
                @for (p of presets; track p.id) {
                  <button type="button" class="opt" [class.on]="identity.avatar() === prefix + p.id" [attr.aria-pressed]="identity.avatar() === prefix + p.id" [disabled]="avatarBusy()" (click)="pick(prefix + p.id)" [attr.title]="p.label">
                    <app-avatar [avatar]="prefix + p.id" [size]="2.5" />
                    <span>{{ p.label }}</span>
                  </button>
                }
              </div>
            </div>
          </header>

          <form class="card panel form" (submit)="save($event)" novalidate>
            <header class="ph">
              <h2>Datos públicos para compartir</h2>
              <p>Estos datos se muestran cuando compartes un álbum por enlace para facilitar los cambios con otros coleccionistas.</p>
            </header>
            <label class="field">
              <span>Nombre visible</span>
              <input name="fullName" autocomplete="name" maxlength="60" placeholder="Tu nombre o alias" required [value]="fullName()" (input)="onName($any($event.target).value)" />
            </label>
            <label class="field">
              <span>Ciudad o zona (opcional)</span>
              <input name="city" autocomplete="address-level2" maxlength="60" placeholder="Ej. Zaragoza, Madrid centro…" [value]="city()" (input)="onCity($any($event.target).value)" />
            </label>
            <div class="actions">
              <button type="submit" class="kr-btn kr-btn--primary" [disabled]="!canSave()">{{ saving() ? 'Guardando…' : 'Guardar cambios' }}</button>
              @if (saveError(); as text) {
                <span class="inline-msg bad" role="alert">{{ text }}</span>
              } @else if (saved() && !hasChanges()) {
                <span class="inline-msg ok" role="status">✓ Cambios guardados</span>
              }
            </div>
          </form>

          <section class="card panel links" aria-labelledby="links-title">
            <header class="ph">
              <h2 id="links-title">Accesos</h2>
              <p>Atajos a lo que más usas.</p>
            </header>
            <div class="access">
              <a class="access-item" routerLink="/colecciones">
                <span class="ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/><path d="M9 7h6"/></svg></span>
                <span class="txt"><strong>Mis álbumes</strong><small>Tus colecciones y su progreso</small></span>
                <svg class="go" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
              </a>
              <button type="button" class="access-item" (click)="suggesting.set(true)">
                <span class="ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z"/></svg></span>
                <span class="txt"><strong>Sugerir colección</strong><small>¿Falta un álbum? Pídenoslo</small></span>
                <svg class="go" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
              </button>
              @if (auth.isAdmin()) {
                <a class="access-item" routerLink="/admin">
                  <span class="ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 4 6v6c0 4.5 3.2 8 8 9 4.8-1 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/></svg></span>
                  <span class="txt"><strong>Panel de administración</strong><small>Álbumes, peticiones y usuarios</small></span>
                  <svg class="go" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
                </a>
              }
            </div>
          </section>

          <section class="card panel" aria-labelledby="account-title">
            <header class="ph"><h2 id="account-title">Cuenta y seguridad</h2></header>
            <dl class="facts">
              <dt>Correo</dt>
              <dd>{{ identity.email() }}</dd>
              <dt>Acceso con</dt>
              <dd>{{ identity.provider() === 'google' ? 'Google' : 'Correo y contraseña' }}</dd>
            </dl>
            <button type="button" class="kr-btn kr-btn--secondary" (click)="logout()">Cerrar sesión</button>
          </section>

          <section class="card panel danger-zone" aria-labelledby="delete-title">
            <header class="ph">
              <h2 id="delete-title">Eliminar cuenta</h2>
              <p>Esta acción borrará de forma permanente tu cuenta, tus colecciones guardadas y tus enlaces compartidos. No se puede deshacer.</p>
            </header>
            <button type="button" class="kr-btn kr-btn--secondary danger-btn" (click)="openDelete()">Eliminar mi cuenta</button>
          </section>

          <section class="card panel support" aria-labelledby="support-title">
            <header class="ph">
              <h2 id="support-title">Apoya el proyecto</h2>
              <p>Kromly es gratis; si te resulta útil, puedes invitarnos a un café.</p>
            </header>
            <app-support-link label="Invítame a un café" />
          </section>

          @if (deleteOpen()) {
            <div class="del-backdrop" (click)="onDeleteBackdrop($event)">
              <div class="del-dialog" role="alertdialog" aria-modal="true" aria-labelledby="del-title" aria-describedby="del-desc">
                <h2 id="del-title">¿Eliminar tu cuenta?</h2>
                <p id="del-desc">Se eliminarán todos tus datos de forma irreversible: tu cuenta, tus colecciones, tus cromos marcados y tus enlaces compartidos.</p>
                <label for="del-confirm">Escribe <strong>ELIMINAR</strong> para confirmar</label>
                <input id="del-confirm" type="text" autocomplete="off" autocapitalize="characters" [value]="confirmText()" [disabled]="deleting()" (input)="confirmText.set($any($event.target).value)" />
                @if (deleteError(); as text) {
                  <p class="del-error" role="alert">{{ text }}</p>
                }
                <div class="del-actions">
                  <button type="button" class="kr-btn kr-btn--secondary" [disabled]="deleting()" (click)="closeDelete()">Cancelar</button>
                  <button type="button" class="kr-btn del-confirm" [disabled]="!canDelete() || deleting()" (click)="confirmDelete()">
                    {{ deleting() ? 'Eliminando cuenta…' : 'Sí, eliminar mi cuenta' }}
                  </button>
                </div>
              </div>
            </div>
          }

        </div>
      } @else {
        <div id="panel-trades" role="tabpanel" aria-labelledby="tab-trades" class="stack">
          @if (message(); as current) {
            <p class="msg" role="status">{{ current }}</p>
          }

          @for (card of cards(); track card.trade.id) {
            <article class="card trade" [style.--trade]="card.trade.color">
              <header class="t-head">
                <div class="t-title">
                  <h2><span class="dot" aria-hidden="true"></span><span class="tname">{{ card.trade.name }}</span></h2>
                  <p class="muted">{{ card.album }}</p>
                </div>
                <span class="pill pill--{{ card.status }}">{{ statusLabel[card.status] }}</span>
              </header>

              <div class="cols">
                <section class="col" aria-label="Por recibir">
                  <h3>Recibes <strong>{{ card.pending.length }}</strong></h3>
                  <p class="nums">{{ numbers(card.pending) }}</p>
                </section>
                <section class="col" aria-label="Ya recibidos">
                  <h3>Recibidos <strong>{{ card.received.length }}</strong></h3>
                  <p class="nums">{{ numbers(card.received) }}</p>
                </section>
              </div>

              @if (card.pending.length + card.received.length === 0) {
                <p class="muted">Todavía no hay cromos en este cambio.</p>
              }

              @if (editingId() === card.trade.id) {
                <div class="edit">
                  <label class="field">
                    <span>Nombre del cambio</span>
                    <input type="text" maxlength="40" [value]="editName()" (input)="editName.set($any($event.target).value)" />
                  </label>
                  <div class="swatches" role="radiogroup" aria-label="Color del cambio">
                    @for (color of colors; track color) {
                      <button type="button" role="radio" class="swatch" [style.background]="color" [attr.aria-checked]="editColor() === color" [attr.aria-label]="'Color ' + color" (click)="editColor.set(color)"></button>
                    }
                  </div>
                  <div class="row">
                    <button type="button" class="kr-btn kr-btn--primary" (click)="saveEdit(card.trade)">Guardar</button>
                    <button type="button" class="kr-btn kr-btn--secondary" (click)="editingId.set(null)">Cancelar</button>
                  </div>
                </div>
              }

              @if (card.pending.length > 0) {
                <details class="manage">
                  <summary>Gestionar cromos por recibir</summary>
                  <ul>
                    @for (item of card.pending; track item.id) {
                      <li>
                        <span class="what"><strong>{{ item.code }}</strong> {{ item.title }}</span>
                        <button type="button" class="kr-btn kr-btn--secondary sm" (click)="receive(card.trade.id, item.id)" [attr.aria-label]="'Marcar como recibido ' + item.title">Recibido</button>
                        <button type="button" class="kr-btn kr-btn--secondary sm danger-btn" (click)="remove(card.trade.id, item.id)" [attr.aria-label]="'Quitar del cambio ' + item.title">Quitar</button>
                      </li>
                    }
                  </ul>
                </details>
              }

              <footer class="t-actions">
                @if (card.pending.length > 0) {
                  <button type="button" class="kr-btn kr-btn--primary" (click)="receiveAll(card.trade)">{{ card.pending.length > 1 ? 'Todo recibido' : 'Marcar recibido' }}</button>
                }
                <button type="button" class="kr-btn kr-btn--secondary" (click)="startEdit(card.trade)" [attr.aria-expanded]="editingId() === card.trade.id">Editar</button>
                <button type="button" class="kr-btn kr-btn--secondary danger-btn" (click)="cancel(card.trade)" [attr.aria-label]="(card.pending.length + card.received.length === 0 ? 'Eliminar el cambio con ' : 'Cancelar el cambio con ') + card.trade.name">{{ card.pending.length + card.received.length === 0 ? 'Eliminar' : 'Cancelar cambio' }}</button>
              </footer>
            </article>
          } @empty {
            <section class="card empty">
              <h2>Aún no tienes intercambios</h2>
              <p class="muted">Cuando compartas el enlace de un álbum o revises coincidencias con otro coleccionista, tus intercambios aparecerán aquí.</p>
              <a class="kr-btn kr-btn--primary" routerLink="/colecciones">Ir a Mis álbumes</a>
            </section>
          }
        </div>
      }

      @if (suggesting()) {
        <app-suggest-collection-modal (closed)="suggesting.set(false)" />
      }

      <footer class="brand-foot"><app-brand-logo size="lg" subtitle="Tu álbum digital" /></footer>
    </section>
  `,
  styles: [
    `
      .danger-zone { margin-block-start: var(--kr-space-4); border-color: #f3c6c2; }
      .danger-btn { color: #b42318; border-color: #b42318; }
      .del-backdrop { position: fixed; inset: 0; z-index: 100; display: flex; align-items: center; justify-content: center; padding: 0.75rem; background: rgba(15, 27, 51, 0.55); }
      .del-dialog { box-sizing: border-box; display: flex; flex-direction: column; gap: 0.5rem; width: min(26rem, 100%); max-height: 90vh; padding: 1.25rem; overflow-y: auto; color: #0f1b33; background: #fff; border-radius: 1rem; }
      .del-dialog h2 { margin: 0; }
      .del-dialog p { margin: 0; }
      .del-dialog input { box-sizing: border-box; width: 100%; min-height: 2.75rem; padding: 0 0.75rem; font: inherit; border: 1px solid #7c8aa6; border-radius: 0.75rem; }
      .del-error { font-size: 0.875rem; color: #b42318; }
      .del-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0.5rem; margin-block-start: 0.5rem; }
      .del-confirm { color: #fff; background: #b42318; border: 1px solid #b42318; }
      .del-confirm:disabled { cursor: not-allowed; opacity: 0.5; }
      :host { display: block; min-width: 0; max-width: 100%; }
      section { min-width: 0; max-width: 100%; }
      /* Las pistas de grid con 1fr/auto crecen hasta el contenido mínimo: minmax(0, 1fr) deja encoger y evita el scroll lateral. */
      .stack, .form, .edit, .trade, .identity { grid-template-columns: minmax(0, 1fr); }
      .stack > *, .form > *, .edit > *, .trade > *, .identity > * { min-width: 0; max-width: 100%; }
      .stack { display: grid; gap: var(--kr-space-5); }
      .brand-foot { display: flex; justify-content: center; margin-block-start: var(--kr-space-8); padding-block-start: var(--kr-space-6); border-block-start: 1px solid var(--kr-line); }
      .back { display: inline-block; margin-block-end: var(--kr-space-3); }
      h2 { margin: 0 0 var(--kr-space-2); font-family: var(--kr-font-display); font-size: 1.0625rem; font-weight: 600; line-height: 1.41; }
      .card { box-sizing: border-box; min-width: 0; max-width: 100%; padding: var(--kr-space-4); background: var(--kr-surface); border: 1px solid var(--kr-line); border-radius: var(--kr-radius-lg); }
      .muted { margin: 0; font-size: 0.8125rem; color: var(--kr-muted); }
      .tabs { box-sizing: border-box; max-width: 100%; display: flex; gap: var(--kr-space-1); padding: 0.25rem; margin-block-end: var(--kr-space-4); background: var(--kr-blue-100); border-radius: var(--kr-radius-full); }
      .tab { display: inline-flex; flex: 1 1 0; min-width: 0; align-items: center; justify-content: center; gap: 0.5rem; min-height: 2.75rem; padding: 0 var(--kr-space-4); font: inherit; font-size: 0.9375rem; font-weight: 600; color: var(--kr-muted); cursor: pointer; background: none; border: 0; border-radius: var(--kr-radius-full); }
      .tab.active { color: var(--kr-blue-700); background: var(--kr-surface); box-shadow: 0 1px 3px rgba(15, 27, 51, 0.18); }
      .tab-badge { min-width: 1.25rem; padding: 0 0.375rem; font-size: 0.75rem; font-weight: 700; line-height: 1.25rem; color: #fff; text-align: center; background: var(--kr-orange-500); border-radius: var(--kr-radius-full); }
      .identity { display: grid; justify-items: center; gap: var(--kr-space-3); text-align: center; }
      .identity app-avatar { border: 3px solid var(--kr-blue-100); border-radius: 50%; }
      .who { min-width: 0; max-width: 100%; }
      .who p { margin: 0; }
      .name { overflow: hidden; font-family: var(--kr-font-display); font-size: 1.5rem; font-weight: 700; line-height: 1.3; text-overflow: ellipsis; white-space: nowrap; }
      .sub { font-size: 0.875rem; color: var(--kr-muted); overflow-wrap: anywhere; word-break: break-word; }
      .stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--kr-space-2); width: 100%; margin: 0; padding: var(--kr-space-3) 0 0; list-style: none; border-block-start: 1px solid var(--kr-line); }
      .stats li { min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 0.125rem; }
      .stats strong { font-family: var(--kr-font-display); font-size: 1.5rem; color: var(--kr-blue-700); }
      .stats span { font-size: 0.75rem; color: var(--kr-muted); }
      .avatar-pick { width: 100%; text-align: start; }
      .advanced { display: flex; align-items: center; gap: var(--kr-space-2); width: 100%; box-sizing: border-box; padding: var(--kr-space-2) var(--kr-space-3); font-size: 0.875rem; color: var(--kr-ink); text-decoration: none; background: var(--kr-blue-100); border-radius: var(--kr-radius-md); }
      a.advanced:hover { background: #dbe6fb; }
      .advanced--done { margin: 0; color: var(--kr-green-700); background: var(--kr-green-100); }
      .adv-label { flex: none; font-size: 0.75rem; font-weight: 600; color: var(--kr-muted); }
      .adv-title { flex: 1; min-width: 0; overflow: hidden; font-weight: 600; text-align: start; text-overflow: ellipsis; white-space: nowrap; }
      .adv-pct { flex: none; font-weight: 700; color: var(--kr-blue-700); }
      .options { display: grid; grid-template-columns: repeat(auto-fill, minmax(4.25rem, 1fr)); gap: var(--kr-space-1); }
      .opt { display: flex; flex-direction: column; align-items: center; gap: var(--kr-space-1); min-height: 2.75rem; padding: var(--kr-space-2); font: inherit; font-size: 0.75rem; color: var(--kr-ink); cursor: pointer; background: var(--kr-surface); border: 1px solid var(--kr-line); border-radius: var(--kr-radius-md); }
      .opt:hover:not([disabled]) { background: var(--kr-blue-100); }
      .opt.on { background: var(--kr-blue-100); border-color: var(--kr-blue-600); box-shadow: inset 0 -3px 0 var(--kr-orange-500); font-weight: 700; }
      .opt[disabled] { cursor: progress; opacity: 0.7; }
      .form { display: grid; gap: var(--kr-space-3); }
      .form h2, .form p { margin: 0; }
      .field { display: flex; flex-direction: column; gap: var(--kr-space-1); font-size: 0.875rem; font-weight: 500; }
      input { width: 100%; min-height: 2.75rem; padding: var(--kr-space-2) var(--kr-space-3); font: inherit; font-size: 0.9375rem; color: var(--kr-ink); background: var(--kr-surface); border: 1px solid var(--kr-line-strong); border-radius: var(--kr-radius-md); box-sizing: border-box; }
      .actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--kr-space-3); }
      .inline-msg { font-size: 0.875rem; font-weight: 600; }
      .inline-msg.ok { color: var(--kr-green-700); }
      .inline-msg.bad { color: var(--kr-red-700); }
      .msg { margin: 0; padding: var(--kr-space-2) var(--kr-space-3); font-size: 0.875rem; color: var(--kr-green-700); background: var(--kr-green-100); border-radius: var(--kr-radius-md); }
      .msg--error { color: var(--kr-red-700); background: #fdecec; }
      .facts { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--kr-space-2) var(--kr-space-4); margin: 0 0 var(--kr-space-4); }
      .facts dt { font-weight: 600; }
      .facts dd { min-width: 0; margin: 0; overflow-wrap: anywhere; word-break: break-word; }
      .danger-zone { margin-block-start: 0; border-color: #f3c2c2; }
      .danger-zone .ph h2 { color: var(--kr-red-700); }
      /* Tarjetas de sección de «Mi perfil»: mismo relleno, borde, sombra ligera y cabecera con acento. */
      .panel { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: var(--kr-space-4); padding: var(--kr-space-5); background: var(--kr-surface); border: 1px solid var(--kr-line); border-radius: var(--kr-radius-lg); box-shadow: 0 1px 2px rgba(15, 27, 51, 0.06); }
      .panel > * { min-width: 0; max-width: 100%; margin: 0; }
      .ph { padding-block-end: var(--kr-space-3); padding-inline-start: var(--kr-space-3); border-block-end: 1px solid var(--kr-line); border-inline-start: 4px solid var(--kr-orange-500); }
      .ph h2 { margin: 0; font-family: var(--kr-font-display); font-size: 1.125rem; font-weight: 700; line-height: 1.3; color: var(--brand-primary, #1e3a8a); }
      .ph p { margin: var(--kr-space-1) 0 0; font-size: 0.875rem; line-height: 1.5; color: var(--kr-muted); }
      .panel .actions { margin-block-start: var(--kr-space-1); }
      .panel > .kr-btn, .panel > app-support-link { justify-self: start; max-width: 100%; }
      .access { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); gap: var(--kr-space-3); }
      .access-item { box-sizing: border-box; display: flex; align-items: center; gap: var(--kr-space-3); min-width: 0; min-height: 4rem; padding: var(--kr-space-3); font: inherit; color: var(--kr-ink); text-align: start; text-decoration: none; cursor: pointer; background: var(--kr-bg); border: 1px solid var(--kr-line); border-radius: var(--kr-radius-md); transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.15s ease; }
      .access-item:hover { background: var(--kr-blue-100); border-color: var(--kr-blue-600); }
      .access-item:hover .go { color: var(--kr-blue-700); transform: translateX(2px); }
      .access-item:focus-visible { outline: 3px solid var(--kr-blue-600); outline-offset: 2px; }
      .ico { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 2.75rem; height: 2.75rem; color: var(--kr-blue-700); background: var(--kr-blue-100); border-radius: var(--kr-radius-md); }
      .access-item:hover .ico { background: var(--kr-surface); }
      .txt { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 0.125rem; }
      .txt strong { font-size: 0.9375rem; line-height: 1.3; overflow-wrap: anywhere; }
      .txt small { font-size: 0.8125rem; line-height: 1.35; color: var(--kr-muted); }
      .go { flex: none; color: var(--kr-muted); transition: transform 0.15s ease, color 0.15s ease; }
      @media (prefers-reduced-motion: reduce) { .access-item, .go { transition: none; } .access-item:hover .go { transform: none; } }
      .trade { border-inline-start: 6px solid var(--trade); display: grid; gap: var(--kr-space-3); }
      .t-head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--kr-space-3); }
      .t-title { min-width: 0; }
      .t-title h2 { display: flex; align-items: center; gap: 0.5rem; margin: 0; }
      .tname { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dot { flex: none; width: 0.75rem; height: 0.75rem; background: var(--trade); border-radius: 50%; }
      .pill { flex: none; padding: 0.125rem 0.625rem; font-size: 0.75rem; font-weight: 700; border-radius: var(--kr-radius-full); }
      .pill--pending { color: #8a4b00; background: #fff1cc; }
      .pill--progress { color: var(--kr-blue-700); background: var(--kr-blue-100); }
      .pill--done { color: var(--kr-green-700); background: var(--kr-green-100); }
      .cols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--kr-space-3); }
      .col { min-width: 0; padding: var(--kr-space-3); background: var(--kr-blue-100); border-radius: var(--kr-radius-md); }
      .col h3 { display: flex; justify-content: space-between; margin: 0 0 var(--kr-space-1); font-size: 0.875rem; }
      .nums { margin: 0; font-size: 0.875rem; overflow-wrap: anywhere; }
      .manage summary { cursor: pointer; font-size: 0.875rem; font-weight: 600; color: var(--kr-blue-700); }
      .manage ul { margin: var(--kr-space-2) 0 0; padding: 0; list-style: none; }
      .manage li { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.5rem; padding-block: 0.375rem; border-block-start: 1px solid var(--kr-line); }
      .what { flex: 1 1 8rem; min-width: 0; font-size: 0.875rem; overflow-wrap: anywhere; }
      .sm { min-height: 2.25rem; padding-inline: var(--kr-space-3); font-size: 0.8125rem; }
      .t-actions, .row { display: flex; flex-wrap: wrap; gap: var(--kr-space-2); }
      .edit { display: grid; gap: var(--kr-space-2); }
      .swatches { display: flex; gap: 0.375rem; }
      .swatch { width: 1.75rem; height: 1.75rem; padding: 0; cursor: pointer; border: 2px solid #fff; border-radius: 50%; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.25); }
      .swatch[aria-checked='true'] { box-shadow: 0 0 0 2px #fff, 0 0 0 4px #202124; }
      .empty { display: grid; justify-items: start; gap: var(--kr-space-3); }
      .empty h2, .empty p { margin: 0; }
      select { box-sizing: border-box; width: 100%; max-width: 100%; }
      .swatches { flex-wrap: wrap; }
      @media (max-width: 40rem) { .t-head { flex-wrap: wrap; } .facts { grid-template-columns: minmax(0, 1fr); gap: 0; } .facts dd { margin-block-end: var(--kr-space-2); } }
      @media (max-width: 30rem) { .cols { grid-template-columns: minmax(0, 1fr); } .t-actions .kr-btn { flex: 1 1 auto; } }
    `
  ]
})
export class ProfileComponent {
  protected readonly identity = inject(UserProfileService);
  protected readonly auth = inject(AuthSessionService);
  private readonly router = inject(Router);
  private readonly store = inject(CollectionStore);
  private readonly catalog = inject(CatalogStore);

  protected readonly presets = AVATAR_PRESETS;
  protected readonly prefix = PRESET_PREFIX;
  protected readonly colors = TRADE_COLORS;
  protected readonly statusLabel = STATUS_LABEL;
  protected readonly tab = signal<Tab>('profile');

  protected readonly albumsActive = computed(() => this.store.addedAlbumIds().size);
  protected readonly owned = computed(() => this.store.ownedIds().size);
  protected readonly extras = computed(() => {
    let total = 0;
    for (const n of this.store.extras().values()) total += n;
    return total;
  });

  protected readonly suggesting = signal(false);
  protected readonly albumStats = computed(() => {
    const added = this.store.addedAlbumIds();
    const ownedIds = this.store.ownedIds();
    return this.catalog
      .albums()
      .filter((a) => added.has(a.id))
      .map((a) => {
        const stickers = this.catalog.contentFor(a.id).stickers;
        const owned = stickers.filter((st) => ownedIds.has(st.id)).length;
        return { id: a.id, title: a.title, owned, total: stickers.length };
      });
  });
  protected readonly totalStickers = computed(() => this.albumStats().reduce((n, a) => n + a.total, 0));
  protected readonly globalPct = computed(() => {
    const total = this.totalStickers();
    return total === 0 ? 0 : Math.floor((this.albumStats().reduce((n, a) => n + a.owned, 0) / total) * 100);
  });
  /** Álbum no completado con mayor porcentaje; `null` si no hay ninguno (sin álbumes o todos al 100 %). */
  protected readonly advanced = computed(() => {
    let best: { id: string; title: string; pct: number } | null = null;
    for (const a of this.albumStats()) {
      if (a.total === 0 || a.owned >= a.total) continue;
      const pct = Math.floor((a.owned / a.total) * 100);
      if (!best || pct > best.pct) best = { id: a.id, title: a.title, pct };
    }
    return best;
  });

  protected readonly displayName = computed(() => this.identity.effectiveProfile()?.fullName ?? this.identity.label());

  protected readonly fullName = signal('');
  protected readonly city = signal('');
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly saveError = signal('');
  protected readonly avatarBusy = signal(false);
  protected readonly avatarMsg = signal('');

  private touched = false;

  private static norm(v: string): string {
    return v.trim().replace(/\s+/g, ' ');
  }

  protected readonly hasChanges = computed(() => {
    const p = this.identity.effectiveProfile();
    return ProfileComponent.norm(this.fullName()) !== (p?.fullName ?? '') || ProfileComponent.norm(this.city()) !== (p?.city ?? '');
  });
  protected readonly canSave = computed(
    () => !this.saving() && this.hasChanges() && ProfileComponent.norm(this.fullName()) !== ''
  );

  constructor() {
    // Rellena el formulario cuando llega el perfil, salvo que el usuario ya haya empezado a editar.
    effect(() => {
      const p = this.identity.effectiveProfile();
      if (!p || this.touched) return;
      this.fullName.set(p.fullName ?? '');
      this.city.set(p.city ?? '');
    });
  }

  protected onName(value: string): void {
    this.touched = true;
    this.saved.set(false);
    this.saveError.set('');
    this.fullName.set(value);
  }

  protected onCity(value: string): void {
    this.touched = true;
    this.saved.set(false);
    this.saveError.set('');
    this.city.set(value);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const p = this.identity.effectiveProfile();
    if (!p || !this.canSave()) return;
    this.saving.set(true);
    this.saveError.set('');
    const r = await this.identity.save({
      username: p.username ?? '',
      fullName: this.fullName(),
      city: this.city(),
      bio: p.bio ?? ''
    });
    this.saving.set(false);
    if (r.ok) {
      this.touched = false;
      this.saved.set(true);
    } else {
      this.saveError.set(r.error);
    }
  }

  protected async pick(value: string | null): Promise<void> {
    if (this.avatarBusy()) return;
    this.avatarBusy.set(true);
    const r = await this.identity.setAvatar(value);
    this.avatarBusy.set(false);
    this.avatarMsg.set(r.ok ? '' : r.error);
  }

  // —— Intercambios ——
  protected readonly message = signal<string | null>(null);
  protected readonly editingId = signal<string | null>(null);
  protected readonly editName = signal('');
  protected readonly editColor = signal('');

  protected readonly cards = computed<readonly TradeCard[]>(() => {
    const albums = new Map(this.catalog.albums().map((a) => [a.id, a]));
    const lookups = new Map<string, Map<string, { code: string; title: string }>>();
    const stickersOf = (albumId: string) => {
      let m = lookups.get(albumId);
      if (!m) {
        m = new Map(this.catalog.contentFor(albumId).stickers.map((s) => [s.id, { code: s.visibleCode ?? '–', title: s.title }]));
        lookups.set(albumId, m);
      }
      return m;
    };
    return this.store
      .trades()
      .map<TradeCard>((trade) => {
        const stickers = stickersOf(trade.albumId);
        const pick = (status: 'pending' | 'received') =>
          trade.items
            .filter((i) => i.status === status)
            .map((i) => ({ id: i.id, code: stickers.get(i.stickerId)?.code ?? '–', title: stickers.get(i.stickerId)?.title ?? '' }));
        const pending = pick('pending');
        const received = pick('received');
        const status: TradeStatus = pending.length === 0 && received.length > 0 ? 'done' : received.length > 0 ? 'progress' : 'pending';
        return { trade, album: albums.get(trade.albumId)?.title ?? 'Álbum', status, pending, received };
      })
      .sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || a.trade.name.localeCompare(b.trade.name, 'es'));
  });
  protected readonly activeCount = computed(() => this.cards().filter((c) => c.status !== 'done').length);

  protected numbers(items: readonly { readonly code: string }[]): string {
    return items.length === 0 ? '—' : items.map((i) => (/^\d+$/.test(i.code) ? `#${i.code}` : i.code)).join(', ');
  }

  protected receive(tradeId: string, itemId: string): void {
    this.message.set(null);
    this.store.receiveItem(tradeId, itemId);
  }

  protected receiveAll(trade: Trade): void {
    const result = this.store.receiveAll(trade.id);
    this.message.set(`${trade.name}: ${result.completed} ${result.completed === 1 ? 'cromo recibido' : 'cromos recibidos'}.`);
  }

  protected remove(tradeId: string, itemId: string): void {
    this.message.set(null);
    this.store.removePendingItem(tradeId, itemId);
  }

  protected startEdit(trade: Trade): void {
    if (this.editingId() === trade.id) {
      this.editingId.set(null);
      return;
    }
    this.editName.set(trade.name);
    this.editColor.set(trade.color);
    this.editingId.set(trade.id);
  }

  protected saveEdit(trade: Trade): void {
    const done = this.store.updateTrade(trade.id, { name: this.editName(), color: this.editColor() });
    const unchanged = this.editName().trim() === trade.name && this.editColor() === trade.color;
    this.message.set(done || unchanged ? null : 'Ese nombre ya existe en el álbum o está vacío.');
    if (done || unchanged) this.editingId.set(null);
  }

  protected cancel(trade: Trade): void {
    const released = this.store.releaseTrade(trade.id);
    this.message.set(
      released > 0
        ? `${trade.name}: ${released} ${released === 1 ? 'cromo liberado' : 'cromos liberados'}, vuelven a «Me falta».`
        : `${trade.name}: cambio eliminado.`
    );
  }

  // —— Eliminar cuenta ——
  protected readonly deleteOpen = signal(false);
  protected readonly confirmText = signal('');
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);
  protected readonly canDelete = computed(() => this.confirmText().trim().toUpperCase() === 'ELIMINAR');

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closeDelete();
  }

  protected openDelete(): void {
    this.confirmText.set('');
    this.deleteError.set(null);
    this.deleteOpen.set(true);
  }

  protected closeDelete(): void {
    if (this.deleting()) return;
    this.deleteOpen.set(false);
  }

  protected onDeleteBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closeDelete();
  }

  protected async confirmDelete(): Promise<void> {
    if (!this.canDelete() || this.deleting()) return;
    this.deleting.set(true);
    this.deleteError.set(null);
    const { error } = await this.auth.deleteAccount();
    this.deleting.set(false);
    if (error) {
      this.deleteError.set(error);
      return;
    }
    this.deleteOpen.set(false);
    await this.router.navigateByUrl('/', { state: { accountDeleted: true } });
  }

  protected logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/');
  }
}
