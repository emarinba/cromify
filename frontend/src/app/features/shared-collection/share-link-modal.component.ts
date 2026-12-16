import { Component, ElementRef, OnInit, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { SharedCollectionService } from './shared-collection.service';

/** Diálogo «Compartir enlace»: activa, copia y revoca el enlace público de solo lectura de un álbum. */
@Component({
  selector: 'app-share-link-modal',
  standalone: true,
  host: { '(document:keydown.escape)': 'close()' },
  template: `
    <div class="backdrop" (click)="onBackdrop($event)">
      <div #dialog class="dialog" role="dialog" aria-modal="true" aria-labelledby="share-title" tabindex="-1" (keydown)="trapFocus($event)">
        <header class="top">
          <h2 id="share-title">Compartir «{{ albumTitle() }}»</h2>
          <button type="button" class="close" aria-label="Cerrar" (click)="close()"><span aria-hidden="true">✕</span></button>
        </header>

        @if (loading()) {
          <p class="note" role="status">Cargando…</p>
        } @else {
          @if (code(); as current) {
            <p class="note">Cualquiera con este enlace puede ver qué cromos tienes, te faltan o repites. No puede modificar nada ni ve tus otras colecciones.</p>
            <div class="url-row">
              <input #urlInput type="text" readonly [value]="url(current)" aria-label="Enlace público" (focus)="$any($event.target).select()" />
              <button type="button" class="kr-btn kr-btn--primary" (click)="copy(current)">{{ copied() ? '¡Enlace copiado!' : 'Copiar enlace' }}</button>
            </div>
            <p class="copied" role="status" aria-live="polite">{{ copied() ? 'Enlace copiado al portapapeles.' : '' }}</p>
            <div class="share-row" role="group" aria-label="Compartir el enlace">
              @if (canShare) {
                <button type="button" class="kr-btn kr-btn--primary" (click)="shareNative(current)">Compartir enlace</button>
              } @else {
                <a class="kr-btn kr-btn--secondary" [href]="whatsappHref(current)" target="_blank" rel="noopener noreferrer">Compartir por WhatsApp</a>
                <a class="kr-btn kr-btn--secondary" [href]="mailHref(current)">Enviar por correo</a>
              }
            </div>
            <div class="actions">
              <button type="button" class="kr-btn kr-btn--danger" [disabled]="busy()" (click)="toggle(false)">Desactivar enlace</button>
            </div>
          } @else {
            <p class="note">Crea un enlace corto de solo lectura para que otras personas revisen tus faltas y repes de este álbum. Puedes desactivarlo cuando quieras.</p>
            <div class="actions">
              <button type="button" class="kr-btn kr-btn--primary" [disabled]="busy()" (click)="toggle(true)">{{ busy() ? 'Activando…' : 'Activar enlace público' }}</button>
            </div>
          }
          @if (error()) {
            <p class="error" role="alert">{{ error() }}</p>
          }
        }
      </div>
    </div>
  `,
  styles: [
    `
      :host { display: contents; }
      .backdrop { position: fixed; inset: 0; z-index: 100; display: flex; align-items: flex-end; justify-content: center; background: rgba(15, 27, 51, 0.55); }
      .dialog { box-sizing: border-box; display: flex; flex-direction: column; gap: var(--kr-space-3, 0.75rem); width: min(32rem, calc(100vw - 1.5rem)); max-width: 100%; max-height: 92vh; padding: 0 var(--kr-space-4, 1rem) var(--kr-space-4, 1rem); overflow-y: auto; color: var(--kr-ink, #0f1b33); background: var(--kr-surface, #fff); border-radius: 1.5rem 1.5rem 0 0; }
      @media (min-width: 40rem) { .backdrop { align-items: center; } .dialog { border-radius: 1.5rem; } }
      .top { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--kr-space-3, 0.75rem); padding-block: var(--kr-space-4, 1rem) var(--kr-space-2, 0.5rem); }
      h2 { min-width: 0; margin: 0; overflow-wrap: anywhere; font-size: 1.125rem; line-height: 1.4; }
      .close { flex: none; width: 2.75rem; height: 2.75rem; font: inherit; color: inherit; cursor: pointer; background: none; border: 1px solid var(--kr-line-strong, #7c8aa6); border-radius: 50%; }
      .note { margin: 0; font-size: 0.9375rem; line-height: 1.45; color: var(--kr-muted, #51607d); }
      .url-row { display: flex; flex-wrap: wrap; gap: var(--kr-space-2, 0.5rem); }
      .url-row input { flex: 1 1 14rem; box-sizing: border-box; min-width: 0; min-height: 2.75rem; padding: 0 var(--kr-space-3, 0.75rem); font: inherit; font-size: 0.9375rem; color: var(--kr-ink, #0f1b33); background: var(--kr-bg, #f5f7fb); border: 1px solid var(--kr-line-strong, #7c8aa6); border-radius: var(--kr-radius-md, 0.5rem); }
      .share-row { display: flex; flex-wrap: wrap; gap: var(--kr-space-2, 0.5rem); }
      .share-row .kr-btn { flex: 1 1 10rem; white-space: nowrap; }
      .copied { min-height: 1.25rem; margin: 0; font-size: 0.8125rem; font-weight: 600; color: var(--kr-green-700, #0f6b3a); }
      .actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--kr-space-2, 0.5rem); }
      .error { margin: 0; padding: var(--kr-space-2, 0.5rem) var(--kr-space-3, 0.75rem); font-size: 0.875rem; color: var(--kr-red-700, #b42318); background: #fdecec; border: 1px solid #f3c2c2; border-radius: var(--kr-radius-md, 0.5rem); }
      .kr-btn[disabled] { cursor: not-allowed; opacity: 0.6; }
      .kr-btn--danger { color: var(--kr-red-700, #b42318); background: var(--kr-surface, #fff); border: 1px solid var(--kr-red-700, #b42318); }
    `
  ]
})
export class ShareLinkModalComponent implements OnInit {
  private readonly service = inject(SharedCollectionService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly albumId = input.required<string>();
  readonly albumTitle = input.required<string>();
  readonly closed = output<void>();

  /** El menú nativo del sistema (WhatsApp, Mail, Messenger…) solo existe en algunos navegadores, sobre todo móviles. */
  protected readonly canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly code = signal<string | null>(null);
  protected readonly copied = signal(false);
  protected readonly error = signal('');

  constructor() {
    afterNextRender(() => this.dialog()?.nativeElement.focus());
  }

  async ngOnInit(): Promise<void> {
    const result = await this.service.getShareCode(this.albumId());
    if (result.ok) this.code.set(result.value);
    else this.error.set(result.error);
    this.loading.set(false);
  }

  protected url(code: string): string {
    return this.service.urlFor(code);
  }

  private shareText(): string {
    return `Mira mi colección «${this.albumTitle()}» en Kromly: qué cromos me faltan y cuáles tengo repetidos para cambiar.`;
  }

  protected whatsappHref(code: string): string {
    return `https://wa.me/?text=${encodeURIComponent(`${this.shareText()} ${this.url(code)}`)}`;
  }

  protected mailHref(code: string): string {
    const subject = `Mi colección «${this.albumTitle()}» en Kromly`;
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${this.shareText()}\n\n${this.url(code)}`)}`;
  }

  protected async shareNative(code: string): Promise<void> {
    try {
      await navigator.share({ title: `Mi colección «${this.albumTitle()}»`, text: this.shareText(), url: this.url(code) });
    } catch (e) {
      // Cancelar el menú nativo lanza AbortError: no es un fallo.
      if (!(e instanceof DOMException && e.name === 'AbortError')) this.error.set('No hemos podido abrir el menú de compartir. Copia el enlace.');
    }
  }

  protected async toggle(enabled: boolean): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    const result = await this.service.setSharing(this.albumId(), enabled);
    this.busy.set(false);
    if (result.ok) {
      this.code.set(result.value);
      this.copied.set(false);
    } else {
      this.error.set(result.error);
    }
  }

  protected async copy(code: string): Promise<void> {
    const url = this.url(code);
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      const area = document.createElement('textarea');
      area.value = url;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      area.remove();
    }
    if (ok) {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2500);
    } else {
      this.error.set('No hemos podido copiar el enlace. Cópialo a mano desde el cuadro.');
    }
  }

  protected close(): void {
    this.closed.emit();
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.close();
  }

  protected trapFocus(event: KeyboardEvent): void {
    const root = this.dialog()?.nativeElement;
    if (event.key !== 'Tab' || !root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled]), input'));
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    const active = root.ownerDocument.activeElement;
    if (event.shiftKey && (active === first || active === root)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
