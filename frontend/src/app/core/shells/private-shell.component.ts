import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-private-shell',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <main id="main-content" tabindex="-1">
      <h1>Zona privada</h1>
      <router-outlet />
    </main>
  `
})
export class PrivateShellComponent {}
