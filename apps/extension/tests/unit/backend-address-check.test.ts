/**
 * The address check (`@openheaders/ui/shared/backend`) — what a typed
 * address is, read off the list and the port rule first and the
 * server's meta routes after, with no socket opened. Pins each answer
 * of the union, the order two candidates are preferred in, and the
 * reading of a signed-in dial that was not welcomed.
 */

import type { ServerMetaRead } from '@openheaders/core/capabilities';
import {
  type AddressCheckInput,
  checkBackendAddress,
  liveConnectionRefusal,
  OIDC_META_PATH,
  PASSWORD_META_PATH,
  SETUP_META_PATH,
} from '@openheaders/ui/shared/backend';
import { describe, expect, it, vi } from 'vitest';

const json = (payload: unknown): ServerMetaRead => ({ answer: 'json', payload });
const other = (status: number): ServerMetaRead => ({ answer: 'other', status });
const NONE: ServerMetaRead = { answer: 'none' };

const CLAIMED = json({ unclaimed: false, requiresCode: false });

/** One server per socket URL, each a map of meta route to what it answers; an unlisted URL is silent. */
function servers(byUrl: Record<string, Record<string, ServerMetaRead>>) {
  return vi.fn(async (url: string, path: string): Promise<ServerMetaRead> => {
    const routes = byUrl[url];
    if (routes === undefined) return NONE;
    // A route this deployment does not compose falls through to the page shell.
    return routes[path] ?? other(200);
  });
}

function input(readMeta: AddressCheckInput['readMeta'], overrides: Partial<AddressCheckInput> = {}): AddressCheckInput {
  return { host: 'extension', backends: [], readMeta, ...overrides };
}

const PASSWORD_SERVER: Record<string, ServerMetaRead> = {
  [SETUP_META_PATH]: CLAIMED,
  [PASSWORD_META_PATH]: json({ enabled: true }),
};

describe('checkBackendAddress — what is known without a dial', () => {
  it('an address that does not parse is invalid, and nothing is asked', async () => {
    const readMeta = servers({});
    expect(await checkBackendAddress('nope host', input(readMeta))).toEqual({ kind: 'invalid' });
    expect(await checkBackendAddress('   ', input(readMeta))).toEqual({ kind: 'invalid' });
    expect(readMeta).not.toHaveBeenCalled();
  });

  it("the desktop app's own address is the desktop app, with its row when it has one", async () => {
    const readMeta = servers({});
    expect(await checkBackendAddress('127.0.0.1:8137', input(readMeta))).toEqual({
      kind: 'desktop-app',
      backendId: null,
    });
    const backends = [
      { id: 'srv', url: 'wss://team.openheaders.io' },
      { id: 'desk', url: 'ws://127.0.0.1:8137' },
    ];
    expect(await checkBackendAddress('localhost', input(readMeta, { backends }))).toEqual({
      kind: 'desktop-app',
      backendId: 'desk',
    });
    expect(readMeta).not.toHaveBeenCalled();
  });

  it('on the desktop host the same address is a server like any other', async () => {
    const readMeta = servers({ 'ws://127.0.0.1:8137': PASSWORD_SERVER });
    expect(await checkBackendAddress('127.0.0.1:8137', input(readMeta, { host: 'desktop' }))).toEqual({
      kind: 'server',
      url: 'ws://127.0.0.1:8137',
      method: { kind: 'password' },
      insecure: false,
    });
  });

  it('an address the list holds is already connected, by either address a bare name tries', async () => {
    const readMeta = servers({});
    const secure = [{ id: 'acme', url: 'wss://team.openheaders.io' }];
    const plain = [{ id: 'lab', url: 'ws://team.openheaders.io:8137' }];
    expect(
      await checkBackendAddress('https://team.openheaders.io/admin', input(readMeta, { backends: secure })),
    ).toEqual({ kind: 'connected', backendId: 'acme' });
    expect(await checkBackendAddress('team.openheaders.io', input(readMeta, { backends: secure }))).toEqual({
      kind: 'connected',
      backendId: 'acme',
    });
    expect(await checkBackendAddress('team.openheaders.io', input(readMeta, { backends: plain }))).toEqual({
      kind: 'connected',
      backendId: 'lab',
    });
    expect(readMeta).not.toHaveBeenCalled();
  });
});

