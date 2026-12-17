import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ScrollToTopComponent } from './shared/ui/scroll-to-top.component';
import { ToastHostComponent } from './shared/toast/toast-host.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ScrollToTopComponent, ToastHostComponent],
  template: `
    <a class="skip-link" href="#main-content">Saltar al contenido principal</a>
    <router-outlet />
    <app-scroll-to-top />
    <app-toast-host />
  `
})
export class AppComponent {}
