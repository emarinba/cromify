import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthSessionService } from '../../core/auth/auth-session.service';
import { DemoTradesComponent } from '../catalog-demo/demo-trades.component';
import { DemoCollectionStore } from '../catalog-demo/demo-collection-store';
import { UserProfileService } from '../../core/auth/user-profile.service';
import { BrandLogoComponent } from '../../shared/ui/brand-logo/brand-logo.component';
import { AvatarComponent } from '../../shared/ui/avatar/avatar.component';

/** Mi espacio: perfil y cambios en marcha. El listado de álbumes vive en «Mis colecciones». */
@Component({
  selector: 'app-my-space',
  standalone: true,
  imports: [RouterLink, DemoTradesComponent, AvatarComponent, BrandLogoComponent],
  template: `
    <section aria-labelledby="my-space-heading">
      <header class="kr-page-header">
        <h1 id="my-space-heading">Mi espacio</h1>
      </header>

      <div class="profile">
        <app-avatar [avatar]="profile.avatar()" [initials]="profile.initials()" [color]="profile.avatarColor()" [size]="3.5" />
        <div class="who">
          <p class="name">{{ profile.label() }}</p>
          <a class="kr-link" routerLink="/mi-espacio/perfil">Editar perfil</a>
        </div>
      </div>

      <ul class="stats" aria-label="Resumen de mi colección">
        <li><strong>{{ albumsActive() }}</strong><span>{{ albumsActive() === 1 ? 'álbum' : 'álbumes' }}</span></li>
        <li><strong>{{ owned() }}</strong><span>{{ owned() === 1 ? 'cromo' : 'cromos' }}</span></li>
        <li><strong>{{ extras() }}</strong><span>{{ extras() === 1 ? 'repetido' : 'repetidos' }}</span></li>
        <li><strong>{{ traded() }}</strong><span>en cambio</span></li>
      </ul>

      <div class="block">
        <h2>Cambios</h2>
        <app-demo-trades label="Cambios en marcha" />
      </div>

      <p class="more"><a class="kr-link" routerLink="/colecciones">Ir a Mis colecciones</a></p>

      <div class="session">
        <button type="button" class="kr-btn kr-btn--secondary" (click)="logout()">Cerrar sesión</button>
      </div>

      <footer class="brand-foot"><app-brand-logo size="md" /></footer>
    </section>
  `,
  styles: [
    `
      .brand-foot {
        display: flex;
        justify-content: center;
        margin-block-start: var(--kr-space-8);
      }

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

      .who {
        min-width: 0;
      }

      .name {
        margin: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-family: var(--kr-font-display);
        font-size: 1.0625rem;
        font-weight: 600;
        line-height: 1.41;
      }

      .stats {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: var(--kr-space-2);
        margin: var(--kr-space-4) 0 0;
        padding: 0;
        list-style: none;
      }

      .stats li {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: var(--kr-space-3) var(--kr-space-2);
        background: var(--kr-surface);
        border-radius: var(--kr-radius-lg);
      }

      .stats strong {
        font-family: var(--kr-font-display);
        font-size: 1.25rem;
      }

      .stats span {
        font-size: 0.75rem;
        color: var(--kr-muted, #51607d);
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
  protected readonly profile = inject(UserProfileService);
  private readonly auth = inject(AuthSessionService);
  private readonly router = inject(Router);
  private readonly store = inject(DemoCollectionStore);

  protected readonly albumsActive = computed(() => this.store.addedAlbumIds().size);
  protected readonly owned = computed(() => this.store.ownedIds().size);
  protected readonly traded = computed(() => this.store.obtainedIds().size);
  protected readonly extras = computed(() => {
    let total = 0;
    for (const n of this.store.extras().values()) total += n;
    return total;
  });

  protected logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/');
  }
}
