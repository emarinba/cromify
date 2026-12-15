import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthSessionService } from './auth-session.service';
import { takeReturnUrl } from './return-url';

/** Páginas solo para visitantes (landing, acceso): con sesión se va directo a «Mis colecciones». */
export const visitorOnlyGuard: CanActivateFn = async () => {
  const auth = inject(AuthSessionService);
  const router = inject(Router);
  await auth.ready;
  return auth.isAuthenticated() ? router.createUrlTree(['/colecciones']) : true;
};

/** Zona personal: sin sesión se pide acceso. */
export const requireAuthGuard: CanActivateFn = async (route) => {
  const auth = inject(AuthSessionService);
  const router = inject(Router);
  await auth.ready;
  if (!auth.isAuthenticated()) return router.createUrlTree(['/entrar'], { queryParams: { modo: 'login' } });
  // Tras volver del acceso con Google se aterriza en «Mis colecciones»: si venía de un enlace compartido, se regresa a él.
  if (route.routeConfig?.path === 'colecciones') {
    const back = takeReturnUrl();
    if (back) return router.parseUrl(back);
  }
  return true;
};

/**
 * Zona de administración: requiere sesión y rol `admin` o `superadmin`.
 * Sin sesión va a `/entrar`; con sesión pero sin permisos, a `/colecciones`.
 */
export const adminGuard: CanActivateFn = async () => {
  // Todas las llamadas a `inject()` van antes del primer `await` (NG0203).
  const auth = inject(AuthSessionService);
  const router = inject(Router);
  await auth.ready;
  await auth.roleResolved();
  if (!auth.isAuthenticated()) return router.createUrlTree(['/entrar'], { queryParams: { modo: 'login' } });
  return auth.isAdmin() ? true : router.createUrlTree(['/colecciones']);
};

/** Usuarios y roles: solo `superadmin`. Un `admin` vuelve a `/admin`; un usuario, a `/colecciones`. */
export const superAdminGuard: CanActivateFn = async () => {
  const auth = inject(AuthSessionService);
  const router = inject(Router);
  await auth.ready;
  await auth.roleResolved();
  if (!auth.isAuthenticated()) return router.createUrlTree(['/entrar'], { queryParams: { modo: 'login' } });
  if (auth.isSuperAdmin()) return true;
  return router.createUrlTree([auth.isAdmin() ? '/admin' : '/colecciones']);
};
