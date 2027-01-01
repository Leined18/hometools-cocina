/**
 * Puente con el portal cuando la app se abre dentro de su iframe (contrato de app enchufable, ADR-004).
 *
 * El portal ya tiene la sesión: la app le pide el token por postMessage en vez de abrir su propio login.
 * Así no hacen falta ventanas emergentes, que fallan en móviles y en las apps instaladas.
 *
 * - La app → portal: { type: 'healthtools:token-request' }, { type: 'healthtools:login-request' }
 *   y { type: 'healthtools:place', entry: '#…' }, por dónde va la persona.
 * - El portal → la app: { type: 'healthtools:token', accessToken: string | null, name?: string }.
 *
 * El prefijo «healthtools:» es el del portal de VitaTools, común a todas las familias.
 *
 * Solo se acepta la respuesta si llega de la ventana padre y desde un origen permitido.
 */
export const TOKEN_REQUEST = 'healthtools:token-request';
export const LOGIN_REQUEST = 'healthtools:login-request';
export const PLACE = 'healthtools:place';
export const TOKEN_RESPONSE = 'healthtools:token';

export interface PortalSession {
  accessToken: string | null;
  name: string | null;
}

/**
 * Orígenes de las apps instaladas que llevan el portal dentro (ADR-004): Tauri en macOS/Linux y en Windows,
 * y Capacitor en iOS y en Android. Son fijos: los pone cada plataforma, no el despliegue.
 */
export const NATIVE_PORTAL_ORIGINS = [
  'tauri://localhost',
  'http://tauri.localhost',
  'capacitor://localhost',
  'https://localhost',
] as const;

/** Orígenes de los que se acepta la sesión: el propio (portal detrás del mismo gateway) y las apps instaladas. */
export function allowedPortalOrigins(
  location: Pick<Location, 'origin'> = window.location,
): string[] {
  return [location.origin, ...NATIVE_PORTAL_ORIGINS];
}

/** A qué orígenes preguntar por la sesión. */
export function portalTargets(
  location: Pick<Location, 'origin'> & { ancestorOrigins?: DOMStringList },
): string[] {
  const allowed = allowedPortalOrigins(location);
  const parent = location.ancestorOrigins?.[0];
  if (parent) {
    return allowed.includes(parent) ? [parent] : [];
  }
  return allowed;
}

/** ¿Es una respuesta de sesión válida del portal? Comprueba quién la manda, desde dónde y su forma. */
export function readPortalSession(
  event: MessageEvent,
  parent: MessageEventSource | null,
  allowedOrigins: readonly string[],
): PortalSession | null {
  if (event.source !== parent || !allowedOrigins.includes(event.origin)) {
    return null;
  }
  const data = event.data as Record<string, unknown> | null;
  if (!data || typeof data !== 'object' || data['type'] !== TOKEN_RESPONSE) {
    return null;
  }
  const token = data['accessToken'];
  const name = data['name'];
  return {
    accessToken: typeof token === 'string' && token.length > 0 ? token : null,
    name: typeof name === 'string' ? name : null,
  };
}

/** Segundos de vida que le quedan a un JWT según su "exp" (0 si no se puede leer). */
export function secondsLeft(token: string, nowMs: number = Date.now()): number {
  try {
    const payload = token.split('.')[1] ?? '';
    const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as {
      exp?: number;
    };
    return typeof json.exp === 'number' ? Math.max(0, json.exp - Math.floor(nowMs / 1000)) : 0;
  } catch {
    return 0;
  }
}

/** Habla con el portal: pide la sesión y espera la respuesta como mucho `timeoutMs`. */
export class PortalBridge {
  private cached: PortalSession | null = null;

  constructor(
    private readonly win: Window = window,
    private readonly timeoutMs = 5000,
  ) {}

  /** Sesión del portal; reutiliza el token mientras le quede más de un minuto. */
  async session(): Promise<PortalSession> {
    if (this.cached?.accessToken && secondsLeft(this.cached.accessToken) > 60) {
      return this.cached;
    }
    this.cached = await this.request();
    return this.cached;
  }

  /** Pide al portal que inicie sesión (lo hace él, en la ventana principal). */
  requestLogin(): void {
    this.post(LOGIN_REQUEST);
  }

  private request(): Promise<PortalSession> {
    const allowed = allowedPortalOrigins(this.win.location);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.win.removeEventListener('message', onMessage);
        reject(new Error('El portal no respondió'));
      }, this.timeoutMs);
      const onMessage = (event: MessageEvent) => {
        const session = readPortalSession(event, this.win.parent, allowed);
        if (session) {
          clearTimeout(timer);
          this.win.removeEventListener('message', onMessage);
          resolve(session);
        }
      };
      this.win.addEventListener('message', onMessage);
      this.post(TOKEN_REQUEST);
    });
  }

  /**
   * La petición no lleva datos. Se manda solo al origen del portal si el navegador lo dice
   * (location.ancestorOrigins); si no, a cada origen permitido, y solo el portal real contesta.
   */
  private post(type: string): void {
    for (const origin of portalTargets(this.win.location)) {
      this.win.parent.postMessage({ type }, origin);
    }
  }
}

/**
 * Le cuenta al portal por dónde va la persona, para que recargar o compartir la dirección la deje ahí. Los navegadores no
 * avisan cuando la propia app cambia su dirección con `history`: por eso se envuelve.
 */
export function announcePlace(win: Window = window): void {
  if (win.parent === win) {
    return;
  }
  const tell = () => {
    for (const origin of portalTargets(win.location)) {
      win.parent.postMessage({ type: PLACE, entry: win.location.hash }, origin);
    }
  };
  win.addEventListener('hashchange', tell);
  for (const change of ['pushState', 'replaceState'] as const) {
    const original = win.history[change].bind(win.history);
    win.history[change] = (...args) => {
      original(...args);
      tell();
    };
  }
}
