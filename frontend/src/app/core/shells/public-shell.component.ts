import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-public-shell',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <main>
      <h1>Zona pública</h1>
      <router-outlet />
    </main>
  `
})
export class PublicShellComponent {}
