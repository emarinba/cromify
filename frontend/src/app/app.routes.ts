import { Routes } from '@angular/router';
import { AdministrationShellComponent } from './core/shells/administration-shell.component';
import { adminGuard, requireAuthGuard, visitorOnlyGuard } from './core/auth/auth.guards';
import { AppShellComponent } from './core/shells/app-shell.component';
import { ZonePlaceholderComponent } from './core/shells/zone-placeholder.component';
import { AuthComponent } from './features/auth/auth.component';
import { LandingComponent } from './features/landing/landing.component';
import { CollectionsComponent } from './features/collections/collections.component';
import { FavoritesComponent } from './features/favorites/favorites.component';
import { ProfileComponent } from './features/profile/profile.component';
import { albumDataReadyGuard } from './features/catalog/data-ready.guard';
import { CatalogComponent } from './features/catalog/catalog.component';
import { CollectionComponent } from './features/catalog/collection.component';

import { MatchesComponent } from './features/catalog/matches.component';
import { MissingComponent } from './features/catalog/missing.component';
import { AvisoLegalComponent } from './features/legal/aviso-legal.component';
import { PrivacidadComponent } from './features/legal/privacidad.component';
import { CookiesComponent } from './features/legal/cookies.component';
import { ContactComponent } from './features/legal/contact.component';
import { SharedCollectionComponent } from './features/shared-collection/shared-collection.component';

export const routes: Routes = [
  {
    path: 'administration',
    component: AdministrationShellComponent,
    children: [
      {
        path: '',
        pathMatch: 'full',
        component: ZonePlaceholderComponent
      }
    ]
  },
  // Rutas antiguas de «Mi espacio» y del perfil: conservadas como redirecciones a la pantalla única de Perfil.
  { path: 'private', pathMatch: 'full', redirectTo: '/perfil' },
  { path: 'private/profile', pathMatch: 'full', redirectTo: '/perfil' },
  { path: 'mi-espacio', pathMatch: 'full', redirectTo: '/perfil' },
  { path: 'mi-espacio/perfil', pathMatch: 'full', redirectTo: '/perfil' },
  // Visitantes: landing y acceso a pantalla completa. Con sesión, ambas llevan a «Mis colecciones».
  {
    path: '',
    pathMatch: 'full',
    component: LandingComponent,
    canActivate: [visitorOnlyGuard],
    title: 'Kromly · Tus cromos, repetidos y faltantes sin líos'
  },
  { path: 'entrar', component: AuthComponent, canActivate: [visitorOnlyGuard], title: 'Entrar · Kromly' },
  // Páginas legales públicas.
  { path: 'aviso-legal', component: AvisoLegalComponent, title: 'Aviso legal · Kromly' },
  { path: 'privacidad', component: PrivacidadComponent, title: 'Política de privacidad · Kromly' },
  { path: 'cookies', component: CookiesComponent, title: 'Política de cookies · Kromly' },
  { path: 'contacto', component: ContactComponent, title: 'Contacto y preguntas frecuentes · Kromly' },
  // Enlace público de solo lectura: sin guard, sin barra privada. Visitantes y usuarios.
  { path: 'c/:code', component: SharedCollectionComponent, title: 'Colección compartida · Kromly' },
  {
    path: '',
    component: AppShellComponent,
    children: [
      // Zona personal: requiere sesión.
      { path: 'colecciones', component: CollectionsComponent, canActivate: [requireAuthGuard], title: 'Mis colecciones · Kromly' },
      { path: 'favoritos', component: FavoritesComponent, canActivate: [requireAuthGuard], title: 'Favoritos · Kromly' },
      { path: 'perfil', component: ProfileComponent, canActivate: [requireAuthGuard], title: 'Perfil · Kromly' },
      // Administración: solo admin y superadmin (usuarios y roles añade su propio guard de superadmin).
      {
        path: 'admin',
        canActivate: [adminGuard],
        loadChildren: () => import('./features/admin/admin.routes').then((m) => m.adminRoutes)
      },
      // Consulta pública: visitantes y usuarios.
      { path: 'catalogo', component: CatalogComponent, title: 'Catálogo · Kromly' },
      {
        path: 'albums/:albumId/collection',
        canActivate: [albumDataReadyGuard],
        component: CollectionComponent
      },
      {
        path: 'albums/:albumId/matches',
        canActivate: [albumDataReadyGuard],
        component: MatchesComponent
      },
      {
        path: 'albums/:albumId/missing',
        canActivate: [albumDataReadyGuard],
        component: MissingComponent
      },
      {
        path: 'albums/:albumId',
        pathMatch: 'full',
        redirectTo: 'albums/:albumId/collection'
      }
    ]
  },
  {
    path: '**',
    redirectTo: ''
  }
];
