import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { demoAlbums } from './demo-albums';

@Component({
  selector: 'app-demo-album-detail',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section aria-labelledby="album-detail-heading">
      <a class="back-link" routerLink="/">Volver al catálogo</a>
      @if (album; as currentAlbum) {
        <article class="album-detail">
          <h2 id="album-detail-heading">{{ currentAlbum.title }}</h2>
          <p>Ficha de demostración. Solo se muestra el nombre disponible en estos datos.</p>
        </article>
      } @else {
        <div class="not-found">
          <h2 id="album-detail-heading">Álbum no encontrado</h2>
          <p>No existe un álbum con ese identificador en el catálogo de demostración.</p>
        </div>
      }
    </section>
  `,
  styles: [
    `
      .album-detail,
      .not-found {
        max-width: 48rem;
      }

      .album-detail {
        padding: 1rem;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
      }

      .album-detail h2 {
        margin-block-start: 0;
      }

      .back-link {
        display: inline-block;
        margin-block-end: 1rem;
      }

      @media (min-width: 40rem) {
        .album-detail {
          padding: 1.5rem;
        }
      }
    `
  ]
})
export class DemoAlbumDetailComponent {
  private readonly route = inject(ActivatedRoute);
  readonly album = demoAlbums.find(
    (item) => item.id === this.route.snapshot.paramMap.get('albumId')
  );
}
