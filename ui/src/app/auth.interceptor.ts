import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { switchMap } from 'rxjs';
import { ADMIN_API } from './access.api';
import { ALMACEN_API } from './pantry.api';
import { SessionService } from './session.service';

const OWN_APIS = ['api/', ADMIN_API, ALMACEN_API];

/** Añade el token solo a la API propia ("api/...") y a las de Administración y Almacén, en el mismo servidor. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!OWN_APIS.some((api) => req.url.startsWith(api))) {
    return next(req);
  }
  return inject(SessionService)
    .accessToken()
    .pipe(
      switchMap((token) => next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }))),
    );
};
