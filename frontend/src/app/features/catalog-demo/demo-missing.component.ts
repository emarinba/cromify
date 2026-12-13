import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { demoAlbums } from './demo-albums';
import { countSharingCollectors, getSharedCollectors } from './demo-missing-sharing';

@Component({
  selector: 'app-demo-missing',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section aria-labelledby="missing-heading">
      @if (album; as currentAlbum) {
        <a class="back-link" [routerLink]="['/albums', currentAlbum.id, 'collection']">Volver a mi colección</a>
        <h1 id="missing-heading">Cromos que faltan a otros: {{ currentAlbum.title }}</h1>
        <p class="note">
          Datos ficticios de demostración. Los participantes no son personas reales y no se guarda nada.
        </p>
        <p class="privacy">
          Solo aparecen participantes que han activado la opción de compartir sus faltantes.
          Los demás no se muestran.
        </p>

        <p>
          <a [routerLink]="['/albums', currentAlbum.id, 'matches']">Ver coincidencias con mis repetidos</a>
        </p>

        @if (!hasAnySharing) {
          <div class="empty">
            <p>Todavía no hay participantes que compartan sus faltantes.</p>
          </div>
        } @else if (collectors.length === 0) {
          <div class="empty">
            <p>No hay coincidencias para este álbum: ningún participante comparte faltantes de «{{ currentAlbum.title }}».</p>
          </div>
        } @else {
          <h3>{{ currentAlbum.title }}</h3>
          <ul class="collectors">
            @for (collector of collectors; track collector.id) {
              <li class="collector">
                <h4>{{ collector.alias }}</h4>
                <p class="count">
                  {{ collector.missing.length === 1 ? 'Le falta 1 cromo' : 'Le faltan ' + collector.missing.length + ' cromos' }}
                </p>
                <ul class="stickers">
                  @for (sticker of collector.missing; track sticker.id) {
                    <li [attr.data-sticker-id]="sticker.id">
                      @if (sticker.visibleCode) {
                        <span class="code">{{ sticker.visibleCode }}</span>
                      }
                      <span>{{ sticker.title }}</span>
                    </li>
                  }
                </ul>
              </li>
            }
          </ul>
        }
      } @else {
        <a class="back-link" routerLink="/catalogo">Volver al catálogo</a>
        <h1 id="missing-heading">Álbum no encontrado</h1>
        <p>No existe un álbum con ese identificador en el catálogo de demostración.</p>
      }
    </section>
  `,
  styles: [
    `
      .back-link {
        display: inline-block;
        margin-block-end: 1rem;
      }

      .note {
        color: #5f6368;
      }

      .privacy {
        padding: 0.75rem 1rem;
        background: #e8f0fe;
        border-inline-start: 6px solid #1a3d7c;
        border-radius: 0.375rem;
      }

      .empty {
        padding: 1.5rem;
        text-align: center;
        border: 2px dashed #5f6368;
        border-radius: 0.5rem;
      }

      .collectors,
      .stickers {
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .collectors {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr));
        gap: 1rem;
      }

      .collector {
        padding: 1rem;
        border: 1px solid #5f6368;
        border-inline-start: 6px solid #1a3d7c;
        border-radius: 0.375rem;
      }

      .collector h4 {
        margin: 0;
      }

      .count {
        margin: 0.25rem 0 0.75rem;
        color: #3c4043;
      }

      .stickers {
        display: flex;
        flex-direction: column;
        gap: 0.375rem;
      }

      .stickers li {
        display: flex;
        gap: 0.5rem;
        align-items: baseline;
      }

      .code {
        min-width: 3rem;
        padding: 0 0.5rem;
        font-weight: 700;
        text-align: center;
        background: #e8eaed;
        border-radius: 999px;
      }
    `
  ]
})
export class DemoMissingComponent {
  private readonly route = inject(ActivatedRoute);
  readonly album = demoAlbums.find((item) => item.id === this.route.snapshot.paramMap.get('albumId'));
  readonly collectors = this.album ? getSharedCollectors(this.album.id) : [];
  readonly hasAnySharing = countSharingCollectors() > 0;
}
