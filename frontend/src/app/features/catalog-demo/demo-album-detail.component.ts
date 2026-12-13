import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DemoCoverComponent } from './demo-cover.component';
import { demoAlbums } from './demo-albums';
import { DemoCollectionStore } from './demo-collection-store';
import { DemoFavoritesStore } from './demo-favorites-store';
import { getDemoAlbumPages } from './demo-album-pages';
import {
  DemoAlbumContent,
  childSections,
  getDemoAlbumContent,
  stickerIdsInSubtree
} from './demo-stickers';

interface SectionNode {
  readonly id: string;
  readonly title: string;
  readonly code: string | null;
  readonly stickerCount: number;
  readonly children: readonly SectionNode[];
}

function buildTree(content: DemoAlbumContent, parentId: string | null): readonly SectionNode[] {
  return childSections(content, parentId).map((section) => ({
    id: section.id,
    title: section.title,
    code: section.code,
    stickerCount: stickerIdsInSubtree(content, section.id).length,
    children: buildTree(content, section.id)
  }));
}

function depthOf(nodes: readonly SectionNode[]): number {
  return nodes.reduce((max, node) => Math.max(max, 1 + depthOf(node.children)), 0);
}

@Component({
  selector: 'app-demo-album-detail',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet, DemoCoverComponent],
  template: `
    <section aria-labelledby="album-detail-heading">
      <a class="back-link" routerLink="/catalogo">Volver al catálogo</a>
      @if (album; as currentAlbum) {
        <article class="album-detail">
          <header class="hero">
            <div class="cover-box"><app-demo-cover [albumId]="currentAlbum.id" [title]="currentAlbum.title" /></div>
            <p class="kicker">Álbum de demostración</p>
            <h1 id="album-detail-heading">{{ currentAlbum.title }}</h1>
            <p class="lead">{{ summary }}</p>
            <div class="hero-actions">
              @if (isAdded()) {
                <p class="added" role="status">✓ Álbum en mi espacio</p>
                <a class="cta" [routerLink]="['/albums', currentAlbum.id, 'collection']">Abrir mis cromos</a>
                <button type="button" class="secondary" (click)="store.removeAlbum(currentAlbum.id)">
                  Quitar de mi espacio
                </button>
              } @else {
                <button type="button" class="cta" (click)="store.addAlbum(currentAlbum.id)">
                  Asociarme a este álbum
                </button>
              }
              @if (isFavorite()) {
                <p class="added">★ Álbum favorito</p>
              }
              <button type="button" class="secondary" (click)="favorites.toggle(currentAlbum.id)">
                {{ isFavorite() ? '★ Quitar de favoritos' : '☆ Marcar como favorito' }}
              </button>
            </div>
          </header>

          <dl class="facts" aria-label="Contenido del álbum">
            <div>
              <dt>Cromos</dt>
              <dd>{{ stickerTotal }}</dd>
            </div>
            @if (sectionTotal > 0) {
              <div>
                <dt>Secciones</dt>
                <dd>{{ sectionTotal }}</dd>
              </div>
              <div>
                <dt>Niveles de secciones</dt>
                <dd>{{ levels }}</dd>
              </div>
            }
            <div>
              <dt>Páginas con distribución</dt>
              <dd>{{ pageTotal > 0 ? pageTotal + ' páginas' : 'No disponible' }}</dd>
            </div>
          </dl>

          <section class="structure" aria-labelledby="structure-heading">
            <h3 id="structure-heading">Estructura</h3>
            @if (tree.length === 0) {
              <p>Colección plana: los {{ stickerTotal }} cromos están directamente en el álbum, sin secciones.</p>
            } @else {
              <p>
                Las secciones organizan los cromos de forma lógica. No equivalen a las páginas físicas del álbum.
                @if (rootStickers > 0) {
                  {{ rootStickers === 1 ? 'Hay 1 cromo' : 'Hay ' + rootStickers + ' cromos' }} fuera de cualquier sección.
                }
              </p>
              <ng-container *ngTemplateOutlet="branch; context: { $implicit: tree }" />
            }
          </section>
        </article>

        <ng-template #branch let-nodes>
          <ul class="tree">
            @for (node of nodes; track node.id) {
              <li>
                <a
                  [routerLink]="['/albums', album!.id, 'collection']"
                  [queryParams]="{ section: node.id }"
                >
                  {{ node.title }}
                </a>
                @if (node.code) {
                  <span class="code">({{ node.code }})</span>
                }
                <span class="count">{{ node.stickerCount === 1 ? '1 cromo' : node.stickerCount + ' cromos' }}</span>
                @if (node.children.length > 0) {
                  <ng-container *ngTemplateOutlet="branch; context: { $implicit: node.children }" />
                }
              </li>
            }
          </ul>
        </ng-template>
      } @else {
        <div class="not-found">
          <h1 id="album-detail-heading">Álbum no encontrado</h1>
          <p>No existe un álbum con ese identificador en el catálogo de demostración.</p>
        </div>
      }
    </section>
  `,
  styles: [
    `
      .cover-box {
        width: 6.5rem;
        margin-block-end: 0.75rem;
      }

      .album-detail,
      .not-found {
        max-width: 48rem;
      }

      .back-link {
        display: inline-block;
        margin-block-end: 1rem;
      }

      .hero {
        padding: 1.25rem;
        color: #fff;
        background: #1a3d7c;
        border-radius: 0.5rem;
      }

      .kicker {
        margin: 0;
        font-size: 0.875rem;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }

      .hero h1 {
        margin: 0.25rem 0 0.5rem;
      }

      .lead {
        margin: 0 0 1rem;
      }

      .hero-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem 1rem;
        align-items: center;
      }

      .added {
        margin: 0;
        font-weight: 700;
      }

      .cta {
        display: inline-flex;
        align-items: center;
        min-height: 2.75rem;
        padding: 0 1.25rem;
        font: inherit;
        font-weight: 700;
        color: #1a3d7c;
        text-decoration: none;
        cursor: pointer;
        background: #fff;
        border: 0;
        border-radius: 999px;
      }

      .secondary,
      .secondary-link {
        display: inline-flex;
        align-items: center;
        min-height: 2.75rem;
        padding: 0 1.25rem;
        font: inherit;
        color: #fff;
        text-decoration: underline;
        cursor: pointer;
        background: transparent;
        border: 1px solid #fff;
        border-radius: 999px;
      }

      .secondary-link {
        border-color: transparent;
      }

      .facts {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 0.75rem;
        margin: 1rem 0 0;
      }

      .facts > div {
        padding: 0.75rem;
        border: 1px solid #5f6368;
        border-radius: 0.375rem;
      }

      .facts dt {
        font-size: 0.875rem;
        color: #3c4043;
      }

      .facts dd {
        margin: 0.125rem 0 0;
        font-size: 1.25rem;
        font-weight: 700;
      }

      .structure {
        margin-block-start: 1.5rem;
      }

      .structure h3 {
        margin-block-end: 0.5rem;
      }

      .tree {
        margin: 0.5rem 0 0;
        padding-inline-start: 1.25rem;
      }

      .tree li {
        margin-block: 0.5rem;
      }

      .tree a {
        display: inline-block;
        min-height: 1.5rem;
        font-weight: 600;
      }

      .code,
      .count {
        margin-inline-start: 0.375rem;
        font-size: 0.875rem;
        color: #3c4043;
      }

      @media (min-width: 40rem) {
        .hero {
          padding: 2rem;
        }

        .facts {
          grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
        }
      }
    `
  ]
})
export class DemoAlbumDetailComponent {
  private readonly route = inject(ActivatedRoute);
  readonly store = inject(DemoCollectionStore);
  readonly favorites = inject(DemoFavoritesStore);
  readonly album = demoAlbums.find(
    (item) => item.id === this.route.snapshot.paramMap.get('albumId')
  );

  private readonly content: DemoAlbumContent = this.album
    ? getDemoAlbumContent(this.album.id)
    : { sections: [], stickers: [] };

  readonly isFavorite = computed(() => !!this.album && this.favorites.favoriteAlbumIds().has(this.album.id));
  readonly isAdded = computed(() => !!this.album && this.store.addedAlbumIds().has(this.album.id));

  readonly stickerTotal = this.content.stickers.length;
  readonly sectionTotal = this.content.sections.length;
  readonly rootStickers = this.content.stickers.filter((sticker) => sticker.parentId === null).length;
  readonly tree = buildTree(this.content, null);
  readonly levels = depthOf(this.tree);
  readonly pageTotal = this.album ? getDemoAlbumPages(this.album.id, this.content.stickers).length : 0;

  /** Descripción generada solo a partir de la estructura real de los datos. */
  readonly summary =
    this.sectionTotal === 0
      ? `Colección plana de ${this.stickerTotal} cromos.`
      : `${this.stickerTotal} cromos organizados en ${this.sectionTotal} ${
          this.sectionTotal === 1 ? 'sección' : 'secciones'
        }.`;
}
