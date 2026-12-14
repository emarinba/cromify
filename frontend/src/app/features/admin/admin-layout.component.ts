import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthSessionService } from '../../core/auth/auth-session.service';
import { BrandLogoComponent } from '../../shared/ui/brand-logo/brand-logo.component';

/** Marco de `/admin`: cabecera con la identidad Kromly y subnavegación entre secciones. */
@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [BrandLogoComponent, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <section aria-labelledby="admin-heading">
      <header class="head">
        <app-brand-logo variant="icon" size="md" />
        <div>
          <p class="eyebrow">Kromly · Administración</p>
          <h1 id="admin-heading">Panel de administración</h1>
        </div>
        <span class="role" [class.role--super]="auth.isSuperAdmin()">{{ auth.isSuperAdmin() ? 'Super Admin' : 'Admin' }}</span>
      </header>

      <nav class="tabs" aria-label="Secciones de administración">
        <a routerLink="/admin" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">Resumen</a>
        <a routerLink="/admin/albums" routerLinkActive="active" ariaCurrentWhenActive="page">Álbumes</a>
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
      .mark { display: flex; align-items: center; justify-content: center; flex: none; width: 2.5rem; aspect-ratio: 3 / 4; font-family: var(--kr-font-display); font-size: 1.25rem; font-weight: 700; color: #fff; background: var(--kr-blue-600); border-radius: 0.375rem; box-shadow: 3px 3px 0 var(--kr-orange-500); }
      .eyebrow { margin: 0; font-size: 0.75rem; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--kr-orange-600); }
      h1 { margin: 0; }
      .role { margin-inline-start: auto; padding: 0.125rem var(--kr-space-3); font-size: 0.75rem; font-weight: 600; color: var(--kr-blue-700); background: var(--kr-blue-100); border-radius: var(--kr-radius-full); }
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
