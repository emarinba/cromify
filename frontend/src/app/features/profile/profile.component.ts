import { Component, HostListener, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthSessionService } from '../../core/auth/auth-session.service';
import { USERNAME_PATTERN, UserProfileService } from '../../core/auth/user-profile.service';
import { AVATAR_PRESETS, PRESET_PREFIX } from '../../shared/ui/avatar/avatar-presets';
import { BrandLogoComponent } from '../../shared/ui/brand-logo/brand-logo.component';
import { AvatarComponent } from '../../shared/ui/avatar/avatar.component';
import { CollectionStore } from '../catalog/collection-store';

type Tab = 'identity' | 'preferences' | 'account';
type NickState = 'idle' | 'invalid' | 'checking' | 'available' | 'taken' | 'unknown';

/**
 * Perfil de coleccionista («Mi espacio» → Perfil). Pestañas modulares: Identidad, Preferencias y Cuenta y sesión.
 * Todos los campos de identidad son opcionales; sin nick ni nombre se muestra el email.
 */
@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [RouterLink, AvatarComponent, BrandLogoComponent],
  template: `
    <section aria-labelledby="profile-heading">
      <a class="kr-link back" routerLink="/mi-espacio">Volver a Mi espacio</a>
      <h1 id="profile-heading" class="kr-visually-hidden">Perfil de coleccionista</h1>

      <header class="hero">
        <app-avatar [avatar]="identity.avatar()" [initials]="identity.initials()" [color]="identity.avatarColor()" [size]="5.5" />
        <div class="who">
          <p class="label">{{ identity.label() }}</p>
          <p class="email">
            <span class="mail">{{ identity.email() }}</span>
            <span class="badge" [class.badge--google]="identity.provider() === 'google'">{{ identity.provider() === 'google' ? 'Google' : 'Email' }}</span>
          </p>
          @if (since(); as date) {
            <p class="muted">Coleccionista desde {{ date }}</p>
          }
        </div>
      </header>

      <div class="picker card" role="group" aria-labelledby="avatar-heading">
        <h2 id="avatar-heading">Tu avatar</h2>
        @if (avatarMsg()) {
          <p class="msg" [class.msg--error]="avatarError()" [attr.role]="avatarError() ? 'alert' : 'status'">{{ avatarMsg() }}</p>
        }
        <div class="options">
          <button type="button" class="opt" [class.on]="identity.avatar() === null" [attr.aria-pressed]="identity.avatar() === null" [disabled]="avatarBusy()" (click)="pick(null)">
            <app-avatar [avatar]="null" [initials]="identity.initials()" [color]="identity.avatarColor()" [size]="2.75" />
            <span>Iniciales</span>
          </button>
          @if (identity.googleAvatarUrl(); as photo) {
            <button type="button" class="opt" [class.on]="identity.avatar() === photo" [attr.aria-pressed]="identity.avatar() === photo" [disabled]="avatarBusy()" (click)="pick(photo)">
              <app-avatar [avatar]="photo" [size]="2.75" />
              <span>Foto de Google</span>
            </button>
          }
          @for (p of presets; track p.id) {
            <button type="button" class="opt" [class.on]="identity.avatar() === prefix + p.id" [attr.aria-pressed]="identity.avatar() === prefix + p.id" [disabled]="avatarBusy()" (click)="pick(prefix + p.id)">
              <app-avatar [avatar]="prefix + p.id" [size]="2.75" />
              <span>{{ p.label }}</span>
            </button>
          }
        </div>
      </div>

      <ul class="stats" aria-label="Métricas del coleccionista">
        <li class="card stat"><strong>{{ albumsActive() }}</strong><span>{{ albumsActive() === 1 ? 'Álbum activo' : 'Álbumes activos' }}</span></li>
        <li class="card stat"><strong>{{ owned() }}</strong><span>{{ owned() === 1 ? 'Cromo conseguido' : 'Cromos conseguidos' }}</span></li>
        <li class="card stat"><strong>{{ traded() }}</strong><span>{{ traded() === 1 ? 'Cromo en cambio' : 'Cromos en cambio' }}</span></li>
        <li class="card stat"><strong>{{ extras() }}</strong><span>{{ extras() === 1 ? 'Repetido para cambiar' : 'Repetidos para cambiar' }}</span></li>
      </ul>

      <div class="tabs" role="tablist" aria-label="Secciones del perfil">
        @for (t of tabs; track t.id) {
          <button type="button" role="tab" id="tab-{{ t.id }}" class="tab" [class.active]="tab() === t.id" [attr.aria-selected]="tab() === t.id" [attr.aria-controls]="'panel-' + t.id" (click)="tab.set(t.id)">{{ t.label }}</button>
        }
      </div>

      @switch (tab()) {
        @case ('identity') {
          <form class="card form" id="panel-identity" role="tabpanel" aria-labelledby="tab-identity" (submit)="save($event)" novalidate>
            <p class="muted">Todos los campos son opcionales. Si no pones nick ni nombre, mostraremos tu email.</p>

            <label class="field">
              <span>Nick único (@usuario)</span>
              <input name="username" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="20" placeholder="sin_nick" [value]="username()" [attr.aria-invalid]="nick() === 'invalid' || nick() === 'taken' ? 'true' : null" aria-describedby="nick-help" (input)="onNick($any($event.target).value)" />
              <span id="nick-help" class="help" [class.ok]="nick() === 'available'" [class.bad]="nick() === 'invalid' || nick() === 'taken'" aria-live="polite">
                @switch (nick()) {
                  @case ('invalid') { 3-20 caracteres: minúsculas, números y _. }
                  @case ('checking') { Comprobando… }
                  @case ('available') { Disponible ✓ }
                  @case ('taken') { En uso }
                  @case ('unknown') { No se pudo comprobar ahora; se validará al guardar. }
                  @default { Déjalo vacío si no quieres nick. }
                }
              </span>
            </label>

            <label class="field">
              <span>Nombre visible</span>
              <input name="fullName" autocomplete="name" maxlength="60" [value]="fullName()" (input)="fullName.set($any($event.target).value); dirty()" />
            </label>
            <label class="field">
              <span>Ciudad / zona</span>
              <input name="city" autocomplete="address-level2" maxlength="60" [value]="city()" (input)="city.set($any($event.target).value); dirty()" />
            </label>
            <label class="field">
              <span>Bio corta</span>
              <textarea name="bio" maxlength="280" rows="3" [value]="bio()" (input)="bio.set($any($event.target).value); dirty()"></textarea>
              <span class="help">{{ bio().length }}/280</span>
            </label>

            @if (message()) {
              <p class="msg" [class.msg--error]="isError()" [attr.role]="isError() ? 'alert' : 'status'">{{ message() }}</p>
            }
            <div class="actions">
              <button type="submit" class="kr-btn kr-btn--primary" [disabled]="saving() || nick() === 'invalid' || nick() === 'taken' || nick() === 'checking'">{{ saving() ? 'Guardando…' : 'Guardar cambios' }}</button>
            </div>
          </form>
        }
        @case ('preferences') {
          <section class="card" id="panel-preferences" role="tabpanel" aria-labelledby="tab-preferences">
            <h2>Privacidad</h2>
            <p>Compartir tus cromos que faltan se configura individualmente en cada álbum, desde su colección. No hay un ajuste global que sustituya esas decisiones.</p>
            <p><a class="kr-link" routerLink="/colecciones">Ir a Mis colecciones</a></p>
          </section>
        }
        @case ('account') {
          <section class="card" id="panel-account" role="tabpanel" aria-labelledby="tab-account">
            <h2>Cuenta y sesión</h2>
            <dl class="facts">
              <dt>Email</dt>
              <dd>{{ identity.email() }}</dd>
              <dt>Acceso con</dt>
              <dd>{{ identity.provider() === 'google' ? 'Google' : 'Email y contraseña' }}</dd>
            </dl>
            <button type="button" class="kr-btn kr-btn--secondary" (click)="logout()">Cerrar sesión</button>
          </section>

          <section class="card danger-zone" aria-labelledby="delete-title">
            <h2 id="delete-title">Eliminar cuenta</h2>
            <p>Esta acción borrará de forma permanente tu cuenta, tus colecciones guardadas y tus enlaces compartidos. No se puede deshacer.</p>
            <button type="button" class="kr-btn kr-btn--secondary danger-btn" (click)="openDelete()">Eliminar mi cuenta</button>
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
        }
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
      :host { display: block; }
      .brand-foot { display: flex; justify-content: center; margin-block-start: var(--kr-space-8); padding-block-start: var(--kr-space-6); border-block-start: 1px solid var(--kr-line); }
      .back { margin-block-end: var(--kr-space-2); }
      h2 { margin: 0 0 var(--kr-space-3); font-family: var(--kr-font-display); font-size: 1.0625rem; font-weight: 600; line-height: 1.41; }
      .card { padding: var(--kr-space-4); background: var(--kr-surface); border: 1px solid var(--kr-line); border-radius: var(--kr-radius-lg); }
      .muted { margin: 0; font-size: 0.8125rem; color: var(--kr-muted); }
      .hero { display: flex; align-items: center; gap: var(--kr-space-4); padding: var(--kr-space-5); color: #fff; background: linear-gradient(135deg, var(--kr-blue-700), var(--kr-blue-900)); border-radius: var(--kr-radius-lg); border-block-end: 4px solid var(--kr-orange-500); }
      .hero app-avatar { border: 3px solid #fff; border-radius: 50%; }
      .who { min-width: 0; }
      .who p { margin: 0; }
      .label { overflow: hidden; font-family: var(--kr-font-display); font-size: 1.375rem; font-weight: 700; line-height: 1.3; text-overflow: ellipsis; white-space: nowrap; }
      .email { display: flex; align-items: center; gap: var(--kr-space-2); min-width: 0; font-size: 0.875rem; }
      .mail { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .hero .muted { color: #cdd9f5; }
      .badge { flex: none; padding: 0.0625rem var(--kr-space-2); font-size: 0.75rem; font-weight: 600; color: var(--kr-blue-900); background: #fff; border-radius: var(--kr-radius-full); }
      .badge--google { background: #ffe9d4; }
      .picker { margin-block-start: var(--kr-space-4); }
      .options { display: grid; grid-template-columns: repeat(auto-fill, minmax(5rem, 1fr)); gap: var(--kr-space-2); }
      .opt { display: flex; flex-direction: column; align-items: center; gap: var(--kr-space-1); min-height: 2.75rem; padding: var(--kr-space-2); font: inherit; font-size: 0.75rem; color: var(--kr-ink); cursor: pointer; background: var(--kr-surface); border: 1px solid var(--kr-line); border-radius: var(--kr-radius-md); }
      .opt:hover:not([disabled]) { background: var(--kr-blue-100); }
      .opt.on { background: var(--kr-blue-100); border-color: var(--kr-blue-600); box-shadow: inset 0 -3px 0 var(--kr-orange-500); font-weight: 700; }
      .opt[disabled] { cursor: progress; opacity: 0.7; }
      .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(6.5rem, 1fr)); gap: var(--kr-space-2); margin: var(--kr-space-4) 0 0; padding: 0; list-style: none; }
      .stat { display: flex; flex-direction: column; align-items: center; gap: 0.125rem; padding: var(--kr-space-3); text-align: center; }
      .stat strong { font-family: var(--kr-font-display); font-size: 1.5rem; color: var(--kr-blue-700); }
      .stat span { font-size: 0.75rem; color: var(--kr-muted); }
      .tabs { display: flex; gap: var(--kr-space-1); margin-block: var(--kr-space-5) var(--kr-space-4); overflow-x: auto; border-block-end: 1px solid var(--kr-line); }
      .tab { min-height: 2.75rem; padding: 0 var(--kr-space-4); font: inherit; font-size: 0.9375rem; font-weight: 500; color: var(--kr-muted); white-space: nowrap; cursor: pointer; background: none; border: 0; border-block-end: 3px solid transparent; margin-block-end: -1px; }
      .tab.active { font-weight: 700; color: var(--kr-blue-700); border-block-end-color: var(--kr-orange-500); }
      .form { display: grid; gap: var(--kr-space-4); max-width: 34rem; }
      .form p { margin: 0; }
      .field { display: flex; flex-direction: column; gap: var(--kr-space-1); font-size: 0.875rem; font-weight: 500; }
      input, textarea { width: 100%; min-height: 2.75rem; padding: var(--kr-space-2) var(--kr-space-3); font: inherit; font-size: 0.9375rem; color: var(--kr-ink); background: var(--kr-surface); border: 1px solid var(--kr-line-strong); border-radius: var(--kr-radius-md); box-sizing: border-box; }
      textarea { resize: vertical; }
      input[aria-invalid='true'] { border: 2px solid var(--kr-red-700); }
      .help { font-size: 0.8125rem; font-weight: 400; color: var(--kr-muted); }
      .help.ok { font-weight: 700; color: var(--kr-green-700); }
      .help.bad { font-weight: 700; color: var(--kr-red-700); }
      .msg { padding: var(--kr-space-2) var(--kr-space-3); font-size: 0.875rem; color: var(--kr-green-700); background: var(--kr-green-100); border-radius: var(--kr-radius-md); }
      .msg--error { color: var(--kr-red-700); background: #fdecec; }
      .picker .msg { margin: 0 0 var(--kr-space-3); }
      .facts { display: grid; grid-template-columns: auto 1fr; gap: var(--kr-space-2) var(--kr-space-4); margin: 0 0 var(--kr-space-4); }
      .facts dt { font-weight: 600; }
      .facts dd { min-width: 0; margin: 0; overflow-wrap: anywhere; }
      @media (max-width: 30rem) { .hero { flex-direction: column; align-items: flex-start; } .who { width: 100%; } }
    `
  ]
})
export class ProfileComponent implements OnDestroy {
  protected readonly identity = inject(UserProfileService);
  private readonly auth = inject(AuthSessionService);
  private readonly router = inject(Router);
  private readonly store = inject(CollectionStore);

