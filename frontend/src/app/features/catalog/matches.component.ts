import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { CatalogStore } from './catalog-store';

/** Coincidencias con otros coleccionistas: aún no hay datos reales, así que se muestra un estado vacío. */
@Component({
  selector: 'app-matches',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section aria-labelledby="matches-heading">
      @if (album(); as currentAlbum) {
        <a class="back-link" [routerLink]="['/albums', currentAlbum.id, 'collection']">Volver a mi colección</a>
        <h1 id="matches-heading">Coincidencias con mis repetidos: {{ currentAlbum.title }}</h1>
        <div class="empty">
          <p><strong>Aún no hay coincidencias disponibles.</strong></p>
          <p>Pronto podrás cruzar tus repetidos y faltas con otros coleccionistas.</p>
        </div>
      } @else {
        <a class="back-link" routerLink="/catalogo">Volver al catálogo</a>
        <h1 id="matches-heading">Álbum no encontrado</h1>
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
export class MatchesComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly catalog = inject(CatalogStore);
  private readonly albumId = toSignal(this.route.paramMap.pipe(map((params) => params.get('albumId'))), {
    initialValue: this.route.snapshot.paramMap.get('albumId')
  });

  readonly album = computed(() => this.catalog.albumById(this.albumId()));
}
