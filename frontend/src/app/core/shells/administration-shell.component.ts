import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-administration-shell',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <main>
      <h1>Zona de administración</h1>
      <router-outlet />
    </main>
  `
})
export class AdministrationShellComponent {}
