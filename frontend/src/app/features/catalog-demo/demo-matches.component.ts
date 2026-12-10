import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { demoAlbums } from './demo-albums';
import { DemoCollectionStore } from './demo-collection-store';
import { getSharedCollectors } from './demo-missing-sharing';
import { getDemoAlbumContent } from './demo-stickers';

@Component({
  selector: 'app-demo-matches',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section aria-labelledby="matches-heading">
      @if (album(); as currentAlbum) {
        <a class="back-link" [routerLink]="['/albums', currentAlbum.id, 'missing']">Volver a faltantes de otros coleccionistas</a>
        <h2 id="matches-heading">Coincidencias con mis repetidos: {{ currentAlbum.title }}</h2>
        <p class="note">
          Datos ficticios de demostración. Se comparan tus cromos repetidos (2 o más unidades) con los faltantes de
          participantes que han activado compartirlos. No se modifica nada ni se gestionan intercambios.
        </p>

        @if (duplicateCount() === 0) {
          <div class="empty">
            <p>No tienes cromos repetidos en este álbum, así que no hay nada que ofrecer todavía.</p>
          </div>
        } @else if (matches().length === 0) {
          <div class="empty">
            <p>
              Tienes {{ duplicateCount() === 1 ? '1 cromo repetido' : duplicateCount() + ' cromos repetidos' }}, pero ningún
              participante que comparta sus faltantes necesita ahora ninguno de ellos.
            </p>
          </div>
        } @else {
          <div class="overview" role="group" aria-label="Resumen de coincidencias del álbum">
            <p><strong>{{ overview().participants }}</strong> {{ overview().participants === 1 ? 'participante' : 'participantes' }} con coincidencias</p>
            <p><strong>{{ overview().stickers }}</strong> {{ overview().stickers === 1 ? 'cromo distinto' : 'cromos distintos' }} que puedes ofrecer</p>
            <p><strong>{{ overview().units }}</strong> {{ overview().units === 1 ? 'unidad repetida' : 'unidades repetidas' }} en total</p>
          </div>
          <p class="note">
            Un mismo cromo puede interesar a varios participantes: en el resumen del álbum se cuenta una sola vez, y sus
            unidades repetidas no se suman por participante.
          </p>
          <ul class="collectors">
            @for (match of matches(); track match.id) {
              <li class="collector">
                <h3>{{ match.alias }}</h3>
                <p class="count">
                  Puedes ofrecerle <strong>{{ match.items.length }}</strong>
                  {{ match.items.length === 1 ? 'cromo distinto' : 'cromos distintos' }}
                  · <strong>{{ match.units }}</strong>
                  {{ match.units === 1 ? 'unidad repetida' : 'unidades repetidas' }} disponibles
                </p>
                <ul class="stickers">
                  @for (item of match.items; track item.id) {
                    <li [attr.data-sticker-id]="item.id">
                      @if (item.visibleCode) {
                        <span class="code">{{ item.visibleCode }}</span>
                      }
                      <span>{{ item.title }}</span>
                      <span class="spare">
                        {{ item.spare === 1 ? '1 unidad repetida disponible' : item.spare + ' unidades repetidas disponibles' }}
                      </span>
                    </li>
                  }
                </ul>
              </li>
            }
          </ul>
        }
      } @else {
        <a class="back-link" routerLink="/">Volver al catálogo</a>
        <h2 id="matches-heading">Álbum no encontrado</h2>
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

      .empty {
        padding: 1.5rem;
        text-align: center;
        border: 2px dashed #5f6368;
        border-radius: 0.5rem;
      }

      .overview {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
        gap: 0.5rem 1rem;
        margin-block-end: 1rem;
        padding: 1rem;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
      }

      .overview p {
        margin: 0;
      }

      .collectors,
      .stickers {
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .collectors {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
        gap: 1rem;
      }

      .collector {
        padding: 1rem;
        border: 1px solid #5f6368;
        border-inline-start: 6px solid #0b6b3a;
        border-radius: 0.375rem;
      }

      .collector h3 {
        margin: 0;
      }

      .count {
        margin: 0.25rem 0 0.75rem;
        color: #3c4043;
      }

      .stickers {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }

      .stickers li {
        display: flex;
        flex-wrap: wrap;
        gap: 0.25rem 0.5rem;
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

      .spare {
        font-size: 0.875rem;
        font-weight: 600;
        color: #0b6b3a;
      }
    `
  ]
})
export class DemoMatchesComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly quantities = inject(DemoCollectionStore).quantities;
  private readonly albumId = toSignal(this.route.paramMap.pipe(map((params) => params.get('albumId'))), {
    initialValue: this.route.snapshot.paramMap.get('albumId')
  });

  readonly album = computed(() => demoAlbums.find((item) => item.id === this.albumId()));

  /** Repetidos del usuario en este álbum: id de cromo → unidades sobrantes (cantidad - 1), solo si cantidad ≥ 2. */
  private readonly spare = computed(() => {
    const album = this.album();
    const quantities = this.quantities();
    const spare = new Map<string, number>();
    if (!album) return spare;
    for (const sticker of getDemoAlbumContent(album.id).stickers) {
      const quantity = quantities.get(sticker.id) ?? 0;
      if (quantity >= 2) spare.set(sticker.id, quantity - 1);
    }
    return spare;
  });

  readonly duplicateCount = computed(() => this.spare().size);

  /** Solo participantes que comparten (lo garantiza getSharedCollectors) y con al menos una coincidencia. */
  readonly matches = computed(() => {
    const album = this.album();
    const spare = this.spare();
    if (!album) return [];
    return getSharedCollectors(album.id)
      .map((collector) => ({
        id: collector.id,
        alias: collector.alias,
        items: collector.missing.flatMap((sticker) => {
          const units = spare.get(sticker.id);
          return units ? [{ ...sticker, spare: units }] : [];
        })
      }))
      .filter((match) => match.items.length > 0)
      .map((match) => ({ ...match, units: match.items.reduce((sum, item) => sum + item.spare, 0) }));
  });

  /** Cada cromo distinto se cuenta una vez aunque lo necesiten varios participantes; las unidades son las tuyas, sin repetir. */
  readonly overview = computed(() => {
    const spareByStickerId = new Map<string, number>();
    for (const match of this.matches()) {
      for (const item of match.items) spareByStickerId.set(item.id, item.spare);
    }
    let units = 0;
    for (const spare of spareByStickerId.values()) units += spare;
    return { participants: this.matches().length, stickers: spareByStickerId.size, units };
  });
}
