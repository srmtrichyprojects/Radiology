import { Routes } from '@angular/router';
import { authGuard } from '../../core/guards/auth.guard';
import { roleGuard } from '../../core/guards/role.guard';
import { AdminModuleLayoutComponent } from './admin-module-layout.component';

export const ADMIN_MODULE_ROUTES: Routes = [
  {
    path: 'admin-module',
    component: AdminModuleLayoutComponent,
    canActivate: [authGuard, roleGuard],
    data: { pageId: 'admin-dashboard' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./statistics/statistics-cards.component').then(m => m.StatisticsCardsComponent)
      },
      { path: 'statistics', redirectTo: 'dashboard' },
      {
        path: 'queue-control',
        loadComponent: () => import('./queue-control/queue-control.component').then(m => m.QueueControlComponent)
      },
      {
        path: 'notifications',
        loadComponent: () => import('./notifications/notifications.component').then(m => m.NotificationsComponent)
      },
      {
        path: 'resources',
        loadComponent: () => import('./resources/resources.component').then(m => m.ResourcesComponent)
      },
      {
        path: 'users',
        loadComponent: () => import('./users/users-tab.component').then(m => m.UsersTabComponent)
      },
      {
        path: 'duration',
        loadComponent: () => import('./duration/duration.component').then(m => m.DurationComponent)
      },
      {
        path: 'status',
        loadComponent: () => import('./status/status.component').then(m => m.StatusComponent)
      },
      {
        path: 'worklog',
        loadComponent: () => import('./worklog/worklog.component').then(m => m.WorklogComponent)
      },
      {
        path: 'overview',
        loadComponent: () => import('./overview/overview-tab.component').then(m => m.OverviewTabComponent)
      },
      {
        path: 'machines',
        loadComponent: () => import('./machines/machines-tab.component').then(m => m.MachinesTabComponent)
      },
      {
        path: 'rooms',
        loadComponent: () => import('./rooms/rooms-tab.component').then(m => m.RoomsTabComponent)
      },
    ]
  }
];
