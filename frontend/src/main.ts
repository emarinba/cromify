import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';
import {
  formatApplicationErrorLocation,
  reportApplicationError
} from './app/core/errors/application-error-handler';

if (typeof window !== 'undefined') {
  window.addEventListener('error', (event: ErrorEvent) => {
    const location = formatApplicationErrorLocation(
      event.filename,
      event.lineno,
      event.colno
    );
    reportApplicationError(event.error, 'window-error', location);
    event.preventDefault();
  });

  window.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
    reportApplicationError(event.reason, 'unhandled-rejection');
    event.preventDefault();
  });
}

bootstrapApplication(AppComponent, appConfig).catch((error: unknown) => {
  reportApplicationError(error, 'bootstrap');
  throw error;
});
