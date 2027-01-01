import {
  announcePlace,
  NATIVE_PORTAL_ORIGINS,
  PLACE,
  PortalBridge,
  portalTargets,
  readPortalSession,
  secondsLeft,
  TOKEN_REQUEST,
  TOKEN_RESPONSE,
} from './portal-bridge';

function jwt(payload: object): string {
  return `h.${btoa(JSON.stringify(payload)).replace(/=+$/, '')}.s`;
}

const parent = {} as MessageEventSource;
const origin = 'https://salud.example';

function message(data: unknown, from: MessageEventSource | null = parent, at = origin) {
  return { data, source: from, origin: at } as MessageEvent;
}

describe('readPortalSession', () => {
  it('accepts a token from the parent window and an allowed origin', () => {
    const session = readPortalSession(
      message({ type: TOKEN_RESPONSE, accessToken: 'abc', name: 'Ana' }),
      parent,
      [origin],
    );
    expect(session).toEqual({ accessToken: 'abc', name: 'Ana' });
  });

  it('treats a missing token as "not signed in"', () => {
    expect(readPortalSession(message({ type: TOKEN_RESPONSE }), parent, [origin])).toEqual({
      accessToken: null,
      name: null,
    });
  });

  it('ignores messages from other windows, other origins or with another shape', () => {
    const ok = { type: TOKEN_RESPONSE, accessToken: 'abc' };
    expect(readPortalSession(message(ok, {} as MessageEventSource), parent, [origin])).toBeNull();
    expect(
      readPortalSession(message(ok, parent, 'https://malo.example'), parent, [origin]),
    ).toBeNull();
    expect(readPortalSession(message({ type: 'otra-cosa' }), parent, [origin])).toBeNull();
    expect(readPortalSession(message('texto'), parent, [origin])).toBeNull();
  });
});

describe('portalTargets', () => {
  it('asks only the parent origin when the browser reports it and it is allowed', () => {
    const at = (parent?: string) =>
      ({ origin, ancestorOrigins: parent ? { 0: parent, length: 1 } : undefined }) as never;
    expect(portalTargets(at(origin))).toEqual([origin]);
    expect(portalTargets(at('tauri://localhost'))).toEqual(['tauri://localhost']);
    expect(portalTargets(at('https://malo.example'))).toEqual([]);
  });

  it('falls back to every allowed origin, including the installed apps', () => {
    expect(portalTargets({ origin })).toEqual([origin, ...NATIVE_PORTAL_ORIGINS]);
  });
});

describe('secondsLeft', () => {
  it('reads the remaining lifetime from "exp"', () => {
    expect(secondsLeft(jwt({ exp: 1_000 }), 900_000)).toBe(100);
    expect(secondsLeft(jwt({ exp: 1_000 }), 2_000_000)).toBe(0);
  });

  it('returns 0 for tokens it cannot read', () => {
    expect(secondsLeft('no-es-un-jwt')).toBe(0);
    expect(secondsLeft(jwt({}))).toBe(0);
  });
});

describe('PortalBridge', () => {
  function fakeWindow() {
    const listeners = new Set<(e: MessageEvent) => void>();
    const posted: { data: unknown; origin: string }[] = [];
    const parentWin = {
      postMessage: (data: unknown, target: string) => posted.push({ data, origin: target }),
    };
    const win = {
      location: { origin, ancestorOrigins: { 0: origin, length: 1 } },
      parent: parentWin,
      addEventListener: (_: string, l: (e: MessageEvent) => void) => listeners.add(l),
      removeEventListener: (_: string, l: (e: MessageEvent) => void) => listeners.delete(l),
    } as unknown as Window;
    const reply = (data: unknown) =>
      listeners.forEach((l) => l(message(data, parentWin as unknown as MessageEventSource)));
    return { win, posted, reply, listeners };
  }

  it('asks the portal only at allowed origins and caches a fresh token', async () => {
    const { win, posted, reply, listeners } = fakeWindow();
    const bridge = new PortalBridge(win, 1000);
    const token = jwt({ exp: Math.floor(Date.now() / 1000) + 3600 });

    const first = bridge.session();
    expect(posted).toEqual([{ data: { type: TOKEN_REQUEST }, origin }]);
    reply({ type: TOKEN_RESPONSE, accessToken: token, name: 'Ana' });

    expect((await first).accessToken).toBe(token);
    expect(listeners.size).toBe(0);
    await bridge.session();
    expect(posted).toHaveLength(1);
  });

  it('fails when the portal does not answer in time', async () => {
    const { win } = fakeWindow();
    await expect(new PortalBridge(win, 10).session()).rejects.toThrow('El portal no respondió');
  });
});

describe('announcePlace', () => {
  it('tells the portal where the person is, however the address changes', () => {
    const postMessage = vi.fn();
    const win = Object.assign(new EventTarget(), {
      parent: { postMessage },
      location: {
        origin: 'https://vitatools.es',
        hash: '#a',
        ancestorOrigins: ['https://vitatools.es'],
      },
      history: { pushState: vi.fn(), replaceState: vi.fn() },
    });
    const replaceState = win.history.replaceState;
    announcePlace(win as unknown as Window);
    win.history.replaceState(null, '', '#a');
    expect(replaceState).toHaveBeenCalledWith(null, '', '#a');
    win.location.hash = '#b';
    win.dispatchEvent(new Event('hashchange'));
    expect(postMessage.mock.calls).toEqual([
      [{ type: PLACE, entry: '#a' }, 'https://vitatools.es'],
      [{ type: PLACE, entry: '#b' }, 'https://vitatools.es'],
    ]);
  });

  it('says nothing when the app is open by itself', () => {
    const win = new EventTarget() as Window & { parent: unknown };
    (win as { parent: unknown }).parent = win;
    expect(() => announcePlace(win)).not.toThrow();
  });
});
