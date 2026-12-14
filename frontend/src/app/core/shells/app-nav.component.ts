import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthSessionService } from '../auth/auth-session.service';
import { UserProfileService } from '../auth/user-profile.service';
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
  imports: [RouterLink, RouterLinkActive, AvatarComponent],
  template: `
    <nav aria-label="Principal">
      <a class="brand" routerLink="/colecciones" aria-label="Kromly, ir a Mis colecciones">
        <span class="mark" aria-hidden="true">K</span>
        <span class="wordmark" aria-hidden="true">Kromly</span>
      </a>
      <ul>
        @for (item of items(); track item.path) {
          <li>
            <a [routerLink]="item.path" routerLinkActive="active" ariaCurrentWhenActive="page" [attr.aria-label]="item.icon === 'space' ? 'Mi espacio: ' + identity.label() : null">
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
                      <path d="m15.5 8.5-2 5-5 2 2-5z" />
                    }
                    @case ('favorites') {
                      <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
                    }
                    @case ('admin') {
                      <path d="M12 3 4.5 6v5.5c0 4.4 3 8.1 7.5 9.5 4.5-1.4 7.5-5.1 7.5-9.5V6z" />
                      <path d="M9 12.2h6M12 9.2v6" />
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
    </nav>
  `,
  styles: [
    `
      :host {
        position: fixed;
        inset-inline: 0;
        inset-block-end: 0;
        z-index: 40;
        background: var(--kr-surface);
        border-block-start: 3px solid var(--kr-orange-500);
        box-shadow: var(--kr-shadow-nav);
      }

      nav {
        display: flex;
        height: calc(4rem + env(safe-area-inset-bottom));
        padding-block-end: env(safe-area-inset-bottom);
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
        min-width: 0;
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
          height: calc(3.5rem + env(safe-area-inset-bottom));
        }

        .icon svg {
          width: 1.25rem;
          height: 1.25rem;
        }
      }

      /* Carril lateral */
      @media (min-width: 48rem) {
        :host {
          inset-block: 0;
          inset-inline: 0 auto;
          width: 6rem;
          overflow-y: auto;
          background: linear-gradient(180deg, #fff 0, #fff 70%, var(--kr-blue-100) 100%);
          border-block-start: 0;
          border-inline-end: 1px solid var(--kr-line);
          border-inline-start: 4px solid var(--kr-orange-500);
          box-shadow: none;
        }

        nav {
          flex-direction: column;
          height: 100%;
          padding: var(--kr-space-4) 0;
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

        .mark {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 2.75rem;
          aspect-ratio: 3 / 4;
          font-size: 1.375rem;
          color: #fff;
          background: var(--kr-blue-600);
          border-radius: 0.375rem;
          box-shadow: 3px 3px 0 var(--kr-ink);
        }

        .wordmark {
          display: none;
          font-size: 1.5rem;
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

        .wordmark {
          display: inline;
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

        li a.active {
          background: var(--kr-blue-100);
          box-shadow: inset 4px 0 0 var(--kr-orange-500);
        }

        .label--identity {
          font-size: inherit;
        }

        .icon--avatar {
          width: 1.75rem;
          height: 1.75rem;
        }

        li a.active .icon {
          color: var(--kr-blue-600);
          background: none;
          box-shadow: none;
        }

        li a:focus-visible {
          outline-offset: 0.125rem;
        }
      }
    `
  ]
})
export class AppNavComponent {
  private readonly auth = inject(AuthSessionService);
  protected readonly identity = inject(UserProfileService);

  private readonly baseItems: readonly NavItem[] = [
    { path: '/colecciones', label: 'Colecciones', icon: 'collections' },
    { path: '/catalogo', label: 'Catálogo', icon: 'catalog' },
    { path: '/favoritos', label: 'Favoritos', icon: 'favorites' },
    { path: '/mi-espacio', label: 'Mi espacio', icon: 'space' }
  ];

  /** «Administración» solo existe en el DOM para `admin` y `superadmin`. */
  protected readonly items = computed<readonly NavItem[]>(() =>
    this.auth.isAdmin()
      ? [...this.baseItems, { path: '/admin', label: 'Administración', short: 'Admin', icon: 'admin' }]
      : this.baseItems
  );
}
