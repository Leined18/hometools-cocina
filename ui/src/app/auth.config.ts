/**
 * Configuración pública de Auth0 (el Client ID de una SPA no es secreto).
 * Es el mismo cliente y la misma audiencia que el portal: una sola sesión para toda la plataforma.
 */
export const AUTH0_CONFIG = {
  domain: 'leined-dev.eu.auth0.com',
  clientId: 'hCrgTMA2DzGMovJc3pBiTbPDci6GkSKQ',
  audience: 'https://health-tools-api',
  rolesClaim: 'permissions',
} as const;

/** URL de la carpeta donde vive la app: http://localhost:8094/ sola, o .../apps/cocina/ en el portal. */
export function appBaseUrl(): string {
  return new URL('./', document.baseURI).href;
}

/** true cuando la app se muestra dentro del portal (iframe). */
export function isEmbedded(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}
