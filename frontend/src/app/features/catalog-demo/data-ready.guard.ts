import { inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';
import { AuthSessionService } from '../../core/auth/auth-session.service';
import { CatalogStore } from './catalog-store';
import { DemoCollectionStore } from './demo-collection-store';
import { DemoFavoritesStore } from './demo-favorites-store';

/**
 * Las pantallas de un álbum esperan a conocer la sesión, el catálogo y los datos personales antes de abrirse:
 * así nunca muestran «álbum no encontrado» ni «sin asociar» mientras los datos aún están en camino.
 * Ninguna de las esperas rechaza, así que un fallo de red nunca bloquea la navegación.
 */
export const albumDataReadyGuard: CanActivateFn = async () => {
  // `inject()` solo funciona de forma síncrona: tras un `await` ya no hay contexto de inyección (NG0203).
  const auth = inject(AuthSessionService);
  const catalog = inject(CatalogStore);
  const collection = inject(DemoCollectionStore);
  const favorites = inject(DemoFavoritesStore);
  await auth.ready;
  // Los stores se leen después de la sesión: `loaded` se reasigna al cambiar de usuario.
  await Promise.all([catalog.loaded, collection.loaded, favorites.loaded]);
  return true;
};