  protected readonly presets = AVATAR_PRESETS;
  protected readonly prefix = PRESET_PREFIX;
  protected readonly tabs: readonly { id: Tab; label: string }[] = [
    { id: 'identity', label: 'Identidad' },
    { id: 'preferences', label: 'Preferencias' },
    { id: 'account', label: 'Cuenta y sesión' }
  ];
  protected readonly tab = signal<Tab>('identity');

  protected readonly since = computed(() => {
    const created = this.identity.effectiveProfile()?.createdAt;
    const time = created ? Date.parse(created) : NaN;
    return Number.isNaN(time) ? '' : new Intl.DateTimeFormat('es', { dateStyle: 'long' }).format(time);
  });
  protected readonly albumsActive = computed(() => this.store.addedAlbumIds().size);
  protected readonly owned = computed(() => this.store.ownedIds().size);
  /** Cromos «Cambiados» pendientes de recibir. */
  protected readonly traded = computed(() => this.store.obtainedIds().size);
  protected readonly extras = computed(() => {
    let total = 0;
    for (const n of this.store.extras().values()) total += n;
    return total;
  });

  protected readonly username = signal('');
  protected readonly fullName = signal('');
  protected readonly city = signal('');
  protected readonly bio = signal('');
  protected readonly nick = signal<NickState>('idle');
  protected readonly saving = signal(false);
  protected readonly message = signal('');
  protected readonly isError = signal(false);
  protected readonly avatarBusy = signal(false);
  protected readonly avatarMsg = signal('');
  protected readonly avatarError = signal(false);

