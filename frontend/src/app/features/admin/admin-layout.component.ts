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
      :host { display: block; min-width: 0; max-width: 100%; }
      /* Móvil: misma fila de 2,5 rem, mismo margen y misma tipografía + barrita naranja que `.kr-page-header`, para que el título no salte al cambiar de página. Escritorio (≥ 48rem): título y etiqueta de rol ocultos visualmente (siguen para lectores de pantalla); las pestañas son la cabecera funcional y el rol vive en el pie del menú. */
      .head { display: flex; align-items: center; min-height: 2.5rem; margin: 0 0 0.75rem; }
      h1 { display: flex; gap: 0.5rem; align-items: center; margin: 0; font-size: 1.25rem; font-weight: 700; line-height: 1.2; letter-spacing: -0.02em; color: var(--brand-primary, #1e3a8a); }
      h1::before { flex: none; width: 3px; height: 1rem; content: ''; background: var(--brand-accent, #f97316); border-radius: 2px; }
      @media (min-width: 48rem) {
        .head { position: absolute; width: 1px; height: 1px; min-height: 0; margin: 0; overflow: hidden; white-space: nowrap; clip-path: inset(50%); }
      }
      .role { display: inline-flex; align-items: center; justify-content: center; text-align: center; line-height: 1.15; margin-inline-start: auto; padding: 0.25rem 0.625rem; font-size: 0.75rem; font-weight: 600; color: var(--kr-blue-700); background: var(--kr-blue-100); border-radius: var(--kr-radius-full); }
      .role--super { color: #fff; background: var(--kr-orange-600); }
      /* El rol no se duplica en móvil: vive en el pie del menú de escritorio. */
      .role { display: none; }
      /* Control segmentado: en móvil, si no caben, se desliza en horizontal sin barra de scroll visible. */
      .tabs { box-sizing: border-box; display: flex; gap: 0.25rem; align-items: stretch; min-width: 0; max-width: 100%; margin-block-end: var(--kr-space-5); padding: 0.25rem; overflow-x: auto; overflow-y: hidden; overscroll-behavior-x: contain; -webkit-overflow-scrolling: touch; scrollbar-width: none; -ms-overflow-style: none; background: var(--kr-blue-100); border-radius: var(--kr-radius-full); }
      .tabs::-webkit-scrollbar { display: none; width: 0; height: 0; }
      .tabs a { flex: 1 0 auto; display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; min-height: 2.75rem; padding: 0 var(--kr-space-4); font-size: 0.9375rem; font-weight: 600; line-height: 1.2; color: var(--kr-muted); text-decoration: none; white-space: nowrap; border-radius: var(--kr-radius-full); transition: color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease; }
      .tabs a:hover { color: var(--kr-blue-700); background: rgba(255, 255, 255, 0.6); }
      .tabs a:focus-visible { outline: 3px solid var(--kr-blue-600); outline-offset: -3px; }
      .tabs a.active { font-weight: 700; color: var(--kr-blue-700); background: var(--kr-surface); box-shadow: 0 1px 3px rgba(15, 27, 51, 0.18), inset 0 -3px 0 var(--kr-orange-500); }
      @media (max-width: 30rem) { .tabs a { padding-inline: var(--kr-space-3); font-size: 0.875rem; } }
      /* Escritorio: el control se ajusta a su contenido en lugar de estirarse. */
      @media (min-width: 48rem) { .tabs { width: fit-content; } .tabs a { flex: 0 0 auto; padding-inline: var(--kr-space-5); } }
      @media (prefers-reduced-motion: reduce) { .tabs a { transition: none; } }
    `
  ]
})
export class AdminLayoutComponent {
  protected readonly auth = inject(AuthSessionService);
}
