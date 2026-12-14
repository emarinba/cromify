import { Routes } from '@angular/router';
import { superAdminGuard } from '../../core/auth/auth.guards';
import { AdminAlbumFormComponent } from './admin-album-form.component';
import { AdminAlbumsComponent } from './admin-albums.component';
import { AdminDashboardComponent } from './admin-dashboard.component';
import { AdminLayoutComponent } from './admin-layout.component';
import { AdminUsersComponent } from './admin-users.component';

/** Rutas hijas de `/admin` (el `adminGuard` se aplica en la ruta padre de `app.routes.ts`). */
export const adminRoutes: Routes = [
  {
    path: '',
    component: AdminLayoutComponent,
    children: [
      { path: '', pathMatch: 'full', component: AdminDashboardComponent, title: 'Administración · Kromly' },
      { path: 'albums', pathMatch: 'full', component: AdminAlbumsComponent, title: 'Álbumes · Administración · Kromly' },
      { path: 'albums/new', component: AdminAlbumFormComponent, title: 'Nuevo álbum · Administración · Kromly' },
      { path: 'albums/:albumId', component: AdminAlbumFormComponent, title: 'Editar álbum · Administración · Kromly' },
      {
        path: 'users',
        component: AdminUsersComponent,
        canActivate: [superAdminGuard],
        title: 'Usuarios y roles · Administración · Kromly'
      }
    ]
  }
];
