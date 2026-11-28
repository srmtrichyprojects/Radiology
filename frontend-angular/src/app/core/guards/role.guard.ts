import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { isAuthorized, getLandingPage } from '../config/role.config';

export const roleGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const user = authService.currentUser;

  if (!user) {
    return router.createUrlTree(['/login']);
  }

  const pageId = route.data?.['pageId'] as string;
  if (!pageId || isAuthorized(user.role, pageId)) {
    return true;
  }

  return router.createUrlTree(['/access-denied']);
};
