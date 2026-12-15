import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CatalogStore } from './catalog-store';

/** Faltantes de otros coleccionistas: aún no hay datos reales, así que se muestra un estado vacío. */
@Component({
  selector: 'app-missing',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section aria-labelledby="missing-heading">
      @if (album; as currentAlbum) {
        <a class="back-link" [routerLink]="['/albums', currentAlbum.id, 'collection']">Volver a mi colección</a>
        <h1 id="missing-heading">Cromos que faltan a otros: {{ currentAlbum.title }}</h1>
        <div class="empty">
          <p><strong>Aún no hay coincidencias disponibles.</strong></p>
          <p>Pronto podrás cruzar tus repetidos y faltas con otros coleccionistas.</p>
        </div>
      } @else {
        <a class="back-link" routerLink="/catalogo">Volver al catálogo</a>
        <h1 id="missing-heading">Álbum no encontrado</h1>
        <p>No existe un álbum con ese identificador en el catálogo.</p>
      }
    </section>
  `,
  styles: [
    `
      .back-link {
        display: inline-block;
        margin-block-end: 1rem;
      }

      .empty {
        padding: 1.5rem;
        text-align: center;
        border: 2px dashed #5f6368;
        border-radius: 0.5rem;
      }

      .empty p {
        margin: 0.25rem 0;
      }
    `
  ]
})
export class MissingComponent {
  private readonly route = inject(ActivatedRoute);
  readonly album = inject(CatalogStore).albumById(this.route.snapshot.paramMap.get('albumId'));
}
