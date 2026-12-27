import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAuth0 } from '@auth0/auth0-angular';
import { appBaseUrl, AUTH0_CONFIG, isEmbedded } from './auth.config';
import { authInterceptor } from './auth.interceptor';

registerLocaleData(localeEs);

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: LOCALE_ID, useValue: 'es' },
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideAuth0({
      domain: AUTH0_CONFIG.domain,
      clientId: AUTH0_CONFIG.clientId,
      // Sola, la sesión sobrevive a recargas (refresh tokens en almacenamiento local, como el portal: mismo
      // origen detrás del gateway, así que comparten sesión). Dentro del portal usa el token del portal.
      ...(isEmbedded()
        ? {}
        : {
            useRefreshTokens: true,
            useRefreshTokensFallback: false,
            cacheLocation: 'localstorage' as const,
          }),
      authorizationParams: {
        audience: AUTH0_CONFIG.audience,
        redirect_uri: appBaseUrl(),
      },
    }),
  ],
};
