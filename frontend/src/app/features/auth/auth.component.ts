import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AuthResult, AuthSessionService } from '../../core/auth/auth-session.service';
import { isSafeReturnUrl, rememberReturnUrl, takeReturnUrl } from '../../core/auth/return-url';
import { BrandLogoComponent } from '../../shared/ui/brand-logo/brand-logo.component';

type Mode = 'registro' | 'login';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Acceso y registro. El modo viene de `?modo=registro|login` (por defecto, registro). */
@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [BrandLogoComponent, RouterLink],
  template: `
    <main id="main-content" tabindex="-1">
      <a class="back" routerLink="/">← Volver a Kromly</a>

      <div class="card">
        <a class="brand" routerLink="/" aria-label="Kromly, inicio">
          <app-brand-logo size="lg" subtitle="Tu álbum digital" />
        </a>

        <h1>{{ registering() ? 'Crea tu cuenta' : 'Bienvenido de nuevo' }}</h1>

        <div class="tabs" role="group" aria-label="Acceso">
          <a class="tab" routerLink="/entrar" [queryParams]="{ modo: 'registro' }" [attr.aria-current]="registering() ? 'page' : null">
            Crear cuenta
          </a>
          <a class="tab" routerLink="/entrar" [queryParams]="{ modo: 'login' }" [attr.aria-current]="!registering() ? 'page' : null">
            Iniciar sesión
          </a>
        </div>

        @if (registering()) {
          <div class="legal">
            <label class="legal-check">
              <input type="checkbox" [checked]="accepted()" [attr.aria-invalid]="legalError() ? 'true' : null" [attr.aria-describedby]="legalError() ? 'auth-legal-error' : null" (change)="accepted.set($any($event.target).checked)" />
              <span>
                He leído y acepto el <a routerLink="/aviso-legal" target="_blank">Aviso legal</a>, la
                <a routerLink="/privacidad" target="_blank">Política de privacidad</a> y la
                <a routerLink="/cookies" target="_blank">Política de cookies</a>.
              </span>
            </label>
            @if (legalError(); as message) {
              <p id="auth-legal-error" class="error" role="alert">{{ message }}</p>
            }
          </div>
        }

        <button type="button" class="google" [disabled]="busy()" (click)="google()">
          <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false">
            <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.2 5.5-4.7 7.2l7.5 5.8c4.4-4.1 7-10.1 7-17.5z" />
            <path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z" />
            <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
          </svg>
          Continuar con Google
        </button>

        <p class="or"><span>o con tu correo</span></p>

        <form novalidate (submit)="submit($event)">
          <div class="field">
            <label for="auth-email">Correo electrónico</label>
            <input
              id="auth-email"
              type="email"
              inputmode="email"
              autocomplete="email"
              placeholder="tu@correo.com"
              [value]="email()"
              [attr.aria-invalid]="emailError() ? 'true' : null"
              [attr.aria-describedby]="emailError() ? 'auth-email-error' : null"
              (input)="email.set($any($event.target).value)"
            />
            @if (emailError(); as message) {
              <p id="auth-email-error" class="error">{{ message }}</p>
            }
          </div>

          <div class="field">
            <label for="auth-password">Contraseña</label>
            <div class="password">
              <input
                id="auth-password"
                [type]="showPassword() ? 'text' : 'password'"
                [attr.autocomplete]="registering() ? 'new-password' : 'current-password'"
                [value]="password()"
                [attr.aria-invalid]="passwordError() ? 'true' : null"
                [attr.aria-describedby]="passwordError() ? 'auth-password-error' : registering() ? 'auth-password-hint' : null"
                (input)="password.set($any($event.target).value)"
              />
              <button
                type="button"
                class="toggle"
                [attr.aria-pressed]="showPassword()"
                (click)="showPassword.set(!showPassword())"
              >
                {{ showPassword() ? 'Ocultar' : 'Mostrar' }}
                <span class="kr-visually-hidden"> contraseña</span>
              </button>
            </div>
            @if (passwordError(); as message) {
              <p id="auth-password-error" class="error">{{ message }}</p>
            } @else if (registering()) {
              <p id="auth-password-hint" class="hint">Mínimo 8 caracteres.</p>
            }
          </div>

          @if (infoMessage(); as info) {
            <p class="form-info" role="status">{{ info }}</p>
          }
          @if (formError(); as message) {
            <p class="error form-error" role="alert">{{ message }}</p>
          }

          <button type="submit" class="kr-btn kr-btn--primary submit" [disabled]="busy()">
            {{ registering() ? 'Crear cuenta' : 'Iniciar sesión' }}
          </button>
        </form>

        <p class="switch">
          @if (registering()) {
            ¿Ya tienes cuenta? <a routerLink="/entrar" [queryParams]="{ modo: 'login' }">Inicia sesión</a>
          } @else {
            ¿Eres nuevo? <a routerLink="/entrar" [queryParams]="{ modo: 'registro' }">Crea tu cuenta gratis</a>
          }
        </p>
      </div>
    </main>
  `,
  styles: [
    `
      :host {
        display: block;
        min-height: 100vh;
        color: #0f1b33;
        background: #f6f5f0;
      }

      main {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1rem;
        max-width: 28rem;
        margin-inline: auto;
        padding: 1rem 1rem 3rem;
      }

      main:focus {
        outline: none;
      }

      .back {
        display: inline-flex;
        align-items: center;
        align-self: flex-start;
        min-height: 2.75rem;
        font-weight: 500;
        color: #1d4fd7;
        text-decoration: none;
      }

      .back:hover {
        text-decoration: underline;
      }

      .card {
        box-sizing: border-box;
        width: 100%;
        padding: 1.5rem 1.25rem;
        background: #fff;
        border: 1px solid #e6e3d6;
        border-radius: 1.5rem;
        box-shadow: 0 12px 28px -12px rgba(15, 27, 51, 0.25);
      }

      .brand {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        font-family: var(--kr-font-display);
        font-size: 1.125rem;
        font-weight: 700;
        color: #0f1b33;
        text-decoration: none;
      }

      .mark {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 2rem;
        height: 2rem;
        color: #fff;
        background: #1d4fd7;
        border-radius: 0.5rem;
      }

      h1 {
        margin: 1rem 0;
        font-family: var(--kr-font-display);
        font-size: 1.5rem;
        line-height: 1.3;
      }

      .tabs {
        display: flex;
        gap: 0.25rem;
        padding: 0.25rem;
        background: #efede3;
        border-radius: 0.875rem;
      }

      .tab {
        display: flex;
        flex: 1;
        align-items: center;
        justify-content: center;
        min-height: 2.5rem;
        font-size: 0.9375rem;
        color: #0f1b33;
        text-decoration: none;
        border-radius: 0.625rem;
      }

      .tab[aria-current='page'] {
        font-weight: 600;
        color: #1740b8;
        background: #fff;
        box-shadow: 0 1px 3px rgba(15, 27, 51, 0.15);
      }

      .google {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.625rem;
        box-sizing: border-box;
        width: 100%;
        min-height: 3rem;
        margin-block-start: 1.25rem;
        font: inherit;
        font-weight: 600;
        color: #0f1b33;
        cursor: pointer;
        background: #fff;
        border: 1px solid #7c8aa6;
        border-radius: 0.75rem;
      }

      .google:hover:not(:disabled) {
        background: #f5f7fb;
      }

      .or {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        margin: 1.25rem 0;
        font-size: 0.8125rem;
        color: #51607d;
      }

      .or::before,
      .or::after {
        flex: 1;
        height: 1px;
        content: '';
        background: #e3e8f2;
      }

      .field {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        margin-block-end: 1rem;
      }

      label {
        font-size: 0.875rem;
        font-weight: 600;
      }

      input {
        box-sizing: border-box;
        width: 100%;
        min-height: 2.75rem;
        padding: 0 0.75rem;
        font: inherit;
        color: #0f1b33;
        background: #fff;
        border: 1px solid #7c8aa6;
        border-radius: 0.75rem;
      }

      input[aria-invalid='true'] {
        border-color: #c02626;
      }

      .password {
        position: relative;
      }

      .password input {
        padding-inline-end: 5.5rem;
      }

      .toggle {
        position: absolute;
        inset-block: 0;
        inset-inline-end: 0;
        min-width: 5rem;
        padding: 0 0.75rem;
        font: inherit;
        font-size: 0.875rem;
        font-weight: 600;
        color: #1d4fd7;
        cursor: pointer;
        background: none;
        border: 0;
      }

      .form-info {
        margin: 0;
        font-size: 0.8125rem;
        color: #17744a;
      }

      .error {
        margin: 0;
        font-size: 0.8125rem;
        color: #c02626;
      }

      .hint {
        margin: 0;
        font-size: 0.8125rem;
        color: #51607d;
      }

      .legal { margin-block-start: 1.25rem; }

      .legal-check { display: flex; align-items: flex-start; gap: 0.625rem; font-size: 0.875rem; font-weight: 400; line-height: 1.5; }

      .legal-check input { flex: none; width: 1.25rem; min-height: 1.25rem; margin: 0.125rem 0 0; accent-color: #1d4fd7; }

      .legal-check a { color: #1d4fd7; }

      .form-error {
        margin-block-end: 0.75rem;
      }

      .submit {
        width: 100%;
        min-height: 3rem;
      }

      .submit:disabled,
      .google:disabled {
        cursor: wait;
        opacity: 0.7;
      }

      .switch {
        margin: 1.25rem 0 0;
        font-size: 0.9375rem;
        text-align: center;
        color: #51607d;
      }

      .switch a {
        font-weight: 600;
        color: #1d4fd7;
      }

      a:focus-visible,
      button:focus-visible,
      input:focus-visible {
        outline: 3px solid #1d4fd7;
        outline-offset: 2px;
      }

      @media (min-width: 48rem) {
        main {
          padding-block-start: 3rem;
        }

        .card {
          padding: 2rem;
        }
      }
    `
  ]
})
export class AuthComponent {
  private readonly auth = inject(AuthSessionService);
  private readonly router = inject(Router);

