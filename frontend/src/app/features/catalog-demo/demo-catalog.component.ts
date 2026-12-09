import { Component } from '@angular/core';
import { demoAlbums } from './demo-albums';

@Component({
  selector: 'app-demo-catalog',
  standalone: true,
  template: `
    <section aria-labelledby="catalog-heading">
      <h2 id="catalog-heading">Catálogo de demostración</h2>
      <p>
        Datos sintéticos de solo lectura. No representan álbumes reales ni se guardan.
      </p>
      <ul class="album-list">
        @for (album of albums; track album.id) {
          <li>
            <article>
              <h3>{{ album.title }}</h3>
            </article>
          </li>
        }
      </ul>
      <p>
        Seleccionar un álbum y guardarlo en una colección requiere identidad y persistencia;
        esas acciones todavía no están disponibles.
      </p>
    </section>
  `,
  styles: [
    `
      .album-list {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
        gap: 1rem;
        padding: 0;
        list-style: none;
      }

      article {
        height: 100%;
        padding: 1rem;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
      }

      h3 {
        margin: 0;
      }
    `
  ]
})
export class DemoCatalogComponent {
  readonly albums = demoAlbums;
}
