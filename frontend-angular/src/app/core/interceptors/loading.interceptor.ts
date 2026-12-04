import { HttpInterceptorFn, HttpRequest, HttpHandlerFn, HttpEvent } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { LoadingService } from '../services/loading.service';

/**
 * HTTP Interceptor that shows/hides global loading indicator for API calls
 * Excludes certain endpoints from triggering the global loader
 */
export const loadingInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn
): Observable<HttpEvent<unknown>> => {
  const loadingService = inject(LoadingService);

  // Endpoints that should not trigger global loading
  const excludedUrls = [
    '/auth/login',
    '/auth/logout',
    '/auth/refresh',
    '/patient-portal',
    '/metrics' // Real-time dashboard metrics
  ];

  // Check if this request should trigger loading
  const shouldShowLoading = !excludedUrls.some(url => req.url.includes(url));

  if (shouldShowLoading) {
    loadingService.show(req.url);
  }

  return next(req).pipe(
    finalize(() => {
      if (shouldShowLoading) {
        loadingService.hide(req.url);
      }
    })
  );
};
