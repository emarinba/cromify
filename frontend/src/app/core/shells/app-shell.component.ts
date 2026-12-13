import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppNavComponent } from './app-nav.component';

/** Marco de la aplicación: navegación persistente y área de contenido. */
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, AppNavComponent],
  template: `
    <app-nav />
    <main id="main-content" tabindex="-1">
      <div class="content"><router-outlet /></div>
    </main>
  `,
  styles: [
    `
      :host {
        display: block;
        min-height: 100vh;
      }

      main {
        width: auto;
        margin: 0;
        padding: var(--kr-space-5) var(--kr-page-margin) calc(4rem + env(safe-area-inset-bottom) + var(--kr-space-6));
      }

      main:focus {
        outline: none;
      }

      .content {
        max-width: 72.5rem;
        margin-inline: auto;
      }

      @media (min-width: 48rem) {
        main {
          padding-block: var(--kr-space-8);
          padding-inline-start: calc(6rem + var(--kr-page-margin));
        }
      }

      @media (min-width: 75rem) {
        main {
          padding-inline-start: calc(16rem + var(--kr-page-margin));
        }
      }
    `
  ]
})
export class AppShellComponent {}
