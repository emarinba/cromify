import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthSessionService } from '../auth/auth-session.service';
import { AppNavComponent } from './app-nav.component';
import { BrandLogoComponent } from '../../shared/ui/brand-logo/brand-logo.component';

/** Marco de la aplicación: navegación persistente y área de contenido. */
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [BrandLogoComponent, RouterOutlet, RouterLink, AppNavComponent],
  template: `
    @if (auth.isAuthenticated()) {
      <app-nav />
    } @else {
      <header class="public-bar">
        <a class="brand" routerLink="/" aria-label="Kromly, ir al inicio">
          <app-brand-logo size="md" />
        </a>
        <nav class="actions" aria-label="Acceso">
          <a class="kr-btn kr-btn--secondary" routerLink="/entrar" [queryParams]="{ modo: 'login' }">Entrar</a>
          <a class="kr-btn kr-btn--primary" routerLink="/entrar" [queryParams]="{ modo: 'registro' }">Crear cuenta</a>
        </nav>
      </header>
    }
    <main id="main-content" tabindex="-1" [class.visitor]="!auth.isAuthenticated()">
      <div class="content"><router-outlet /></div>
    </main>
  `,
  styles: [
    `
      :host {
        display: block;
        min-height: 100vh;
      }

      .public-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--kr-space-3);
        padding: var(--kr-space-3) var(--kr-page-margin);
        background: var(--kr-surface);
        border-block-end: 1px solid var(--kr-line);
      }

      .brand {
        display: inline-flex;
        align-items: center;
        gap: var(--kr-space-2);
        font-family: var(--kr-font-display);
        font-size: 1.125rem;
        font-weight: 700;
        color: var(--kr-blue-900);
        text-decoration: none;
      }

      .mark {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 2rem;
        height: 2rem;
        color: #fff;
        background: var(--kr-blue-600);
        border-radius: var(--kr-radius-sm);
      }

      .actions {
        display: flex;
        gap: var(--kr-space-2);
      }

      main {
        width: auto;
        margin: 0;
        /* Móvil: hueco para la cabecera fija (arriba) y la pastilla flotante (abajo). */
        padding: calc(3.25rem + env(safe-area-inset-top) + var(--kr-space-4)) var(--kr-page-margin) calc(3.75rem + 14px + env(safe-area-inset-bottom) + var(--kr-space-6));
      }

      main:focus {
        outline: none;
      }

      .content {
        max-width: 72.5rem;
        margin-inline: auto;
      }

      main.visitor {
        padding-block: var(--kr-space-5) var(--kr-space-8);
      }

      @media (min-width: 48rem) {
        main {
          padding-block: var(--kr-space-8);
          padding-inline-start: calc(6rem + var(--kr-page-margin));
        }

        main.visitor {
          padding-inline-start: var(--kr-page-margin);
        }

        .public-bar {
          padding-inline: var(--kr-space-8);
        }
      }

      @media (min-width: 75rem) {
        main {
          padding-inline-start: calc(16rem + var(--kr-page-margin));
        }

        main.visitor {
          padding-inline-start: var(--kr-page-margin);
        }
      }
    `
  ]
})
export class AppShellComponent {
  protected readonly auth = inject(AuthSessionService);
}
