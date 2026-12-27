import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { switchMap } from 'rxjs';
import { ADMIN_API } from './access.api';
import { SessionService } from './session.service';

/** Añade el token solo a la API propia ("api/...") y a la de Administración, en el mismo servidor. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('api/') && !req.url.startsWith(ADMIN_API)) {
    return next(req);
  }
  return inject(SessionService)
    .accessToken()
    .pipe(
      switchMap((token) => next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }))),
    );
};
