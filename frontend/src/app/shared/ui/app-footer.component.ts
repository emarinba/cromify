import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SupportLinkComponent } from './support-link.component';

/** Pie público de Kromly: enlaces legales y aviso de independencia. */
@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink, SupportLinkComponent],
  template: `
    <footer class="foot">
      <nav aria-label="Información legal y contacto">
        <a routerLink="/aviso-legal">Aviso legal</a>
        <a routerLink="/privacidad">Privacidad</a>
        <a routerLink="/cookies">Cookies</a>
        <a routerLink="/contacto">Contacto</a>
      </nav>
      <app-support-link class="support" label="Invítame a un café" />
      <p>© {{ year }} Kromly · Hecho para coleccionistas</p>
    </footer>
  `,
  styles: [
    `
      :host { display: block; }
      .foot { box-sizing: border-box; padding: 1.5rem 1rem 2rem; text-align: center; color: #51607d; font-size: 0.875rem; border-top: 1px solid #e6e3d6; }
      nav { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.25rem 1.25rem; }
      a { display: inline-flex; align-items: center; min-height: 2.75rem; color: #1d4fd7; text-decoration: none; }
      a:hover { text-decoration: underline; }
      a:focus-visible { outline: 3px solid #1d4fd7; outline-offset: 2px; }
      .support { margin-block-start: 0.5rem; }
      p { margin: 0.25rem 0 0; }
    `
  ]
})
export class AppFooterComponent {
  protected readonly year = new Date().getFullYear();
}
