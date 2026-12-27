import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { MODULE } from './module';

/** NONE: ni lo tiene ni lo ha pedido. GRANTED: ya lo tiene, pero su sesión es de antes. */
export type AccessStatus = 'NONE' | 'PENDING' | 'GRANTED';

/** Administración, en el mismo servidor que esta app cuando va detrás del gateway (/apps/admin/). */
export const ADMIN_API = '../admin/api/';

/** Pide a Administración el rol que da acceso a este módulo. */
@Injectable({ providedIn: 'root' })
export class AccessApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${ADMIN_API}v1/me/access/${MODULE.requestRole}`;

  status(): Observable<AccessStatus> {
    return this.http.get<{ status: AccessStatus }>(this.url).pipe(map((r) => r.status));
  }

  request(): Observable<AccessStatus> {
    return this.http.put<{ status: AccessStatus }>(this.url, null).pipe(map((r) => r.status));
  }
}
