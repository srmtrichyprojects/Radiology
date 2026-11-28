import { HttpInterceptorFn, HttpRequest, HttpHandlerFn, HttpEvent, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { resolveApiUrl } from '../services/api-url.helper';

export const authInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn
): Observable<HttpEvent<unknown>> => {
  const router = inject(Router);

  let clonedReq = req;

  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('authToken');
    const resolvedApi = resolveApiUrl();
    const isApiUrl = req.url.startsWith(resolvedApi) ||
      req.url.startsWith(environment.apiUrl || '') ||
      req.url.includes(':5001/api') ||
      req.url.includes('onrender.com/api') ||
      req.url.startsWith('/api') ||
      req.url.includes('/api/');

    if (token && isApiUrl && !req.headers.has('Authorization')) {
      clonedReq = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`,
        },
      });
    }
  }

  return next(clonedReq).pipe(
    catchError((error: HttpErrorResponse) => {
      // Do not redirect to login on public patient portal queries
      if (error.status === 401 && !req.url.includes('patient-portal') && !req.url.includes('/patient/')) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('authToken');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('loggedInUser');
          router.navigate(['/login']);
        }
      }
      return throwError(() => error);
    })
  );
};
