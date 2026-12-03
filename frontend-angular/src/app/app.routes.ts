import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

import { LoginComponent } from './features/auth/login/login.component';
import { ForgotPasswordComponent } from './features/auth/forgot-password/forgot-password.component';
import { OtpVerificationComponent } from './features/auth/otp-verification/otp-verification.component';
import { ResetPasswordComponent } from './features/auth/reset-password/reset-password.component';
import { AccessDeniedComponent } from './features/access-denied/access-denied.component';

import { MainLayoutComponent } from './shared/components/layout/main-layout/main-layout.component';
import { OpdBookingComponent } from './features/opd-booking/opd-booking.component';
import { ScheduledCheckInComponent } from './features/scheduled-checkin/scheduled-checkin.component';
import { QueueControlComponent } from './features/queue-control/queue-control.component';
import { InvestigationRoomComponent } from './features/investigation-room/investigation-room.component';
import { NotificationsComponent } from './features/notifications/notifications.component';
import { WaitingDisplayComponent } from './features/waiting-display/waiting-display.component';
import { PatientPortalComponent } from './features/patient-portal/patient-portal.component';
import { AdminDashboardComponent } from './features/admin-dashboard/admin-dashboard.component';
import { RadiologyDashboardComponent } from './features/radiology-dashboard/radiology-dashboard.component';
import { ProfileComponent } from './features/profile/profile.component';
import { ADMIN_MODULE_ROUTES } from './features/admin-module/admin-module.routes';

export const routes: Routes = [
  // Redirect root to Staff Login page
  { path: '', redirectTo: '/login', pathMatch: 'full' },

  // Public Auth Routes
  { path: 'login', component: LoginComponent },
  { path: 'forgot-password', component: ForgotPasswordComponent },
  { path: 'otp-verification', component: OtpVerificationComponent },
  { path: 'reset-password', component: ResetPasswordComponent },
  { path: 'access-denied', component: AccessDeniedComponent },

  // Public Patient Portal (Live tracking by token)
  { path: 'patient/:token', component: PatientPortalComponent },
  { path: 'patient', component: PatientPortalComponent },

  // Protected App Layout Routes
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      // Receptionist
      {
        path: 'opd-booking',
        component: OpdBookingComponent,
        canActivate: [roleGuard],
        data: { pageId: 'opd-booking' },
      },
      {
        path: 'opd-checkin',
        component: ScheduledCheckInComponent,
        canActivate: [roleGuard],
        data: { pageId: 'opd-checkin' },
      },
      {
        path: 'queue-control',
        component: QueueControlComponent,
        canActivate: [roleGuard],
        data: { pageId: 'queue-control' },
      },
      {
        path: 'waiting-display',
        component: WaitingDisplayComponent,
        canActivate: [roleGuard],
        data: { pageId: 'waiting-display' },
      },

      // Radiologist & HOD
      {
        path: 'investigation-room',
        component: InvestigationRoomComponent,
        canActivate: [roleGuard],
        data: { pageId: 'investigation-room' },
      },
      {
        path: 'notifications',
        component: NotificationsComponent,
        canActivate: [roleGuard],
        data: { pageId: 'notifications' },
      },

      // HOD Radiology Dashboard
      {
        path: 'radiology-resources',
        component: RadiologyDashboardComponent,
        canActivate: [roleGuard],
        data: { pageId: 'radiology-resources' },
      },
      {
        path: 'radiology-users',
        component: RadiologyDashboardComponent,
        canActivate: [roleGuard],
        data: { pageId: 'radiology-users' },
      },
      {
        path: 'radiology-statistics',
        component: RadiologyDashboardComponent,
        canActivate: [roleGuard],
        data: { pageId: 'radiology-statistics' },
      },
      {
        path: 'radiology-dashboard/:tab',
        component: RadiologyDashboardComponent,
        canActivate: [roleGuard],
        data: { pageId: 'radiology-resources' },
      },

      // Profile Page (Available to all authenticated users)
      {
        path: 'profile',
        component: ProfileComponent,
        canActivate: [authGuard],
      },

      // Admin Dashboard
      {
        path: 'admin-dashboard',
        component: AdminDashboardComponent,
        canActivate: [roleGuard],
        data: { pageId: 'admin-dashboard' },
      },
      {
        path: 'admin-resources',
        component: AdminDashboardComponent,
        canActivate: [roleGuard],
        data: { pageId: 'admin-resources' },
      },
      {
        path: 'admin-users',
        component: AdminDashboardComponent,
        canActivate: [roleGuard],
        data: { pageId: 'admin-users' },
      },
      {
        path: 'admin-duration',
        component: AdminDashboardComponent,
        canActivate: [roleGuard],
        data: { pageId: 'admin-duration' },
      },
      {
        path: 'admin-status',
        component: AdminDashboardComponent,
        canActivate: [roleGuard],
        data: { pageId: 'admin-status' },
      },
      {
        path: 'admin-worklog',
        component: AdminDashboardComponent,
        canActivate: [roleGuard],
        data: { pageId: 'admin-worklog' },
      },
      {
        path: 'admin-overview',
        component: AdminDashboardComponent,
        canActivate: [roleGuard],
        data: { pageId: 'admin-overview' },
      },
      {
        path: 'admin/:tab',
        component: AdminDashboardComponent,
        canActivate: [roleGuard],
        data: { pageId: 'admin-dashboard' },
      },

      // Default redirect inside authenticated layout
      { path: '', redirectTo: 'opd-booking', pathMatch: 'full' },
    ],
  },

  // Separate Admin UI module imported from admin-frontend.zip.
  ...ADMIN_MODULE_ROUTES,

  // Fallback
  { path: '**', redirectTo: 'login' },
];
