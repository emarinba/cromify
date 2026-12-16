import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { BrandLogoComponent } from '../../shared/ui/brand-logo/brand-logo.component';
import { AppFooterComponent } from '../../shared/ui/app-footer.component';

/** Marco común de las páginas legales: barra superior, navegación cruzada, texto legible y pie. */
@Component({
  selector: 'app-legal-page',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, BrandLogoComponent, AppFooterComponent],
  template: `
    <header class="bar">
      <a class="brand" routerLink="/" aria-label="Kromly, inicio"><app-brand-logo size="sm" /></a>
      <a class="home" routerLink="/">← Volver a Kromly</a>
    </header>
    <main id="main-content" tabindex="-1">
      <nav class="tabs" aria-label="Información y ayuda">
        <a routerLink="/aviso-legal" routerLinkActive="on" ariaCurrentWhenActive="page">Aviso legal</a>
        <a routerLink="/privacidad" routerLinkActive="on" ariaCurrentWhenActive="page">Privacidad</a>
        <a routerLink="/cookies" routerLinkActive="on" ariaCurrentWhenActive="page">Cookies</a>
        <a routerLink="/contacto" routerLinkActive="on" ariaCurrentWhenActive="page">Contacto</a>
      </nav>
      <article>
        <h1>{{ heading() }}</h1>
        <p class="updated">Última actualización: diciembre de 2026</p>
        <ng-content />
      </article>
    </main>
    <app-footer />
  `,
  styles: [
    `
      :host { display: block; min-height: 100vh; color: #0f1b33; background: #f6f5f0; }
      .bar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.5rem 1rem; background: #fff; border-bottom: 1px solid #e6e3d6; }
      .brand { display: inline-flex; color: inherit; text-decoration: none; }
      .home { display: inline-flex; align-items: center; min-height: 2.75rem; font-weight: 500; color: #1d4fd7; text-decoration: none; }
      .home:hover { text-decoration: underline; }
      main { box-sizing: border-box; max-width: 760px; margin-inline: auto; padding: 1.25rem 1rem 2.5rem; }
      main:focus { outline: none; }
      .tabs { display: flex; gap: 0.25rem; padding: 0.25rem; margin-block-end: 1.25rem; background: #efede3; border-radius: 0.875rem; }
      .tabs a { display: flex; flex: 1; align-items: center; justify-content: center; min-height: 2.5rem; padding-inline: 0.25rem; font-size: 0.875rem; color: #0f1b33; text-decoration: none; border-radius: 0.625rem; }
      .tabs a.on { font-weight: 600; color: #1740b8; background: #fff; box-shadow: 0 1px 3px rgba(15, 27, 51, 0.15); }
      a:focus-visible { outline: 3px solid #1d4fd7; outline-offset: 2px; }
      article { padding: 1.25rem; line-height: 1.65; background: #fff; border: 1px solid #e6e3d6; border-radius: 1.25rem; overflow-wrap: anywhere; }
      h1 { margin: 0; font-family: var(--kr-font-display); font-size: 1.625rem; line-height: 1.3; }
      .updated { margin: 0.25rem 0 1rem; font-size: 0.875rem; color: #51607d; }
      article ::ng-deep h2 { margin: 1.75rem 0 0.5rem; font-size: 1.1875rem; line-height: 1.4; }
      article ::ng-deep p, article ::ng-deep ul { margin: 0.5rem 0; }
      article ::ng-deep ul { padding-inline-start: 1.25rem; }
      article ::ng-deep li { margin-block: 0.25rem; }
      article ::ng-deep a { color: #1d4fd7; }
      article ::ng-deep .table-wrap { overflow-x: auto; }
      article ::ng-deep table { width: 100%; min-width: 34rem; border-collapse: collapse; font-size: 0.875rem; line-height: 1.45; }
      article ::ng-deep th, article ::ng-deep td { padding: 0.5rem; text-align: start; vertical-align: top; border: 1px solid #e3e8f2; }
      article ::ng-deep th { background: #f5f7fb; }
      @media (min-width: 48rem) { article { padding: 2rem 2.25rem; } main { padding-block-start: 2rem; } }
    `
  ]
})
export class LegalPageComponent {
  readonly heading = input.required<string>();
}
