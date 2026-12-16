import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { SupportLinkComponent } from '../../shared/ui/support-link.component';
import { AppFooterComponent } from '../../shared/ui/app-footer.component';
import { BrandLogoComponent } from '../../shared/ui/brand-logo/brand-logo.component';

/** Correo de contacto: el mismo que figura en las páginas legales. */
const CONTACT_EMAIL = 'info@kromly.es';

/** Endpoint propio (función serverless de Vercel, `api/contact.ts`) que envía el mensaje a CONTACT_EMAIL. */
const CONTACT_ENDPOINT = '/api/contact';

const REASONS = ['Duda general', 'Error o fallo técnico', 'Sugerir nueva colección', 'Otro'] as const;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_MESSAGE = 10;

interface Faq {
  readonly q: string;
  readonly a: string;
}

/** Contacto y preguntas frecuentes. Pública (visitantes y usuarios), con el mismo marco que las páginas legales. */
@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, BrandLogoComponent, AppFooterComponent, SupportLinkComponent],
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

      <header class="head">
        <h1>Contacto y preguntas frecuentes</h1>
        <p>Aquí resolvemos las dudas habituales sobre cómo organizar álbumes, compartir enlaces e intercambiar cromos en Kromly.</p>
      </header>

      <section class="card" aria-labelledby="faq-title">
        <h2 id="faq-title">Preguntas frecuentes</h2>
        @for (item of faqs; track item.q) {
          <details>
            <summary>{{ item.q }}</summary>
            <p>{{ item.a }}</p>
          </details>
        }
      </section>

      <section class="card" aria-labelledby="contact-title">
        <h2 id="contact-title">Contacto directo</h2>
        <p>Escríbenos para dudas técnicas, incidencias con alguna colección o sugerencias de mejora.</p>
        <h3 class="sub">Escríbenos desde aquí</h3>
        <form class="form" novalidate (submit)="submit($event)">
          <div class="field">
            <label for="cf-name">Nombre</label>
            <input id="cf-name" name="name" type="text" autocomplete="name" required
                   [value]="name()" (input)="name.set(val($event))"
                   [attr.aria-invalid]="showError('name') ? 'true' : null" [attr.aria-describedby]="showError('name') ? 'cf-name-err' : null" />
            @if (showError('name')) { <p class="err" id="cf-name-err">Indica tu nombre.</p> }
          </div>
          <div class="field">
            <label for="cf-email">Correo electrónico</label>
            <input id="cf-email" name="email" type="email" autocomplete="email" required
                   [value]="mail()" (input)="mail.set(val($event))"
                   [attr.aria-invalid]="showError('mail') ? 'true' : null" [attr.aria-describedby]="showError('mail') ? 'cf-email-err' : null" />
            @if (showError('mail')) { <p class="err" id="cf-email-err">Escribe un correo válido, por ejemplo nombre&#64;correo.es.</p> }
          </div>
          <div class="field">
            <label for="cf-reason">Motivo <span class="opt">(opcional)</span></label>
            <select id="cf-reason" name="reason" [value]="reason()" (change)="reason.set(val($event))">
              <option value="">Selecciona un motivo</option>
              @for (r of reasons; track r) { <option [value]="r">{{ r }}</option> }
            </select>
          </div>
          <div class="field">
            <label for="cf-message">Mensaje</label>
            <textarea id="cf-message" name="message" rows="5" required
                      [value]="message()" (input)="message.set(val($event))"
                      [attr.aria-invalid]="showError('message') ? 'true' : null" [attr.aria-describedby]="showError('message') ? 'cf-message-err' : null"></textarea>
            @if (showError('message')) { <p class="err" id="cf-message-err">El mensaje debe tener al menos {{ minMessage }} caracteres.</p> }
          </div>
          <!-- Honeypot anti-spam: invisible para personas -->
          <input type="checkbox" name="botcheck" class="trap" tabindex="-1" autocomplete="off" aria-hidden="true"
                 [checked]="trap()" (change)="trap.set(check($event))" />
          <div class="row">
            <button type="submit" class="btn btn--primary" [disabled]="sending()">{{ sending() ? 'Enviando...' : 'Enviar mensaje' }}</button>
          </div>
          <div class="feedback" role="status" aria-live="polite">
            @if (sent()) {
              <p class="ok">Mensaje enviado. Te responderemos lo antes posible a tu correo.</p>
            }
            @if (failed()) {
              <p class="fail">No hemos podido enviar el mensaje. Revisa tu conexión e inténtalo de nuevo, o escríbenos directamente a <a [href]="'mailto:' + email">{{ email }}</a>.</p>
            }
          </div>
        </form>
        <h3 class="sub">O por correo</h3>
        <p class="mail"><a [href]="'mailto:' + email">{{ email }}</a></p>
        <div class="row">
          <a class="btn btn--primary" [href]="'mailto:' + email">Escribir un correo</a>
          <button type="button" class="btn" (click)="copy()">Copiar correo</button>
          <span class="status" role="status" aria-live="polite">{{ status() }}</span>
        </div>
        <p class="note">Si ya tienes cuenta, la vía más rápida para pedir un álbum nuevo es <strong>Sugerir colección</strong> dentro de tu Perfil.</p>
      </section>

      <section class="card" aria-labelledby="support-title">
        <h2 id="support-title">Apoya el proyecto</h2>
        <p>Kromly es gratis y se mantiene con cariño. Si te resulta útil, puedes ayudarnos a seguir mejorándolo.</p>
        <app-support-link label="Invítame a un café" />
      </section>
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
      a:focus-visible, button:focus-visible, summary:focus-visible { outline: 3px solid #1d4fd7; outline-offset: 2px; }
      .head h1 { margin: 0; font-family: var(--kr-font-display); font-size: 1.625rem; line-height: 1.3; }
      .head p { margin: 0.5rem 0 1.25rem; line-height: 1.55; color: #51607d; }
      .card { margin-block-end: 1rem; padding: 1.25rem; line-height: 1.6; background: #fff; border: 1px solid #e6e3d6; border-radius: 1.25rem; overflow-wrap: anywhere; }
      h2 { margin: 0 0 0.5rem; font-family: var(--kr-font-display); font-size: 1.1875rem; line-height: 1.4; }
      p { margin: 0.5rem 0; }
      details { border-top: 1px solid #e6e3d6; }
      details:first-of-type { border-top: 0; }
      summary { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; min-height: 2.75rem; padding-block: 0.5rem; font-weight: 600; cursor: pointer; list-style: none; }
      summary::-webkit-details-marker { display: none; }
      summary::after { flex: none; font-size: 1.25rem; font-weight: 400; color: #1d4fd7; content: '+'; }
      details[open] summary::after { content: '−'; }
      details p { margin: 0 0 0.75rem; color: #51607d; }
      .mail { font-size: 1.0625rem; font-weight: 600; }
      .mail a { color: #1d4fd7; }
      .row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; margin-block: 0.75rem; }
      .btn { display: inline-flex; align-items: center; justify-content: center; min-height: 2.75rem; padding: 0 1.25rem; font: inherit; font-weight: 600; color: #1740b8; text-decoration: none; cursor: pointer; background: #fff; border: 1px solid #1d4fd7; border-radius: 999px; }
      .btn--primary { color: #fff; background: #1d4fd7; }
      .status { min-width: 9rem; min-height: 1.25rem; font-size: 0.875rem; color: #0f6b30; }
      .sub { margin: 1.25rem 0 0.5rem; font-size: 1rem; font-weight: 600; }
      .form { display: grid; gap: 0.875rem; }
      .field { display: grid; gap: 0.25rem; }
      label { font-weight: 600; font-size: 0.9375rem; }
      .opt { font-weight: 400; color: #51607d; }
      input:not(.trap), select, textarea { box-sizing: border-box; width: 100%; min-height: 2.75rem; padding: 0.5rem 0.75rem; font: inherit; color: inherit; background: #fff; border: 1px solid #b9b5a3; border-radius: 0.75rem; }
      textarea { resize: vertical; }
      input:focus-visible, select:focus-visible, textarea:focus-visible { outline: 3px solid #1d4fd7; outline-offset: 2px; }
      [aria-invalid='true'] { border-color: #b3261e; }
      .err { margin: 0; font-size: 0.875rem; color: #b3261e; }
      .trap { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }
      .btn:disabled { cursor: progress; opacity: 0.7; }
      .feedback { min-height: 1.5rem; }
      .feedback p { margin: 0; padding: 0.75rem 1rem; font-size: 0.9375rem; border-radius: 0.75rem; }
      .ok { color: #0f6b30; background: #e3f5e9; }
      .fail { color: #8a1c14; background: #fce8e6; }
      .note { padding: 0.75rem 1rem; font-size: 0.9375rem; background: #fdeadc; border-radius: 0.75rem; }
      @media (min-width: 48rem) { main { padding-block-start: 2rem; } .card { padding: 1.5rem 2rem; } .tabs a { font-size: 0.9375rem; } }
    `
  ]
})
export class ContactComponent {
  protected readonly email = CONTACT_EMAIL;
  protected readonly status = signal('');
  protected readonly reasons = REASONS;
  protected readonly minMessage = MIN_MESSAGE;

  protected readonly name = signal('');
  protected readonly mail = signal('');
  protected readonly reason = signal('');
  protected readonly message = signal('');
  protected readonly trap = signal(false);
  protected readonly submitted = signal(false);
  protected readonly sending = signal(false);
  protected readonly sent = signal(false);
  protected readonly failed = signal(false);

  private timer: ReturnType<typeof setTimeout> | undefined;

  protected readonly faqs: readonly Faq[] = [
    { q: '¿Es gratis usar Kromly?', a: 'Sí, puedes crear tu cuenta, gestionar tus álbumes y compartir enlaces de intercambio de forma gratuita.' },
    {
      q: '¿La otra persona necesita registrarse para ver mi álbum?',
      a: 'No. Cuando activas el enlace público de un álbum, cualquier persona con ese enlace puede ver tus faltas y repetidos al instante sin crear cuenta. Si además tiene cuenta en Kromly, puede cruzar automáticamente su colección con la tuya.'
    },
    {
      q: '¿Kromly gestiona envíos, pagos o compraventa de cromos?',
      a: 'No. Kromly es una herramienta para organizar tu colección y calcular qué cromos os podéis cambiar entre coleccionistas. Los intercambios los acordáis directamente entre vosotros.'
    },
    {
      q: '¿Cómo marco muchos cromos de golpe cuando abro varios sobres?',
      a: 'Dentro de cada álbum tienes la opción de «Marcado rápido»: toca los números de los cromos, activa «Rango» para elegir un tramo de una vez o usa «Toda la sección», y aplica la acción a toda la selección en segundos.'
    },
    {
      q: '¿Qué pasa si falta una colección que estoy haciendo?',
      a: 'Una vez dentro de tu cuenta, desde Perfil → Sugerir colección puedes enviarnos el nombre y los datos del álbum para que lo revisemos y lo añadamos al catálogo.'
    },
    {
      q: '¿Cómo elimino mi cuenta y mis datos?',
      a: 'Desde tu Perfil, al final de la pestaña «Mi perfil», tienes la opción para eliminar definitivamente tu cuenta y todos tus datos asociados en cualquier momento.'
    }
  ];

  protected val(e: Event): string {
    return (e.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value;
  }

  protected check(e: Event): boolean {
    return (e.target as HTMLInputElement).checked;
  }

  private isValid(field: 'name' | 'mail' | 'message'): boolean {
    switch (field) {
      case 'name': return this.name().trim().length > 0;
      case 'mail': return EMAIL_PATTERN.test(this.mail().trim());
      case 'message': return this.message().trim().length >= MIN_MESSAGE;
    }
  }

  protected showError(field: 'name' | 'mail' | 'message'): boolean {
    return this.submitted() && !this.isValid(field);
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.sending()) return;
    this.submitted.set(true);
    this.sent.set(false);
    this.failed.set(false);
    if (!this.isValid('name') || !this.isValid('mail') || !this.isValid('message')) return;
    this.sending.set(true);
    try {
      const reason = this.reason();
      const response = await fetch(CONTACT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: this.name().trim(),
          email: this.mail().trim(),
          subject: `Contacto Kromly: ${reason || 'Sin motivo'}`,
          message: this.message().trim(),
          botcheck: this.trap()
        })
      });
      const data = (await response.json().catch(() => null)) as { ok?: boolean } | null;
      if (!response.ok || data?.ok !== true) throw new Error('send-failed');
      this.sent.set(true);
      this.name.set('');
      this.mail.set('');
      this.reason.set('');
      this.message.set('');
      this.submitted.set(false);
    } catch {
      this.failed.set(true);
    } finally {
      this.sending.set(false);
    }
  }

  protected async copy(): Promise<void> {
    let message = 'Correo copiado';
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
    } catch {
      message = 'No se ha podido copiar';
    }
    this.status.set(message);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.status.set(''), 2500);
  }
}
