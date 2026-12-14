import { Component, OnInit, inject, signal } from '@angular/core';
import { AuthSessionService, UserRole } from '../../core/auth/auth-session.service';
import { AdminDataService, AdminProfile } from './admin-data.service';
import { ADMIN_CSS } from './admin-styles';

const ROLE_LABEL: Record<UserRole, string> = { superadmin: 'Super Admin', admin: 'Admin', user: 'Usuario' };

/** Usuarios y roles (solo superadmin; protegida por `superAdminGuard`). */
@Component({
  selector: 'app-admin-users',
  standalone: true,
  template: `
    <header class="kr-page-header">
      <div>
        <h2>Usuarios y roles</h2>
        @if (state() === 'ready') {
          <p class="kr-count">{{ users().length === 1 ? '1 usuario' : users().length + ' usuarios' }}</p>
        }
      </div>
    </header>

    @if (feedback()) {
      <p class="alert" [class.alert--error]="feedbackError()" [class.alert--ok]="!feedbackError()" [attr.role]="feedbackError() ? 'alert' : 'status'">{{ feedback() }}</p>
    }

    @switch (state()) {
      @case ('loading') {
        <p class="muted" role="status">Cargando usuarios…</p>
      }
      @case ('error') {
        <p class="alert alert--error" role="alert">{{ error() }}</p>
        <button type="button" class="kr-btn kr-btn--secondary" (click)="load()">Reintentar</button>
      }
      @default {
        <ul class="list">
          @for (user of users(); track user.id) {
            <li class="card item">
              <span class="avatar" aria-hidden="true">
                @if (user.avatarUrl) {
                  <img [src]="user.avatarUrl" alt="" referrerpolicy="no-referrer" />
                } @else {
                  {{ initials(user) }}
                }
              </span>
              <div class="info">
                <p class="name">{{ user.name }}</p>
                <p class="muted">{{ user.email || 'Sin correo' }} · Alta {{ joined(user) }}</p>
              </div>
              <span class="badge badge--{{ user.role }}">{{ label(user.role) }}</span>

              <div class="control">
                @if (user.role === 'superadmin') {
                  <span class="protected">Protegido</span>
                } @else if (confirming() === user.id) {
                  <span class="ask" role="group" [attr.aria-label]="'Confirmar cambio para ' + user.name">
                    {{ user.role === 'user' ? '¿Hacer admin?' : '¿Quitar admin?' }}
                  </span>
                  <button type="button" class="kr-btn kr-btn--small" [class.kr-btn--primary]="user.role === 'user'" [class.kr-btn--danger]="user.role === 'admin'" [disabled]="busy()" (click)="apply(user)">Confirmar</button>
                  <button type="button" class="kr-btn kr-btn--secondary kr-btn--small" [disabled]="busy()" (click)="confirming.set(null)">Cancelar</button>
                } @else if (user.role === 'user') {
                  <button type="button" class="kr-btn kr-btn--secondary kr-btn--small" [disabled]="busy()" (click)="confirming.set(user.id)">Promover a admin</button>
                } @else {
                  <button type="button" class="kr-btn kr-btn--danger kr-btn--small" [disabled]="busy()" (click)="confirming.set(user.id)">Revocar admin</button>
                }
              </div>
            </li>
          }
        </ul>
      }
    }
  `,
  styles: [
    ADMIN_CSS,
    `
      .list { display: grid; gap: var(--kr-space-3); margin: 0; padding: 0; list-style: none; }
      .item { display: flex; align-items: center; flex-wrap: wrap; gap: var(--kr-space-3); }
      .avatar { display: flex; align-items: center; justify-content: center; flex: none; width: 2.75rem; height: 2.75rem; overflow: hidden; font-family: var(--kr-font-display); font-weight: 700; color: #fff; background: var(--kr-blue-600); border-radius: 50%; }
      .avatar img { width: 100%; height: 100%; object-fit: cover; }
      .info { flex: 1; min-width: 10rem; }
      .name { margin: 0; font-family: var(--kr-font-display); font-weight: 600; }
      .control { display: flex; align-items: center; flex-wrap: wrap; gap: var(--kr-space-2); }
      .ask { font-size: 0.8125rem; font-weight: 600; color: var(--kr-ink); }
      .protected { font-size: 0.8125rem; font-weight: 600; color: var(--kr-orange-600); }
    `
  ]
})
export class AdminUsersComponent implements OnInit {
  private readonly data = inject(AdminDataService);
  private readonly auth = inject(AuthSessionService);

  protected readonly users = signal<readonly AdminProfile[]>([]);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal('');
  protected readonly confirming = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly feedback = signal('');
  protected readonly feedbackError = signal(false);

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    const result = await this.data.listProfiles();
    if (result.ok) {
      this.users.set(result.value);
      this.state.set('ready');
    } else {
      this.error.set(result.error);
      this.state.set('error');
    }
  }

  protected label(role: UserRole): string {
    return ROLE_LABEL[role];
  }

  protected initials(user: AdminProfile): string {
    const parts = user.name.split(/\s+/).filter(Boolean);
    const letters = parts.length > 1 ? (parts[0]?.charAt(0) ?? '') + (parts[1]?.charAt(0) ?? '') : user.name.slice(0, 2);
    return letters.toUpperCase() || '?';
  }

  protected joined(user: AdminProfile): string {
    if (!user.createdAt) return '—';
    const date = new Date(user.createdAt);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  protected async apply(user: AdminProfile): Promise<void> {
    // Defensa en profundidad: la UI no ofrece estos casos y la base de datos los rechaza.
    if (this.busy() || user.role === 'superadmin' || user.id === this.auth.currentUser()?.id) return;
    const target: 'user' | 'admin' = user.role === 'user' ? 'admin' : 'user';
    this.busy.set(true);
    const result = await this.data.setRole(user.id, target);
    this.busy.set(false);
    this.confirming.set(null);
    if (!result.ok) {
      this.feedbackError.set(true);
      this.feedback.set(result.error);
      return;
    }
    this.users.update((list) => list.map((u) => (u.id === user.id ? { ...u, role: result.value } : u)));
    this.feedbackError.set(false);
    this.feedback.set(
      target === 'admin' ? `${user.name} ahora es administrador.` : `Se ha revocado el acceso de administrador a ${user.name}.`
    );
  }
}
