import { Routes } from '@angular/router';
import { superAdminGuard } from '../../core/auth/auth.guards';
import { AdminAlbumEditorComponent } from './admin-album-editor.component';
import { AdminAlbumsComponent } from './admin-albums.component';
import { AdminDashboardComponent } from './admin-dashboard.component';
import { AdminLayoutComponent } from './admin-layout.component';
import { AdminRequestsComponent } from './admin-requests.component';
import { AdminUsersComponent } from './admin-users.component';

/** Rutas hijas de `/admin` (el `adminGuard` se aplica en la ruta padre de `app.routes.ts`). */
export const adminRoutes: Routes = [
  {
    path: '',
    component: AdminLayoutComponent,
    children: [
      { path: '', pathMatch: 'full', component: AdminDashboardComponent, title: 'Administración · Kromly' },
      { path: 'albums', pathMatch: 'full', component: AdminAlbumsComponent, title: 'Álbumes · Administración · Kromly' },
      { path: 'albums/new', component: AdminAlbumEditorComponent, title: 'Nuevo álbum · Administración · Kromly' },
      { path: 'albums/:albumId', component: AdminAlbumEditorComponent, title: 'Editar álbum · Administración · Kromly' },
      { path: 'requests', component: AdminRequestsComponent, title: 'Peticiones · Administración · Kromly' },
      {
        path: 'users',
        component: AdminUsersComponent,
        canActivate: [superAdminGuard],
        title: 'Usuarios y roles · Administración · Kromly'
      }
    ]
  }
];