describe('checkBackendAddress — what the server answers', () => {
  it('asks the three meta routes of the address once each', async () => {
    const readMeta = servers({ 'wss://team.openheaders.io': PASSWORD_SERVER });
    await checkBackendAddress('https://team.openheaders.io', input(readMeta));
    expect(readMeta.mock.calls.map(([url, path]) => `${url} ${path}`).sort()).toEqual(
      [OIDC_META_PATH, PASSWORD_META_PATH, SETUP_META_PATH].map((path) => `wss://team.openheaders.io ${path}`).sort(),
    );
  });

  it('a server where people sign in with their own account', async () => {
    const readMeta = servers({ 'wss://team.openheaders.io': PASSWORD_SERVER });
    expect(await checkBackendAddress('https://team.openheaders.io', input(readMeta))).toEqual({
      kind: 'server',
      url: 'wss://team.openheaders.io',
      method: { kind: 'password' },
      insecure: false,
    });
  });

  it('a server behind an identity provider names it', async () => {
    const readMeta = servers({
      'wss://team.openheaders.io': {
        [SETUP_META_PATH]: CLAIMED,
        [OIDC_META_PATH]: json({ enabled: true, provider: 'Okta' }),
      },
    });
    expect(await checkBackendAddress('https://team.openheaders.io', input(readMeta))).toMatchObject({
      kind: 'server',
      method: { kind: 'sso', provider: 'Okta' },
    });
  });

  it('a claimed server with no sign-in takes a pairing code or a token only', async () => {
    const readMeta = servers({ 'ws://192.168.1.20:8137': { [SETUP_META_PATH]: CLAIMED } });
    expect(await checkBackendAddress('192.168.1.20', input(readMeta))).toEqual({
      kind: 'server',
      url: 'ws://192.168.1.20:8137',
      method: { kind: 'code' },
      insecure: false,
    });
  });

  it('a server nobody administers yet is unclaimed', async () => {
    const readMeta = servers({
      'wss://team.openheaders.io': { [SETUP_META_PATH]: json({ unclaimed: true, requiresCode: true }) },
    });
    expect(await checkBackendAddress('https://team.openheaders.io', input(readMeta))).toEqual({
      kind: 'unclaimed',
      url: 'wss://team.openheaders.io',
    });
  });

  it('plain http to a public name is found, and marked insecure', async () => {
    const readMeta = servers({ 'ws://team.openheaders.io': PASSWORD_SERVER });
    expect(await checkBackendAddress('http://team.openheaders.io', input(readMeta))).toMatchObject({
      kind: 'server',
      url: 'ws://team.openheaders.io',
      insecure: true,
    });
  });

  it('nothing answered is silent', async () => {
    expect(await checkBackendAddress('https://team.openheaders.io', input(servers({})))).toEqual({
      kind: 'silent',
      url: 'wss://team.openheaders.io',
    });
  });

  it('a page, a miss or JSON of another shape is something else at the address', async () => {
    for (const setup of [other(200), other(404), json({ ok: true }), json(null)]) {
      const readMeta = servers({ 'wss://team.openheaders.io': { [SETUP_META_PATH]: setup } });
      expect(await checkBackendAddress('https://team.openheaders.io', input(readMeta)), JSON.stringify(setup)).toEqual({
        kind: 'other',
        url: 'wss://team.openheaders.io',
      });
    }
  });

  it('a name the server was not told it answers to is refused', async () => {
    const readMeta = servers({ 'ws://oh-box:8137': { [SETUP_META_PATH]: other(403) } });
    expect(await checkBackendAddress('oh-box', input(readMeta))).toEqual({ kind: 'refused', url: 'ws://oh-box:8137' });
  });

  it("the server's refusal of this address for now is throttled", async () => {
    const readMeta = servers({ 'wss://team.openheaders.io': { [SETUP_META_PATH]: other(429) } });
    expect(await checkBackendAddress('https://team.openheaders.io', input(readMeta))).toEqual({
      kind: 'throttled',
      url: 'wss://team.openheaders.io',
    });
  });

  it('a meta read that throws reads as no answer', async () => {
    const readMeta = vi.fn(async (): Promise<ServerMetaRead> => {
      throw new Error('the host process went away');
    });
    expect(await checkBackendAddress('https://team.openheaders.io', input(readMeta))).toEqual({
      kind: 'silent',
      url: 'wss://team.openheaders.io',
    });
  });

  it('a host with no meta read takes the address as a server that pairs by code', async () => {
    expect(await checkBackendAddress('team.openheaders.io', input(null))).toEqual({
      kind: 'server',
      url: 'wss://team.openheaders.io',
      method: { kind: 'code' },
      insecure: false,
    });
  });
});

