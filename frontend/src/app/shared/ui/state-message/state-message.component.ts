import { Component, input } from '@angular/core';

export type UiStateKind = 'loading' | 'empty' | 'error' | 'success';

@Component({
  selector: 'app-state-message',
  standalone: true,
  template: `
    <p
      [attr.data-state]="kind()"
      [attr.role]="kind() === 'error' ? 'alert' : 'status'"
      [attr.aria-live]="kind() === 'error' ? 'assertive' : 'polite'"
      aria-atomic="true"
    >
      {{ message() }}
    </p>
  `
})
export class StateMessageComponent {
  readonly kind = input.required<UiStateKind>();
  readonly message = input.required<string>();
}
