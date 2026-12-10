import { Routes } from '@angular/router';
import { AdministrationShellComponent } from './core/shells/administration-shell.component';
import { PrivateShellComponent } from './core/shells/private-shell.component';
import { PublicShellComponent } from './core/shells/public-shell.component';
import { ZonePlaceholderComponent } from './core/shells/zone-placeholder.component';
import { ProfileComponent } from './features/profile/profile.component';
import { MySpaceComponent } from './features/my-space/my-space.component';
import { DemoCatalogComponent } from './features/catalog-demo/demo-catalog.component';
import { DemoAlbumDetailComponent } from './features/catalog-demo/demo-album-detail.component';
import { DemoCollectionComponent } from './features/catalog-demo/demo-collection.component';

import { DemoMatchesComponent } from './features/catalog-demo/demo-matches.component';
import { DemoMissingComponent } from './features/catalog-demo/demo-missing.component';

export const routes: Routes = [
  {
    path: 'private',
    component: PrivateShellComponent,
    children: [
      {
        path: '',
        pathMatch: 'full',
        component: MySpaceComponent
      },
      {
        path: 'profile',
        component: ProfileComponent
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
