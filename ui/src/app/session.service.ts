import { computed, inject, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AuthService } from '@auth0/auth0-angular';
import { EMPTY, filter, from, map, Observable, switchMap, take } from 'rxjs';
import { appBaseUrl, AUTH0_CONFIG, isEmbedded } from './auth.config';
import { MODULE } from './module';
import { PortalBridge } from './portal-bridge';
import { hasAnyRole, rolesFromAccessToken } from './roles';

/**
 * Estado de sesión para la vista: quién está dentro y qué puede hacer.
 *
 * Sola, la app inicia sesión con Auth0. Dentro del portal, usa la sesión del portal (PortalBridge):
 * sin login propio ni ventanas emergentes.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly bridge = new PortalBridge();

  readonly embedded = isEmbedded();
  /** Solo en la app sola: crear el cliente de Auth0 ya lanza su comprobación de sesión, inútil dentro del portal. */
  private readonly auth = this.embedded ? null : inject(AuthService);
  readonly roles = signal<string[]>([]);
  /** Hasta leer el token no se sabe si tiene acceso: mientras tanto, la app sigue «cargando». */
  private readonly rolesKnown = signal(false);
  readonly canRead = computed(() => hasAnyRole(this.roles(), MODULE.readers));
  readonly canEdit = computed(() => hasAnyRole(this.roles(), MODULE.editors));
  readonly error = signal<string | null>(null);

  private readonly portalLoading = signal(true);
  private readonly portalAuthenticated = signal(false);
  private readonly portalName = signal<string | null>(null);
  private readonly auth0Loading = toSignal(this.auth?.isLoading$ ?? EMPTY, { initialValue: true });
  private readonly auth0Authenticated = toSignal(this.auth?.isAuthenticated$ ?? EMPTY, {
    initialValue: false,
  });
  private readonly auth0User = toSignal(this.auth?.user$ ?? EMPTY, { initialValue: null });

  readonly loading = computed(() =>
    this.embedded
      ? this.portalLoading()
      : this.auth0Loading() || (this.auth0Authenticated() && !this.rolesKnown()),
  );
  readonly authenticated = computed(() =>
    this.embedded ? this.portalAuthenticated() : this.auth0Authenticated(),
  );
  readonly user = computed(() =>
    this.embedded ? { name: this.portalName() ?? undefined } : this.auth0User(),
  );

  constructor() {
    const auth = this.auth;
    if (!auth) {
      this.loadPortalSession();
      return;
    }
    // Al volver de Auth0 ya está puesta la dirección de antes: se recarga para abrir la app justo ahí.
    auth.appState$
      .pipe(filter((state) => /^\/#./.test(state?.target ?? '')))
      .subscribe(() => setTimeout(() => location.reload()));
    auth.isAuthenticated$
      .pipe(
        filter(Boolean),
        switchMap(() => auth.getAccessTokenSilently()),
      )
      .subscribe({
        next: (token) => {
          this.roles.set(rolesFromAccessToken(token ?? '', AUTH0_CONFIG.rolesClaim));
          this.rolesKnown.set(true);
        },
        error: () => {
          this.error.set('No se pudo comprobar tu sesión. Recarga la página.');
          this.rolesKnown.set(true);
        },
      });
  }

  /** Token para la API propia, venga de Auth0 o del portal. */
  accessToken(): Observable<string> {
    if (this.auth) {
      return this.auth.getAccessTokenSilently().pipe(
        take(1),
        map((token) => token ?? ''),
      );
    }
    return from(this.bridge.session()).pipe(
      map((session) => {
        if (!session.accessToken) {
          throw new Error('Sin sesión en el portal');
        }
        return session.accessToken;
      }),
    );
  }

  /** Dentro del portal inicia sesión el portal, en la ventana principal. Sola, se vuelve a donde se estaba. */
  login(): void {
    this.error.set(null);
    if (!this.auth) {
      this.bridge.requestLogin();
      return;
    }
    this.auth.loginWithRedirect({ appState: { target: `/${location.hash}` } }).subscribe({
      error: () => this.error.set('No se pudo iniciar sesión. Inténtalo de nuevo.'),
    });
  }

  logout(): void {
    this.auth?.logout({ logoutParams: { returnTo: appBaseUrl() } }).subscribe();
  }

  private loadPortalSession(): void {
    this.bridge
      .session()
      .then((session) => {
        this.portalAuthenticated.set(session.accessToken !== null);
        this.portalName.set(session.name);
        this.roles.set(rolesFromAccessToken(session.accessToken ?? '', AUTH0_CONFIG.rolesClaim));
      })
      .catch(() => this.error.set('No se pudo recuperar la sesión del portal. Recarga la página.'))
      .finally(() => this.portalLoading.set(false));
  }
}
