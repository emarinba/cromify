import { Injectable, signal } from '@angular/core';

/**
 * Perfil de demostración: solo un nombre visible ficticio, en memoria mientras la aplicación siga abierta.
 * Sin identidad, sin cuenta y sin persistencia. Es independiente de las cantidades y de las preferencias por álbum.
 */
@Injectable({ providedIn: 'root' })
export class DemoProfileStore {
  private readonly name = signal('Coleccionista demo');
  readonly displayName = this.name.asReadonly();

  setDisplayName(value: string): void {
    this.name.set(value);
  }
}
