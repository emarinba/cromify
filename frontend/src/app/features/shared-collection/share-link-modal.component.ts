import { Component, ElementRef, OnInit, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { SharedCollectionService } from './shared-collection.service';
import { ToastService } from '../../shared/toast/toast.service';

/** Diálogo «Compartir colección»: activa, copia, comparte fuera de la app y revoca el enlace público de solo lectura de un álbum. */
@Component({
  selector: 'app-share-link-modal',
  standalone: true,
  host: { '(document:keydown.escape)': 'close()' },
  template: `
    <div class="backdrop" (click)="onBackdrop($event)">
      <div #dialog class="dialog" role="dialog" aria-modal="true" aria-labelledby="share-title" tabindex="-1" (keydown)="trapFocus($event)">
        <header class="top">
          <div class="heading">
            <h2 id="share-title">Compartir colección</h2>
            <p class="album">{{ albumTitle() }}</p>
          </div>
          <button type="button" class="close" aria-label="Cerrar" (click)="close()"><span aria-hidden="true">✕</span></button>
        </header>

        @if (loading()) {
          <p class="note" role="status">Cargando…</p>
        } @else {
          @if (code(); as current) {
            <p class="note">Cualquiera con este enlace puede ver qué cromos tienes, te faltan o repites. No puede modificar nada ni ve tus otras colecciones.</p>

            <section class="block" aria-labelledby="link-label">
              <h3 id="link-label">Tu enlace</h3>
              <div class="url-row">
                <input type="text" readonly [value]="url(current)" aria-label="Enlace público" (focus)="$any($event.target).select()" />
                <button type="button" class="copy" [class.copy--done]="copied()" (click)="copy(current)">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>
                  <span>{{ copied() ? '¡Copiado!' : 'Copiar' }}</span>
                </button>
              </div>
              <p class="copied" role="status" aria-live="polite">{{ copied() ? 'Enlace copiado al portapapeles.' : '' }}</p>
            </section>

            <section class="block" aria-labelledby="out-label">
              <h3 id="out-label">Compartir fuera de Kromly</h3>
              @if (canShare) {
                <button type="button" class="share-main" (click)="shareNative(current)">
                  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M5 12v6a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-6"/></svg>
                  <span class="share-text">
                    <strong>Compartir fuera de Kromly</strong>
                    <small>WhatsApp, mensajes, redes u otra app de tu móvil</small>
                  </span>
                </button>
              } @else {
                <div class="share-grid">
                  <a class="share-main share-main--compact" [href]="whatsappHref(current)" target="_blank" rel="noopener noreferrer">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M5 12v6a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-6"/></svg>
                    <span>Enviar por WhatsApp</span>
                  </a>
                  <a class="share-main share-main--compact share-main--alt" [href]="mailHref(current)">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
                    <span>Enviar por correo</span>
                  </a>
                </div>
              }
            </section>

            <footer class="foot">
              <button type="button" class="ghost ghost--danger" [disabled]="busy()" (click)="toggle(false)">{{ busy() ? 'Desactivando…' : 'Desactivar enlace' }}</button>
              <button type="button" class="ghost" (click)="close()">Cerrar</button>
            </footer>
          } @else {
            <p class="note">Crea un enlace corto de solo lectura para que otras personas revisen tus faltas y repes de este álbum. Puedes desactivarlo cuando quieras.</p>
            <button type="button" class="share-main share-main--compact share-main--blue" [disabled]="busy()" (click)="toggle(true)">{{ busy() ? 'Activando…' : 'Activar enlace público' }}</button>
            <footer class="foot foot--end">
              <button type="button" class="ghost" (click)="close()">Cerrar</button>
            </footer>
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
      .dialog { box-sizing: border-box; display: flex; flex-direction: column; gap: var(--kr-space-4, 1rem); width: min(32rem, 100%); max-width: 100%; max-height: 92vh; padding: 0 var(--kr-space-5, 1.25rem) calc(var(--kr-space-5, 1.25rem) + env(safe-area-inset-bottom)); overflow-x: hidden; overflow-y: auto; color: var(--kr-ink, #0f1b33); background: var(--kr-surface, #fff); border-radius: 1.5rem 1.5rem 0 0; }
      .dialog > * { min-width: 0; max-width: 100%; }
      @media (min-width: 40rem) { .backdrop { align-items: center; } .dialog { padding-block-end: var(--kr-space-5, 1.25rem); border-radius: 1.5rem; } }
      .top { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--kr-space-3, 0.75rem); padding-block: var(--kr-space-5, 1.25rem) 0; }
      .heading { min-width: 0; }
      h2 { margin: 0; font-family: var(--kr-font-display, inherit); font-size: 1.25rem; line-height: 1.3; }
      .album { margin: 0.125rem 0 0; font-size: 0.9375rem; font-weight: 600; color: var(--kr-blue-700, #1e3a8a); overflow-wrap: anywhere; }
      h3 { margin: 0 0 var(--kr-space-2, 0.5rem); font-size: 0.8125rem; font-weight: 700; letter-spacing: 0.02em; text-transform: uppercase; color: var(--kr-muted, #51607d); }
      .close { flex: none; width: 2.75rem; height: 2.75rem; font: inherit; color: inherit; cursor: pointer; background: none; border: 1px solid var(--kr-line-strong, #7c8aa6); border-radius: 50%; }
      .close:hover { background: var(--kr-bg, #f5f7fb); }
      .note { margin: 0; font-size: 0.9375rem; line-height: 1.45; color: var(--kr-muted, #51607d); }
      .block { min-width: 0; }

      /* Enlace + «Copiar»: una sola fila, misma altura, botón pegado a la derecha. */
      .url-row { display: flex; align-items: stretch; gap: var(--kr-space-2, 0.5rem); }
      .url-row input { flex: 1 1 auto; box-sizing: border-box; min-width: 0; min-height: 2.75rem; padding: 0 var(--kr-space-3, 0.75rem); font: inherit; font-size: 0.9375rem; color: var(--kr-ink, #0f1b33); text-overflow: ellipsis; background: var(--kr-bg, #f5f7fb); border: 1px solid var(--kr-line-strong, #7c8aa6); border-radius: var(--kr-radius-md, 0.75rem); }
      .copy { flex: none; display: inline-flex; align-items: center; justify-content: center; gap: 0.375rem; box-sizing: border-box; min-width: 6.5rem; min-height: 2.75rem; padding: 0 var(--kr-space-3, 0.75rem); font: inherit; font-size: 0.9375rem; font-weight: 600; color: var(--kr-blue-700, #1e3a8a); cursor: pointer; background: var(--kr-blue-100, #e8effc); border: 1px solid var(--kr-blue-600, #2f5fd0); border-radius: var(--kr-radius-md, 0.75rem); }
      .copy:hover { background: #dbe6fb; }
      .copy--done { color: var(--kr-green-700, #0f6b3a); background: var(--kr-green-100, #e3f6ec); border-color: var(--kr-green-700, #0f6b3a); }
      .copied { min-height: 1.25rem; margin: var(--kr-space-1, 0.25rem) 0 0; font-size: 0.8125rem; font-weight: 600; color: var(--kr-green-700, #0f6b3a); }

      /* Acción principal: verde de la marca (--brand-success, mismo verde que «¡Copiado!») con texto oscuro (contraste ≈ 7:1). */
      .share-main { display: flex; align-items: center; justify-content: center; gap: var(--kr-space-3, 0.75rem); box-sizing: border-box; width: 100%; min-height: 4rem; padding: var(--kr-space-3, 0.75rem) var(--kr-space-4, 1rem); font: inherit; color: #0f1b33; text-align: start; text-decoration: none; cursor: pointer; background: var(--brand-success, #10b981); border: 0; border-radius: var(--kr-radius-lg, 1rem); box-shadow: 0 2px 0 rgba(15, 27, 51, 0.18); }
      .share-main:hover:not([disabled]) { background: #34d399; }
      .share-main:focus-visible, .copy:focus-visible, .ghost:focus-visible, .close:focus-visible { outline: 3px solid var(--kr-blue-600, #2f5fd0); outline-offset: 2px; }
      .share-main svg { flex: none; }
      .share-text { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 0.125rem; }
      .share-text strong { font-size: 1.0625rem; line-height: 1.25; }
      .share-text small { font-size: 0.8125rem; line-height: 1.3; }
      .share-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--kr-space-2, 0.5rem); }
      .share-main--compact { min-height: 3.25rem; padding-block: var(--kr-space-2, 0.5rem); font-size: 0.9375rem; font-weight: 700; text-align: center; }
      .share-main--alt { background: var(--kr-blue-100, #e8effc); border: 1px solid var(--kr-blue-600, #2f5fd0); box-shadow: none; color: var(--kr-blue-900, #0f1b33); }
      .share-main--alt:hover { background: #dbe6fb !important; }
      .share-main--blue { color: #fff; background: var(--brand-primary, #1e3a8a); }
      .share-main--blue:hover:not([disabled]) { background: var(--kr-blue-700, #1e3a8a); }
      .share-main[disabled] { cursor: progress; opacity: 0.65; }
      @media (max-width: 22rem) { .share-grid { grid-template-columns: minmax(0, 1fr); } }

      /* Acciones secundarias: discretas y separadas. */
      .foot { display: flex; align-items: center; justify-content: space-between; gap: var(--kr-space-3, 0.75rem); padding-block-start: var(--kr-space-3, 0.75rem); border-block-start: 1px solid var(--kr-line, #dfe5f1); }
      .foot--end { justify-content: flex-end; border: 0; padding: 0; }
      .ghost { min-height: 2.75rem; padding: 0 var(--kr-space-3, 0.75rem); font: inherit; font-size: 0.9375rem; font-weight: 600; color: var(--kr-muted, #51607d); cursor: pointer; background: none; border: 0; border-radius: var(--kr-radius-md, 0.75rem); }
      .ghost:hover:not([disabled]) { color: var(--kr-ink, #0f1b33); background: var(--kr-bg, #f5f7fb); }
      .ghost--danger { color: var(--kr-red-700, #b42318); }
      .ghost--danger:hover:not([disabled]) { color: var(--kr-red-700, #b42318); background: #fdecec; }
      .ghost[disabled] { cursor: not-allowed; opacity: 0.6; }
      .error { margin: 0; padding: var(--kr-space-2, 0.5rem) var(--kr-space-3, 0.75rem); font-size: 0.875rem; color: var(--kr-red-700, #b42318); background: #fdecec; border: 1px solid #f3c2c2; border-radius: var(--kr-radius-md, 0.75rem); }
    `
  ]
})
export class ShareLinkModalComponent implements OnInit {
  private readonly service = inject(SharedCollectionService);
  private readonly toast = inject(ToastService);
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
      this.toast.show('Enlace copiado');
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
    const items = Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled]), input, a[href]'));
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
