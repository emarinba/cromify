import { DestroyRef, Component, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthSessionService } from '../auth/auth-session.service';
import { UserProfileService } from '../auth/user-profile.service';
import { BrandLogoComponent } from '../../shared/ui/brand-logo/brand-logo.component';
import { AvatarComponent } from '../../shared/ui/avatar/avatar.component';

interface NavItem {
  readonly path: string;
  readonly label: string;
  /** Etiqueta corta para barra inferior y carril, donde cabe poco texto. */
  readonly short?: string;
  readonly icon: 'collections' | 'catalog' | 'favorites' | 'space' | 'admin';
}

/**
 * Navegación principal con los mismos cuatro destinos (más «Administración» para admins) en tres presentaciones:
 * barra inferior (< 768 px), carril de 96 px (768–1199 px) y menú lateral de 256 px (≥ 1200 px).
 */
@Component({
  selector: 'app-nav',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, AvatarComponent, BrandLogoComponent],
  template: `
    <header class="mobile-top-bar" [class.is-hidden]="hidden()">
      <a class="top-logo" routerLink="/colecciones" aria-label="Kromly, ir a Mis colecciones">
        <app-brand-logo variant="full" size="sm" />
      </a>
      <a class="top-user" routerLink="/perfil" [attr.aria-label]="'Perfil: ' + identity.label()">
        <app-avatar [avatar]="identity.avatar()" [initials]="identity.initials()" [color]="identity.avatarColor()" [size]="2" />
        <span class="top-name">{{ identity.label() }}</span>
      </a>
    </header>

    <nav aria-label="Principal" class="dock" [class.is-hidden]="hidden()">
      <a class="brand" routerLink="/colecciones" aria-label="Kromly, ir a Mis colecciones">
        <app-brand-logo class="logo-icon" variant="icon" size="md" />
        <app-brand-logo class="logo-full" variant="full" size="md" />
      </a>
      <ul>
        @for (item of items(); track item.path) {
          <li [class.space]="item.icon === 'space'">
            <a [routerLink]="item.path" routerLinkActive="active" ariaCurrentWhenActive="page" [attr.aria-label]="item.icon === 'space' ? 'Perfil: ' + identity.label() : item.label" [attr.title]="item.label">
              <span class="icon" [class.icon--avatar]="item.icon === 'space'" aria-hidden="true">
                @if (item.icon === 'space') {
                  <app-avatar [avatar]="identity.avatar()" [initials]="identity.initials()" [color]="identity.avatarColor()" [size]="1.75" />
                } @else {
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" focusable="false">
                  @switch (item.icon) {
                    @case ('collections') {
                      <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v15H6.5A2.5 2.5 0 0 0 4 19.5z" />
                      <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
                    }
                    @case ('catalog') {
                      <circle cx="12" cy="12" r="9" />
                      <path class="inner" d="m15.5 8.5-2 5-5 2 2-5z" />
                    }
                    @case ('favorites') {
                      <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
                    }
                    @case ('admin') {
                      <path d="M12 3 4.5 6v5.5c0 4.4 3 8.1 7.5 9.5 4.5-1.4 7.5-5.1 7.5-9.5V6z" />
                      <path class="inner" d="M9 12.2h6M12 9.2v6" />
                    }
                  }
                </svg>
                }
              </span>
              @if (item.short) {
                <span class="label label-short" aria-hidden="true">{{ item.short }}</span>
                <span class="kr-visually-hidden label-full">{{ item.label }}</span>
                <span class="label label-long" aria-hidden="true">{{ item.label }}</span>
              } @else {
                <span class="label" [class.label--identity]="item.icon === 'space'">{{ item.icon === 'space' ? identity.label() : item.label }}</span>
              }
            </a>
          </li>
        }
      </ul>
      <div class="foot">
        <span class="role" [class.role--super]="auth.isSuperAdmin()" [class.role--admin]="auth.isAdmin() && !auth.isSuperAdmin()">{{ auth.isSuperAdmin() ? 'Super Admin' : auth.isAdmin() ? 'Admin' : 'Coleccionista' }}</span>
      </div>
    </nav>
  `,
  styles: [
    `
      /* Móvil: sin caja propia; la cabecera y la pastilla son fixed. */
      :host {
        display: contents;
      }

      .mobile-top-bar {
        position: fixed;
        inset-inline: 0;
        inset-block-start: 0;
        z-index: 40;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--kr-space-3);
        height: calc(3.25rem + env(safe-area-inset-top));
        padding: env(safe-area-inset-top) var(--kr-page-margin) 0;
        background: rgba(255, 255, 255, 0.82);
        -webkit-backdrop-filter: blur(12px);
        backdrop-filter: blur(12px);
        border-block-end: 1px solid rgba(15, 27, 51, 0.06);
        transition: transform 250ms ease;
      }

      /* «Ocultar al bajar» es SOLO móvil: en escritorio estas reglas no deben aplicarse nunca (ver más abajo). */
      @media (max-width: 47.99rem) {
        .mobile-top-bar.is-hidden {
          transform: translateY(-100%);
        }
      }

      .top-logo,
      .top-user {
        display: inline-flex;
        align-items: center;
        min-width: 0;
        min-height: 2.75rem;
        color: var(--kr-ink);
        text-decoration: none;
      }

      .top-user {
        gap: var(--kr-space-2);
        max-width: 55%;
        font-size: 0.8125rem;
        font-weight: 600;
      }

      .top-name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      /* Pastilla flotante inferior. */
      nav {
        position: fixed;
        inset-inline: 0;
        inset-block-end: calc(14px + env(safe-area-inset-bottom));
        z-index: 40;
        width: max-content;
        max-width: calc(100% - 1.5rem);
        height: 3.75rem;
        margin-inline: auto;
        padding-inline: var(--kr-space-2);
        background: rgba(255, 255, 255, 0.88);
        -webkit-backdrop-filter: blur(16px);
        backdrop-filter: blur(16px);
        border: 1px solid rgba(15, 27, 51, 0.1);
        border-radius: 9999px;
        box-shadow: 0 10px 28px -8px rgba(15, 27, 51, 0.35), 0 2px 6px rgba(15, 27, 51, 0.1);
        transition: transform 250ms ease;
      }

      @media (max-width: 47.99rem) {
        nav.is-hidden {
          transform: translateY(calc(100% + 28px + env(safe-area-inset-bottom)));
        }
      }

      li.space {
        display: none;
      }

      /* El pie (rol) solo existe en escritorio. */
      .foot {
        display: none;
      }

      @media (prefers-reduced-motion: reduce) {
        nav,
        .mobile-top-bar {
          transition: none;
        }
      }

      ul {
        display: flex;
        flex: 1;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      li {
        flex: 1;
        min-width: 4.5rem;
      }

      .brand {
        display: none;
      }

      li a {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.125rem;
        height: 100%;
        min-height: 2.75rem;
        padding-inline: 0.125rem;
        font-size: 0.75rem;
        font-weight: 500;
        line-height: 1.33;
        color: var(--kr-muted);
        text-decoration: none;
        transition: background-color 200ms ease, color 200ms ease, box-shadow 200ms ease;
      }

      .icon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 3.5rem;
        height: 2rem;
        border-radius: var(--kr-radius-full);
      }

      .label {
        min-width: 0;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .label-long {
        display: none;
      }

      /* Identificador de usuario (@nick, nombre o email): siempre recortado con puntos suspensivos. */
      .label--identity {
        display: block;
        font-size: 0.6875rem;
      }

      li a.active .icon--avatar {
        background: none;
        box-shadow: none;
      }

      li a.active .icon--avatar app-avatar {
        outline: 2px solid var(--kr-blue-600);
        outline-offset: 2px;
        border-radius: 50%;
      }

      li a.active {
        font-weight: 700;
        color: var(--kr-blue-700);
      }

      li a.active .icon {
        color: #fff;
        background: var(--kr-blue-600);
        box-shadow: 2px 2px 0 var(--kr-orange-500);
      }

      li a:focus-visible {
        outline-offset: -0.1875rem;
        border-radius: var(--kr-radius-md);
      }

      @media (max-width: 47.99rem) and (max-height: 30rem) {
        nav {
          height: auto;
        }
      }

      /* Móvil: pastilla compacta solo con iconos; el activo se rellena en azul marino. */
      @media (max-width: 47.99rem) {
        nav {
          width: fit-content;
          height: auto;
          padding: 0.375rem 0.5rem;
        }

        ul {
          flex: none;
          gap: 0.25rem;
        }

        li {
          flex: none;
          min-width: 0;
        }

        li a {
          width: 2.625rem;
          height: 2.625rem;
          min-height: 2.625rem;
          margin: 0;
          padding: 0;
          border-radius: 9999px;
        }

        .label {
          display: none;
        }

        .icon {
          width: 100%;
          height: 100%;
        }

        .icon svg {
          width: 1.375rem;
          height: 1.375rem;
          transition: fill 200ms ease, color 200ms ease;
        }

        li a.active {
          color: #1e3a8a;
          background: rgba(30, 58, 138, 0.1);
          box-shadow: none;
        }

        li a.active .icon {
          color: #1e3a8a;
          background: none;
          box-shadow: none;
        }
      }

      /* Icono relleno al estar activo (móvil, carril y menú). */
      li a.active .icon svg {
        fill: #1e3a8a;
      }

      li a.active .icon svg .inner {
        stroke: #fff;
      }

      /* Carril lateral */
      @media (min-width: 48rem) {
        .mobile-top-bar {
          display: none;
        }

        li.space {
          display: block;
        }

        :host {
          display: block;
          position: fixed;
          z-index: 50;
          inset-block: 0;
          inset-inline: 0 auto;
          width: 6rem;
          height: 100vh;
          height: 100dvh;
          /* Fijo a la altura de la ventana: no se mueve con el contenido. Sin barra de scroll visible nunca. */
          overflow-y: auto;
          scrollbar-width: none;
          -ms-overflow-style: none;
          background: linear-gradient(180deg, #fff 0, #fff 70%, var(--kr-blue-100) 100%);
          border-block-start: 0;
          border-inline-end: 1px solid var(--kr-line);
          border-inline-start: 4px solid var(--kr-orange-500);
          box-shadow: none;
        }

        nav,
        nav.is-hidden {
          transform: none;
        }

        nav {
          position: static;
          flex-direction: column;
          width: auto;
          max-width: none;
          height: 100%;
          margin: 0;
          padding: var(--kr-space-4) 0;
          background: none;
          -webkit-backdrop-filter: none;
          backdrop-filter: none;
          border: 0;
          border-radius: 0;
          box-shadow: none;
          transition: none;
        }

        .brand {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: var(--kr-space-3);
          margin-block-end: var(--kr-space-4);
          padding-block: var(--kr-space-2) var(--kr-space-4);
          font-family: var(--kr-font-display);
          font-weight: 700;
          color: var(--kr-blue-900);
          text-decoration: none;
          border-block-end: 1px solid var(--kr-line);
        }

        .logo-full {
          display: none;
        }

        ul {
          flex: none;
          flex-direction: column;
          gap: var(--kr-space-1);
        }

        li {
          flex: none;
        }

        li a {
          height: 4.5rem;
        }
      }

      /* Menú lateral */
      @media (min-width: 75rem) {
        :host {
          width: 16rem;
        }

        nav {
          padding: var(--kr-space-6) var(--kr-space-4);
        }

        .brand {
          justify-content: flex-start;
          padding-inline: var(--kr-space-2);
        }

        .logo-icon {
          display: none;
        }

        .logo-full {
          display: inline-block;
        }

        .label-short {
          display: none;
        }

        .label-long {
          display: block;
        }

        ul {
          gap: var(--kr-space-1);
        }

        li a {
          flex-direction: row;
          justify-content: flex-start;
          gap: var(--kr-space-3);
          height: 3rem;
          padding-inline: var(--kr-space-4);
          font-size: 0.875rem;
          line-height: 1.43;
          border-radius: var(--kr-radius-md);
        }

        .icon {
          width: 1.5rem;
          height: 1.5rem;
          border-radius: 0;
        }

        .label--identity {
          font-size: inherit;
        }

        .icon--avatar {
          width: 1.75rem;
          height: 1.75rem;
        }

        li a:focus-visible {
          outline-offset: 0.125rem;
        }
      }

      :host::-webkit-scrollbar {
        display: none;
      }

      /* Poca altura: compacta el espaciado vertical para que todos los enlaces quepan sin scroll. */
      @media (min-width: 48rem) and (max-height: 42rem) {
        nav {
          padding-block: var(--kr-space-2);
        }

        .brand {
          margin-block-end: var(--kr-space-2);
          padding-block: var(--kr-space-1) var(--kr-space-2);
        }

        li a {
          height: 3.5rem;
        }
      }

      @media (min-width: 75rem) and (max-height: 42rem) {
        li a {
          height: 2.75rem;
        }
      }

      @media (min-width: 48rem) and (max-height: 30rem) {
        li a {
          height: 2.75rem;
        }
      }

      /* Escritorio (carril y menú): icono con color vivo al estar activo y gesto simpático al pasar el ratón. */
      @media (min-width: 48rem) {
        li a.active {
          color: #1e3a8a;
          background: rgba(30, 58, 138, 0.08);
          box-shadow: none;
        }

        li a.active .icon {
          color: #1e3a8a;
          background: none;
          box-shadow: none;
        }

        li a {
          border-radius: var(--kr-radius-md);
        }
      }

      @media (min-width: 48rem) and (hover: hover) and (prefers-reduced-motion: no-preference) {
        .icon svg,
        .label {
          transition: transform 240ms cubic-bezier(0.34, 1.56, 0.64, 1), filter 240ms ease;
        }

        li a:hover:not(.active) {
          background: rgba(30, 58, 138, 0.06);
        }

        li a:hover .icon svg {
          transform: translateY(-1.5px) scale(1.08) rotate(-4deg);
        }
      }

      @media (min-width: 75rem) and (hover: hover) and (prefers-reduced-motion: no-preference) {
        li a:hover .label {
          transform: translateX(2px);
        }
      }

      /* Pie del menú: rol del usuario, abajo del todo (carril y menú lateral). */
      @media (min-width: 48rem) {
        nav {
          display: flex;
          flex-direction: column;
        }

        ul {
          gap: var(--kr-space-2);
        }

        .foot {
          display: flex;
          justify-content: center;
          margin-block-start: auto;
          padding: var(--kr-space-4) var(--kr-space-2) var(--kr-space-2);
          border-block-start: 1px solid var(--kr-line);
        }

        .role {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          max-width: 100%;
          padding: 0.25rem 0.625rem;
          font-size: 0.6875rem;
          font-weight: 600;
          line-height: 1.15;
          text-align: center;
          color: var(--kr-muted);
          background: var(--kr-surface);
          border: 1px solid var(--kr-line);
          border-radius: var(--kr-radius-full);
        }

        .role--admin {
          color: var(--kr-blue-700);
          background: var(--kr-blue-100);
          border-color: transparent;
        }

        .role--super {
          color: #fff;
          background: var(--kr-orange-600);
          border-color: transparent;
        }

        li a:hover:not(.active) {
          background: rgba(30, 58, 138, 0.08);
        }

        li a.active {
          background: rgba(30, 58, 138, 0.1);
        }
      }

      @media (min-width: 75rem) {
        .foot {
          justify-content: flex-start;
          padding-inline: var(--kr-space-4);
        }

        li a.active {
          box-shadow: inset 3px 0 0 var(--kr-orange-500);
        }
      }

      @media (min-width: 48rem) and (max-height: 42rem) {
        ul {
          gap: var(--kr-space-1);
        }
      }

      @media (min-width: 48rem) and (max-height: 36rem) {
        .foot {
          display: none;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        li a {
          transition: none;
        }
      }
    `
  ]
})
export class AppNavComponent {
  protected readonly auth = inject(AuthSessionService);
  private readonly platformId = inject(PLATFORM_ID);
  /** Oculta cabecera y pastilla móviles al bajar y las muestra al subir (solo afecta a < 768 px por CSS). */
  protected readonly hidden = signal(false);
  protected readonly identity = inject(UserProfileService);

