import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthSessionService } from '../../core/auth/auth-session.service';

/** Marco de `/admin`: cabecera y subnavegación entre secciones. */
@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <section aria-labelledby="admin-heading">
      <header class="head">
        <h1 id="admin-heading">Panel de administración</h1>
        <span class="role" [class.role--super]="auth.isSuperAdmin()">{{ auth.isSuperAdmin() ? 'Super Admin' : 'Admin' }}</span>
      </header>

      <nav class="tabs" aria-label="Secciones de administración">
        <a routerLink="/admin" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">Resumen</a>
        <a routerLink="/admin/albums" routerLinkActive="active" ariaCurrentWhenActive="page">Álbumes</a>
        <a routerLink="/admin/requests" routerLinkActive="active" ariaCurrentWhenActive="page">Peticiones</a>
        @if (auth.isSuperAdmin()) {
          <a routerLink="/admin/users" routerLinkActive="active" ariaCurrentWhenActive="page">Usuarios y roles</a>
        }
      </nav>

      <router-outlet />
    </section>
  `,
  styles: [
    `
      :host { display: block; }
      .head { display: flex; align-items: center; gap: var(--kr-space-3); margin-block-end: var(--kr-space-4); }
      h1 { margin: 0; }
      .role { display: inline-flex; align-items: center; justify-content: center; text-align: center; line-height: 1.15; margin-inline-start: auto; padding: 0.25rem 0.625rem; font-size: 0.75rem; font-weight: 600; color: var(--kr-blue-700); background: var(--kr-blue-100); border-radius: var(--kr-radius-full); }
      .role--super { color: #fff; background: var(--kr-orange-600); }
      .tabs { display: flex; gap: var(--kr-space-1); margin-block-end: var(--kr-space-5); overflow-x: auto; border-block-end: 1px solid var(--kr-line); }
      .tabs a { display: inline-flex; align-items: center; min-height: 2.75rem; padding: 0 var(--kr-space-4); font-size: 0.9375rem; font-weight: 500; color: var(--kr-muted); text-decoration: none; white-space: nowrap; border-block-end: 3px solid transparent; margin-block-end: -1px; }
      .tabs a:hover { color: var(--kr-blue-700); }
      .tabs a.active { font-weight: 700; color: var(--kr-blue-700); border-block-end-color: var(--kr-orange-500); }
    `
  ]
})
export class AdminLayoutComponent {
  protected readonly auth = inject(AuthSessionService);
}
