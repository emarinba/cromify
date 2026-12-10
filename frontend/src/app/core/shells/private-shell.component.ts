import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-private-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <main id="main-content" tabindex="-1">
      <h1>Zona privada</h1>
      <nav aria-label="Zona privada">
        <a
          routerLink="/private"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: true }"
          >Mi espacio</a
        >
        <a routerLink="/private/profile" routerLinkActive="active" ariaCurrentWhenActive="page">Perfil y ajustes</a>
      </nav>
      <router-outlet />
    </main>
  `,
  styles: [
    `
      nav {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem 1.5rem;
        margin-block-end: 1rem;
      }

      nav a {
        display: inline-flex;
        align-items: center;
        min-height: 2.75rem;
      }

      nav a.active {
        font-weight: 700;
      }
    `
  ]
})
export class PrivateShellComponent {}