  private touched = false;
  private nickTimer: ReturnType<typeof setTimeout> | undefined;
  private nickRequest = 0;

  constructor() {
    // Rellena el formulario cuando llega el perfil, salvo que el usuario ya haya empezado a editar.
    effect(() => {
      const p = this.identity.effectiveProfile();
      if (!p || this.touched) return;
      this.username.set(p.username ?? '');
      this.fullName.set(p.fullName ?? '');
      this.city.set(p.city ?? '');
      this.bio.set(p.bio ?? '');
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.nickTimer);
  }

  protected dirty(): void {
    this.touched = true;
    this.message.set('');
  }

  protected onNick(raw: string): void {
    this.dirty();
    const value = raw.trim().toLowerCase();
    this.username.set(value);
    clearTimeout(this.nickTimer);
    const request = ++this.nickRequest;
    if (value === '') {
      this.nick.set('idle');
      return;
    }
    if (!USERNAME_PATTERN.test(value)) {
      this.nick.set('invalid');
      return;
    }
    this.nick.set('checking');
    this.nickTimer = setTimeout(async () => {
      const free = await this.identity.checkUsername(value);
      if (request !== this.nickRequest) return;
      this.nick.set(free === null ? 'unknown' : free ? 'available' : 'taken');
    }, 350);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.saving() || this.nick() === 'invalid' || this.nick() === 'taken' || this.nick() === 'checking') return;
    this.saving.set(true);
    const r = await this.identity.save({ username: this.username(), fullName: this.fullName(), city: this.city(), bio: this.bio() });
    this.saving.set(false);
    this.isError.set(!r.ok);
    this.message.set(r.ok ? 'Perfil guardado.' : r.error);
    if (r.ok) {
      this.touched = false;
      this.nick.set('idle');
    } else if (r.error.includes('nick ya está en uso')) {
      this.nick.set('taken');
    }
  }

  protected async pick(value: string | null): Promise<void> {
    if (this.avatarBusy()) return;
    this.avatarBusy.set(true);
    const r = await this.identity.setAvatar(value);
    this.avatarBusy.set(false);
    this.avatarError.set(!r.ok);
    this.avatarMsg.set(r.ok ? '' : r.error);
  }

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
