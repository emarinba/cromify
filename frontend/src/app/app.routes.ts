import { Routes } from '@angular/router';
import { AdministrationShellComponent } from './core/shells/administration-shell.component';
import { AppShellComponent } from './core/shells/app-shell.component';
import { ZonePlaceholderComponent } from './core/shells/zone-placeholder.component';
import { CollectionsComponent } from './features/collections/collections.component';
import { FavoritesComponent } from './features/favorites/favorites.component';
import { ProfileComponent } from './features/profile/profile.component';
import { MySpaceComponent } from './features/my-space/my-space.component';
import { DemoCatalogComponent } from './features/catalog-demo/demo-catalog.component';
import { DemoCollectionComponent } from './features/catalog-demo/demo-collection.component';

import { DemoMatchesComponent } from './features/catalog-demo/demo-matches.component';
import { DemoMissingComponent } from './features/catalog-demo/demo-missing.component';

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
  { path: 'private', pathMatch: 'full', redirectTo: 'mi-espacio' },
  { path: 'private/profile', pathMatch: 'full', redirectTo: 'mi-espacio/perfil' },
  {
    path: '',
    component: AppShellComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'colecciones' },
      { path: 'colecciones', component: CollectionsComponent, title: 'Mis colecciones · Kromly' },
      { path: 'catalogo', component: DemoCatalogComponent, title: 'Catálogo · Kromly' },
      { path: 'favoritos', component: FavoritesComponent, title: 'Favoritos · Kromly' },
      { path: 'mi-espacio', pathMatch: 'full', component: MySpaceComponent, title: 'Mi espacio · Kromly' },
      { path: 'mi-espacio/perfil', component: ProfileComponent, title: 'Perfil y ajustes · Kromly' },
      {
        path: 'albums/:albumId/collection',
        component: DemoCollectionComponent
      },
      {
        path: 'albums/:albumId/matches',
        component: DemoMatchesComponent
      },
      {
        path: 'albums/:albumId/missing',
        component: DemoMissingComponent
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