  constructor() {
    // El destino llega por `?returnUrl=` y se guarda: cambiar entre «Entrar» y «Crear cuenta» no lo pierde.
    const requested = inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl');
    if (isSafeReturnUrl(requested)) rememberReturnUrl(requested);
  }

  protected readonly mode = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((params): Mode => (params.get('modo') === 'login' ? 'login' : 'registro'))),
    { initialValue: 'registro' as Mode }
  );
  protected readonly registering = computed(() => this.mode() === 'registro');

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly showPassword = signal(false);
  protected readonly submitted = signal(false);
  protected readonly busy = signal(false);
  protected readonly serverError = signal<string | null>(null);

  protected readonly emailError = computed(() => {
    if (!this.submitted()) return null;
    const value = this.email().trim();
    if (!value) return 'Escribe tu correo electrónico.';
    return EMAIL_PATTERN.test(value) ? null : 'Escribe un correo válido, por ejemplo tu@correo.com.';
  });

  protected readonly passwordError = computed(() => {
    if (!this.submitted()) return null;
    const value = this.password();
    if (!value) return 'Escribe tu contraseña.';
    return this.registering() && value.length < 8 ? 'La contraseña debe tener al menos 8 caracteres.' : null;
  });

  protected readonly accepted = signal(false);
  protected readonly legalAttempted = signal(false);
  protected readonly legalError = computed(() =>
    this.registering() && this.legalAttempted() && !this.accepted() ? 'Debes aceptar las condiciones legales para crear tu cuenta.' : null
  );

  protected readonly infoMessage = signal<string | null>(null);
  protected readonly formError = computed(() => this.serverError());

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.submitted.set(true);
    this.serverError.set(null);
    this.infoMessage.set(null);
    this.legalAttempted.set(true);
    if (this.emailError() || this.passwordError() || this.legalError()) return;
    this.busy.set(true);
    const result: AuthResult = this.registering()
      ? await this.auth.registerWithEmail(this.email(), this.password())
      : await this.auth.loginWithEmail(this.email(), this.password());
    this.busy.set(false);
    if (!result.ok) this.serverError.set(result.error);
    else if (result.pendingConfirmation) this.infoMessage.set(result.message);
    else await this.router.navigateByUrl(takeReturnUrl() ?? '/colecciones');
  }

  protected async google(): Promise<void> {
    this.legalAttempted.set(true);
    if (this.legalError()) return;
    this.busy.set(true);
    this.serverError.set(null);
    const result = await this.auth.loginWithGoogle();
    this.busy.set(false);
    if (!result.ok) {
      this.serverError.set(result.error);
    } else if (!this.auth.redirectsToProvider) {
      // Modo local: la sesión ya existe. Con Supabase el navegador sale hacia Google y, al volver,
      // `AuthSessionService` consume el destino guardado; aquí no se toca para no perderlo.
      await this.router.navigateByUrl(takeReturnUrl() ?? '/colecciones');
    }
  }
}
