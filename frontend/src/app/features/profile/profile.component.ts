import { Component, ElementRef, Injector, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoProfileStore } from './demo-profile-store';

const MAX_LENGTH = 40;

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section aria-labelledby="profile-heading">
      <a class="back-link" routerLink="/private">Volver a Mi espacio</a>
      <h2 id="profile-heading">Perfil y ajustes</h2>
      <p class="note">
        Pantalla de demostración. Datos ficticios, sin cuenta ni identidad real: el cambio solo dura mientras la
        aplicación siga abierta.
      </p>

      <form class="card" (submit)="save($event)" novalidate aria-labelledby="profile-form-heading">
        <h3 id="profile-form-heading">Nombre visible</h3>
        <p class="current">
          Nombre actual: <strong>{{ profile.displayName() }}</strong>
        </p>

        <label class="field" for="display-name">Nombre visible de usuario</label>
        <input
          #nameInput
          id="display-name"
          type="text"
          autocomplete="off"
          [maxLength]="maxLength"
          [value]="draft()"
          [attr.aria-invalid]="error() ? 'true' : null"
          [attr.aria-describedby]="error() ? 'display-name-help display-name-error' : 'display-name-help'"
          (input)="onInput($any($event.target).value)"
        />
        <p id="display-name-help" class="help">Hasta {{ maxLength }} caracteres. No puede estar vacío.</p>
        @if (error()) {
          <p id="display-name-error" class="error" role="alert">{{ error() }}</p>
        }

        <div class="actions">
          <button type="submit" class="primary">Guardar nombre</button>
          <p class="saved" role="status">{{ saved() ? '✓ Nombre guardado.' : '' }}</p>
        </div>
      </form>

      <section class="card" aria-labelledby="privacy-heading">
        <h3 id="privacy-heading">Privacidad</h3>
        <p>
          Compartir tus cromos que faltan se configura individualmente en cada álbum, desde su colección. No hay un
          ajuste global que sustituya esas decisiones.
        </p>
        <p><a routerLink="/private">Ir a Mi espacio para abrir tus colecciones</a></p>
      </section>
    </section>
  `,
  styles: [
    `
      .back-link {
        display: inline-block;
        margin-block-end: 1rem;
      }

      .note,
      .help {
        color: #5f6368;
      }

      .card {
        max-width: 32rem;
        margin-block: 1rem;
        padding: 1rem;
        border: 1px solid #5f6368;
        border-inline-start: 6px solid #1a3d7c;
        border-radius: 0.375rem;
      }

      .card h3 {
        margin: 0 0 0.5rem;
      }

      .current {
        margin: 0 0 0.75rem;
      }

      .field {
        display: block;
        margin-block-end: 0.25rem;
        font-weight: 600;
      }

      input {
        width: 100%;
        min-height: 2.75rem;
        padding: 0 0.75rem;
        font: inherit;
        color: #202124;
        background: #fff;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
        box-sizing: border-box;
      }

      input[aria-invalid='true'] {
        border: 2px solid #8c1d18;
      }

      .help {
        margin: 0.25rem 0 0;
        font-size: 0.875rem;
      }

      .error {
        margin: 0.25rem 0 0;
        font-weight: 700;
        color: #8c1d18;
      }

      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem 1rem;
        align-items: center;
        margin-block-start: 1rem;
      }

      .primary {
        min-height: 2.75rem;
        padding: 0 1.25rem;
        font: inherit;
        font-weight: 700;
        color: #fff;
        cursor: pointer;
        background: #1a3d7c;
        border: 0;
        border-radius: 999px;
      }

      .saved {
        margin: 0;
        font-weight: 700;
        color: #0b6b3a;
      }
    `
  ]
})
export class ProfileComponent {
  protected readonly profile = inject(DemoProfileStore);
  protected readonly maxLength = MAX_LENGTH;
  private readonly injector = inject(Injector);
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  protected readonly draft = signal(this.profile.displayName());
  protected readonly error = signal<string | null>(null);
  protected readonly saved = signal(false);

  onInput(value: string): void {
    this.draft.set(value);
    this.saved.set(false);
    this.error.set(null);
  }

  save(event: Event): void {
    event.preventDefault();
    const name = this.draft().trim().replace(/\s+/g, ' ');
    if (!name) {
      this.saved.set(false);
      this.error.set('Escribe un nombre visible. No puede estar vacío.');
      // Tras el render (aria-invalid y error ya presentes) el foco vuelve al campo, sin desplazar la página.
      afterNextRender(() => this.nameInput()?.nativeElement.focus({ preventScroll: true }), {
        injector: this.injector
      });
      return;
    }
    this.profile.setDisplayName(name);
    this.draft.set(name);
    this.error.set(null);
    this.saved.set(true);
  }
}