describe('checkBackendAddress — a bare public name tries two addresses', () => {
  it('prefers its own page when both answer', async () => {
    const readMeta = servers({
      'wss://team.openheaders.io': PASSWORD_SERVER,
      'ws://team.openheaders.io:8137': { [SETUP_META_PATH]: CLAIMED },
    });
    expect(await checkBackendAddress('team.openheaders.io', input(readMeta))).toMatchObject({
      kind: 'server',
      url: 'wss://team.openheaders.io',
      method: { kind: 'password' },
    });
  });

  it('falls to the default port when the page is silent or something else, marked insecure', async () => {
    const onPort = { 'ws://team.openheaders.io:8137': PASSWORD_SERVER };
    expect(await checkBackendAddress('team.openheaders.io', input(servers(onPort)))).toEqual({
      kind: 'server',
      url: 'ws://team.openheaders.io:8137',
      method: { kind: 'password' },
      insecure: true,
    });
    const behindASite = { ...onPort, 'wss://team.openheaders.io': { [SETUP_META_PATH]: other(404) } };
    expect(await checkBackendAddress('team.openheaders.io', input(servers(behindASite)))).toMatchObject({
      kind: 'server',
      url: 'ws://team.openheaders.io:8137',
    });
  });

  it('asks both together, and answers from the page without waiting on a port that never answers', async () => {
    const asked: string[] = [];
    const readMeta = vi.fn((url: string, path: string): Promise<ServerMetaRead> => {
      asked.push(url);
      if (url === 'wss://team.openheaders.io') return Promise.resolve(PASSWORD_SERVER[path] ?? other(200));
      return new Promise<ServerMetaRead>(() => {});
    });
    expect(await checkBackendAddress('team.openheaders.io', input(readMeta))).toMatchObject({
      kind: 'server',
      url: 'wss://team.openheaders.io',
    });
    expect(new Set(asked)).toEqual(new Set(['wss://team.openheaders.io', 'ws://team.openheaders.io:8137']));
  });

  it('with no server at either, says the most that answered: a refusal, then anything, then silence', async () => {
    const site = { [SETUP_META_PATH]: other(200) };
    const throttled = { [SETUP_META_PATH]: other(429) };
    const refused = { [SETUP_META_PATH]: other(403) };
    expect(
      await checkBackendAddress(
        'team.openheaders.io',
        input(servers({ 'wss://team.openheaders.io': site, 'ws://team.openheaders.io:8137': refused })),
      ),
    ).toEqual({ kind: 'refused', url: 'ws://team.openheaders.io:8137' });
    expect(
      await checkBackendAddress('team.openheaders.io', input(servers({ 'wss://team.openheaders.io': site }))),
    ).toEqual({ kind: 'other', url: 'wss://team.openheaders.io' });
    expect(
      await checkBackendAddress('team.openheaders.io', input(servers({ 'ws://team.openheaders.io:8137': site }))),
    ).toEqual({ kind: 'other', url: 'ws://team.openheaders.io:8137' });
    expect(
      await checkBackendAddress(
        'team.openheaders.io',
        input(servers({ 'wss://team.openheaders.io': site, 'ws://team.openheaders.io:8137': throttled })),
      ),
    ).toEqual({ kind: 'throttled', url: 'ws://team.openheaders.io:8137' });
    expect(await checkBackendAddress('team.openheaders.io', input(servers({})))).toEqual({
      kind: 'silent',
      url: 'wss://team.openheaders.io',
    });
  });
});

describe('liveConnectionRefusal', () => {
  it('reads version skew from the side the server names', () => {
    expect(liveConnectionRefusal({ ok: false, reason: 'handshake-rejected', rejectReason: 'protocol-too-old' })).toBe(
      'server-newer',
    );
    expect(liveConnectionRefusal({ ok: false, reason: 'handshake-rejected', rejectReason: 'protocol-too-new' })).toBe(
      'server-older',
    );
  });

  it('a refused credential is its own answer', () => {
    expect(liveConnectionRefusal({ ok: false, reason: 'handshake-rejected', rejectReason: 'auth-required' })).toBe(
      'credential-refused',
    );
  });

  it('a socket that never welcomed is blocked', () => {
    for (const reason of ['open-failed', 'timeout', 'closed-before-welcome', 'malformed-welcome'] as const) {
      expect(liveConnectionRefusal({ ok: false, reason }), reason).toBe('blocked');
    }
  });
});
