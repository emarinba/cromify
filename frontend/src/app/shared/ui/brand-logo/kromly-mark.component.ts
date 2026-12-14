import { Component } from '@angular/core';

/** Isotipo de Kromly: tres cromos en abanico formando una «K». SVG puro, ocupa el ancho del contenedor. */
@Component({
  selector: 'app-kromly-mark',
  standalone: true,
  template: `
    <svg viewBox="0 0 128 128" width="100%" height="100%" aria-hidden="true" focusable="false">
      <g transform="translate(6 0)">
          <g>
            <rect x="12" y="14" width="36" height="100" rx="7" fill="#1E3A8A" stroke="#172554" stroke-width="2.5"/>
            <polygon points="39,14 48,14 48,23" fill="#fff"/>
            <polygon points="39,14 48,23 39,23" fill="#E5E7EB" stroke="#172554" stroke-width="1" stroke-linejoin="round"/>
            <polygon points="12,105 12,114 21,114" fill="#fff"/>
            <polygon points="12,105 21,114 21,105" fill="#E5E7EB" stroke="#172554" stroke-width="1" stroke-linejoin="round"/>
          </g>
          <g class="kr-mid">
            <g transform="translate(78 88) rotate(-50)">
              <rect x="-14" y="-35" width="28" height="70" rx="6" fill="#F97316" stroke="#C2410C" stroke-width="2.5"/>
              <polygon points="-14,26 -14,35 -5,35" fill="#fff"/>
              <polygon points="-14,26 -5,35 -5,26" fill="#E5E7EB" stroke="#C2410C" stroke-width="1" stroke-linejoin="round"/>
            </g>
          </g>
          <g class="kr-lift">
            <g transform="translate(78 40) rotate(50)">
              <rect x="-14" y="-35" width="28" height="70" rx="6" fill="#10B981" stroke="#047857" stroke-width="2.5"/>
              <polygon points="5,-35 14,-35 14,-26" fill="#fff"/>
              <polygon points="5,-35 14,-26 5,-26" fill="#E5E7EB" stroke="#047857" stroke-width="1" stroke-linejoin="round"/>
              <polygon points="-14,26 -14,35 -5,35" fill="#fff"/>
              <polygon points="-14,26 -5,35 -5,26" fill="#E5E7EB" stroke="#047857" stroke-width="1" stroke-linejoin="round"/>
              <path d="M-5 14C-6 2 0-8 5-15M-2-15 5-17 7-10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
            </g>
          </g>
        </g>
        <path d="M13 44C5 54 5 74 12 84M7 77l5 7 7-4" fill="none" stroke="#60A5FA" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M112 52C122 60 122 72 113 80M118 80l-5 1-1-6" fill="none" stroke="#F97316" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,
  styles: [
    `
      :host { display: inline-block; line-height: 0; }
      svg { overflow: visible; }
      .kr-lift { transition: transform 0.2s ease; }
      :host-context(.kr-logo:hover) .kr-lift, :host-context(.kr-logo:focus-visible) .kr-lift { transform: translateY(-3px); }
      @media (prefers-reduced-motion: reduce) { .kr-lift { transition: none; } }
    `
  ]
})
export class KromlyMarkComponent {}
