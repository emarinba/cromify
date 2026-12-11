import { Component, computed, input } from '@angular/core';
import { demoAlbums } from './demo-albums';

const PALETTES: readonly (readonly [string, string])[] = [
  ['#1a3d7c', '#4a7bd0'],
  ['#0b6b3a', '#4fae7a'],
  ['#8a3b12', '#e0864a'],
  ['#5b2a86', '#a46bd4']
];

/** Portada sintética de un álbum (no hay imágenes reales en la demostración). Es decorativa: el título va aparte. */
@Component({
  selector: 'app-demo-cover',
  standalone: true,
  template: `
    <span class="cover" aria-hidden="true" [style.background]="gradient()">
      <span class="initial">{{ initial() }}</span>
    </span>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .cover {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
        min-height: 4rem;
        aspect-ratio: 3 / 4;
        border-radius: 0.5rem;
        box-shadow: inset 0 0 0 3px rgba(255, 255, 255, 0.35);
      }

      .initial {
        font-size: 2rem;
        font-weight: 800;
        color: #fff;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
      }
    `
  ]
})
export class DemoCoverComponent {
  readonly albumId = input.required<string>();
  readonly title = input('');

  protected readonly gradient = computed(() => {
    const index = Math.max(0, demoAlbums.findIndex((album) => album.id === this.albumId()));
    const [from, to] = PALETTES[index % PALETTES.length];
    return `linear-gradient(135deg, ${from}, ${to})`;
  });

  protected readonly initial = computed(() => {
    const last = this.title().trim().split(/\s+/).pop() ?? '';
    return last.length <= 2 ? last.toUpperCase() : (last.charAt(0).toUpperCase() || '?');
  });
}
