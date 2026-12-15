import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ScrollToTopComponent } from './shared/ui/scroll-to-top.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ScrollToTopComponent],
  template: `
    <a class="skip-link" href="#main-content">Saltar al contenido principal</a>
    <router-outlet />
    <app-scroll-to-top />
  `
})
export class AppComponent {}
