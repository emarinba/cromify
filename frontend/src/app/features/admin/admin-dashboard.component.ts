import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthSessionService } from '../../core/auth/auth-session.service';
import { AdminDataService, AdminStats } from './admin-data.service';
import { ADMIN_CSS } from './admin-styles';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (error()) {
      <p class="alert alert--error" role="alert">{{ error() }}</p>
    }

    <ul class="kpis" aria-label="Indicadores">
      <li class="card">
        <p class="label">Álbumes en catálogo</p>
        <p class="value">{{ show(stats()?.albums) }}</p>
      </li>
      <li class="card">
        <p class="label">Publicados · borradores</p>
        <p class="value">{{ show(stats()?.published) }} <span>·</span> {{ draftCount() }}</p>
      </li>
      <li class="card">
        <p class="label">Cromos totales</p>
        <p class="value">{{ show(stats()?.stickers) }}</p>
      </li>
      @if (auth.isSuperAdmin()) {
        <li class="card card--accent">
          <p class="label">Usuarios registrados</p>
          <p class="value">{{ show(stats()?.users) }}</p>
        </li>
        <li class="card card--accent">
          <p class="label">Administradores activos</p>
          <p class="value">{{ show(stats()?.admins) }}</p>
        </li>
      }
    </ul>

    <h2>Accesos rápidos</h2>
    <div class="quick">
      <a class="card link" routerLink="/admin/albums">
        <strong>Gestión de álbumes</strong>
        <span class="muted">Revisa el catálogo y crea o edita álbumes.</span>
      </a>
      @if (auth.isSuperAdmin()) {
        <a class="card link" routerLink="/admin/users">
          <strong>Usuarios y roles</strong>
          <span class="muted">Promueve o revoca administradores.</span>
        </a>
      }
    </div>
  `,
  styles: [
    ADMIN_CSS,
    `
      .kpis { display: grid; grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr)); gap: var(--kr-space-3); margin: 0 0 var(--kr-space-6); padding: 0; list-style: none; }
      .label { margin: 0; font-size: 0.8125rem; color: var(--kr-muted); }
      .value { margin: var(--kr-space-1) 0 0; font-family: var(--kr-font-display); font-size: 1.75rem; font-weight: 700; color: var(--kr-blue-900); }
      .value span { color: var(--kr-line-strong); }
      .card--accent { border-inline-start: 4px solid var(--kr-orange-500); }
      .quick { display: grid; grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); gap: var(--kr-space-3); margin-block-start: var(--kr-space-3); }
      .link { display: flex; flex-direction: column; gap: var(--kr-space-1); color: var(--kr-ink); text-decoration: none; }
      .link strong { font-family: var(--kr-font-display); color: var(--kr-blue-700); }
      .link:hover { border-color: var(--kr-blue-600); box-shadow: var(--kr-shadow-hover); }
    `
  ]
})
export class AdminDashboardComponent implements OnInit {
  protected readonly auth = inject(AuthSessionService);
  private readonly data = inject(AdminDataService);

  protected readonly stats = signal<AdminStats | null>(null);
  protected readonly error = signal('');

  async ngOnInit(): Promise<void> {
    const result = await this.data.loadStats(this.auth.isSuperAdmin());
    if (result.ok) this.stats.set(result.value);
    else this.error.set(result.error);
  }

  protected show(value: number | null | undefined): string {
    return typeof value === 'number' ? String(value) : '—';
  }

  protected draftCount(): string {
    const stats = this.stats();
    return stats ? String(stats.albums - stats.published) : '—';
  }
}