  private readonly baseItems: readonly NavItem[] = [
    { path: '/colecciones', label: 'Colecciones', icon: 'collections' },
    { path: '/catalogo', label: 'Catálogo', icon: 'catalog' },
    { path: '/favoritos', label: 'Favoritos', icon: 'favorites' },
    { path: '/perfil', label: 'Perfil', icon: 'space' }
  ];

  /** «Administración» solo existe en el DOM para `admin` y `superadmin`. */
  protected readonly items = computed<readonly NavItem[]>(() =>
    this.auth.isAdmin()
      ? [...this.baseItems, { path: '/admin', label: 'Administración', short: 'Admin', icon: 'admin' }]
      : this.baseItems
  );

  constructor() {
    if (!isPlatformBrowser(this.platformId)) return;
    const MIN_DELTA = 10;
    const TOP_ZONE = 60;
    let lastY = window.scrollY;
    let frame = 0;

    const update = (): void => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 8;
      if (y <= TOP_ZONE || atBottom) {
        this.hidden.set(false);
        lastY = y;
        return;
      }
      const delta = y - lastY;
      if (Math.abs(delta) < MIN_DELTA) return; // ignora microscrolls y rebotes de iOS
      this.hidden.set(delta > 0);
      lastY = y;
    };
    const onScroll = (): void => {
      if (frame === 0) frame = requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('scroll', onScroll);
      if (frame !== 0) cancelAnimationFrame(frame);
    });
  }
}
