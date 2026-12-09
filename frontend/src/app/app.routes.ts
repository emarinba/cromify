import { Routes } from '@angular/router';
import { AdministrationShellComponent } from './core/shells/administration-shell.component';
import { PrivateShellComponent } from './core/shells/private-shell.component';
import { PublicShellComponent } from './core/shells/public-shell.component';
import { ZonePlaceholderComponent } from './core/shells/zone-placeholder.component';
import { DemoCatalogComponent } from './features/catalog-demo/demo-catalog.component';
import { DemoAlbumDetailComponent } from './features/catalog-demo/demo-album-detail.component';

export const routes: Routes = [
  {
    path: 'private',
    component: PrivateShellComponent,
    children: [
      {
        path: '',
        pathMatch: 'full',
        component: ZonePlaceholderComponent
      }
    ]
  },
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
  {
    path: '',
    component: PublicShellComponent,
    children: [
      {
        path: 'albums/:albumId',
        component: DemoAlbumDetailComponent
      },
      {
        path: '',
        pathMatch: 'full',
        component: DemoCatalogComponent
      }
    ]
  },
  {
    path: '**',
    redirectTo: ''
  }
];
