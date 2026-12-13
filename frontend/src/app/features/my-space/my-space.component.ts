import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthSessionService } from '../../core/auth/auth-session.service';
import { DemoTradesComponent } from '../catalog-demo/demo-trades.component';
import { DemoProfileStore } from '../profile/demo-profile-store';

/** Mi espacio: perfil y cambios en marcha. El listado de álbumes vive en «Mis colecciones». */
@Component({
  selector: 'app-my-space',
  standalone: true,
  imports: [RouterLink, DemoTradesComponent],
  template: `
    <section aria-labelledby="my-space-heading">
      <header class="kr-page-header">
        <h1 id="my-space-heading">Mi espacio</h1>
      </header>

      <div class="profile">
        <span class="avatar" aria-hidden="true">{{ initial() }}</span>
        <div class="who">
          <p class="name">{{ profile.displayName() }}</p>
          <a class="kr-link" routerLink="/mi-espacio/perfil">Editar perfil</a>
        </div>
      </div>

      <div class="block">
        <h2>Cambios</h2>
        <app-demo-trades label="Cambios en marcha" />
      </div>

      <p class="more"><a class="kr-link" routerLink="/colecciones">Ir a Mis colecciones</a></p>

      <div class="session">
        <button type="button" class="kr-btn kr-btn--secondary" (click)="logout()">Cerrar sesión</button>
      </div>
    </section>
  `,
  styles: [
    `
      .session {
        margin-block-start: var(--kr-space-6);
      }

      .profile {
        display: flex;
        align-items: center;
        gap: var(--kr-space-4);
        padding: var(--kr-space-4);
        background: var(--kr-surface);
        border-radius: var(--kr-radius-lg);
      }

      .avatar {
        display: flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: 3.5rem;
        height: 3.5rem;
        font-family: var(--kr-font-display);
        font-size: 1.5rem;
        font-weight: 700;
        color: #fff;
        background: var(--kr-blue-600);
        border-radius: 50%;
      }

      .name {
        margin: 0;
        font-family: var(--kr-font-display);
        font-size: 1.0625rem;
        font-weight: 600;
        line-height: 1.41;
      }

      .block {
        margin-block-start: var(--kr-space-6);
        padding: var(--kr-space-4);
        background: var(--kr-surface);
        border-radius: var(--kr-radius-lg);
      }

      h2 {
        margin: 0 0 var(--kr-space-3);
        font-family: var(--kr-font-display);
        font-size: 1.0625rem;
        font-weight: 600;
        line-height: 1.41;
      }

      .more {
        margin-block-start: var(--kr-space-4);
      }
    `
  ]
})
export class MySpaceComponent {
  protected readonly profile = inject(DemoProfileStore);
  private readonly auth = inject(AuthSessionService);
  private readonly router = inject(Router);

  protected logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/');
  }
  protected readonly initial = computed(() => this.profile.displayName().trim().charAt(0).toUpperCase() || '?');
}
