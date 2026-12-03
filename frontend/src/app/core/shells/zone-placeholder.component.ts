import { Component } from '@angular/core';
import { StateMessageComponent } from '../../shared/ui/state-message/state-message.component';

@Component({
  selector: 'app-zone-placeholder',
  standalone: true,
  imports: [StateMessageComponent],
  template: `
    <app-state-message
      kind="empty"
      message="Estructura base preparada; contenido funcional pendiente."
    />
  `
})
export class ZonePlaceholderComponent {}
