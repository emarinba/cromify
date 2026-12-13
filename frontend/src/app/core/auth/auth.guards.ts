import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthSessionService } from './auth-session.service';

/** Páginas solo para visitantes (landing, acceso): con sesión se va directo a «Mis colecciones». */
export const visitorOnlyGuard: CanActivateFn = async () => {
  const auth = inject(AuthSessionService);
  await auth.ready;
  return auth.isAuthenticated() ? inject(Router).createUrlTree(['/colecciones']) : true;
};

/** Zona personal: sin sesión se pide acceso. */
export const requireAuthGuard: CanActivateFn = async () => {
  const auth = inject(AuthSessionService);
  await auth.ready;
  return auth.isAuthenticated() ? true : inject(Router).createUrlTree(['/entrar'], { queryParams: { modo: 'login' } });
};
