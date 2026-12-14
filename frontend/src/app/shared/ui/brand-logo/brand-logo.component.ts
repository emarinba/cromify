import { Component, computed, input } from '@angular/core';
import { KromlyMarkComponent } from './kromly-mark.component';

const ICON_REM = { sm: 1.75, md: 2.5, lg: 4 } as const;
const TEXT_REM = { sm: 1.125, md: 1.5, lg: 2.25 } as const;

/** Logotipo de Kromly: isotipo solo (`icon`) o isotipo + «Kromly» (`full`), con subtítulo opcional. */
@Component({
  selector: 'app-brand-logo',
  standalone: true,
  imports: [KromlyMarkComponent],
  template: `
    <span class="kr-logo">
      <app-kromly-mark class="mark" [style.width.rem]="iconRem()" [style.height.rem]="iconRem()" />
      @if (variant() === 'full') {
        <span class="text">
          <span class="word" [style.font-size.rem]="textRem()">Kromly<span class="dot">.</span></span>
          @if (subtitle()) {
            <span class="sub">{{ subtitle() }}</span>
          }
        </span>
      }
    </span>
  `,
  styles: [
    `
      :host { display: inline-block; max-width: 100%; }
      .kr-logo { display: inline-flex; align-items: center; gap: 0.5em; max-width: 100%; }
      .mark { flex: none; }
      .text { display: flex; flex-direction: column; min-width: 0; }
      .word { font-family: var(--kr-font-display); font-weight: 800; line-height: 1.1; letter-spacing: -0.02em; color: var(--brand-ink, #0f172a); }
      .dot { color: var(--brand-accent, #f97316); }
      .sub { font-size: 0.8125rem; font-weight: 500; line-height: 1.3; color: var(--kr-muted); }
    `
  ]
})
export class BrandLogoComponent {
  readonly variant = input<'icon' | 'full'>('full');
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly subtitle = input('');

  protected readonly iconRem = computed(() => ICON_REM[this.size()]);
  protected readonly textRem = computed(() => TEXT_REM[this.size()]);
}
