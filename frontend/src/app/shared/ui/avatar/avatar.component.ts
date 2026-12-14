import { Component, computed, input } from '@angular/core';
import { KromlyMarkComponent } from '../brand-logo/kromly-mark.component';
import { findPreset } from './avatar-presets';

/**
 * Avatar circular decorativo: foto (solo https), emblema `preset:<id>` o iniciales sobre un color propio.
 * El nombre accesible lo aporta quien lo usa (el avatar es `aria-hidden`).
 */
@Component({
  selector: 'app-avatar',
  standalone: true,
  imports: [KromlyMarkComponent],
  template: `
    <span class="avatar" aria-hidden="true" [style.width.rem]="size()" [style.height.rem]="size()" [style.background]="background()" [style.font-size.rem]="size() * 0.4">
      @if (photo(); as url) {
        <img [src]="url" alt="" referrerpolicy="no-referrer" />
      } @else if (preset(); as p) {
        @if (p.id === 'kromly') {
          <app-kromly-mark [style.width.rem]="size() * 0.72" [style.height.rem]="size() * 0.72" />
        } @else {
        <svg viewBox="0 0 24 24" [style.width.rem]="size() * 0.58" [style.height.rem]="size() * 0.58" fill="none" stroke="#fff" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" focusable="false">
          <path [attr.d]="p.d" />
        </svg>
        }
      } @else {
        {{ initials() }}
      }
    </span>
  `,
  styles: [
    `
      :host { display: inline-flex; flex: none; }
      .avatar { box-shadow: inset 0 0 0 1px rgba(15, 27, 51, 0.12); display: inline-flex; align-items: center; justify-content: center; overflow: hidden; font-family: var(--kr-font-display); font-weight: 700; line-height: 1; color: #fff; border-radius: 50%; }
      img { width: 100%; height: 100%; object-fit: cover; }
    `
  ]
})
export class AvatarComponent {
  /** `avatar_url` del perfil: URL https, `preset:<id>` o vacío. */
  readonly avatar = input<string | null>(null);
  readonly initials = input('?');
  /** Fondo por defecto (degradado derivado del id). */
  readonly color = input('#1a3d7c');
  /** Tamaño en rem. */
  readonly size = input(2);

  protected readonly preset = computed(() => findPreset(this.avatar()));
  protected readonly photo = computed(() => {
    const a = this.avatar();
    return a && /^https:\/\//i.test(a) ? a : null;
  });
  protected readonly background = computed(() => this.preset()?.bg ?? this.color());
}
