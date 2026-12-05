/**
 * Sends under a host's egress rule, over live local rigs. A listener
 * that counts the connections it accepted is the proof a refusal came
 * before the wire. The rule is handed to each transport — the
 * process-wide registry stays empty, but for the cases that are about
 * it.
 */

import * as http from 'node:http';
import * as net from 'node:net';
import { fileURLToPath } from 'node:url';
import type { TransportRequest } from '@openheaders/oracle/live/request-exec/transport';
import { afterEach, describe, expect, it } from 'vitest';
import {
  EMPTY_PRIVATE_ALLOW_LIST,
  type PrivateAllowList,
  parsePrivateAllowList,
} from '../../../src/live/egress-rule/private-allow-list';
import { EGRESS_REFUSED_CODE, EgressRefusedError } from '../../../src/live/egress-rule/refusal';
import { registerEgressRule } from '../../../src/live/egress-rule/registry';
import { createEgressRule, type EgressRefusalKind, type EgressRule } from '../../../src/live/egress-rule/rule';
import { createH3HelperClient, type H3HelperClient } from '../../../src/live/h3-helper/helper-process';
import { createNodeRequestTransport } from '../../../src/live/node-request-transport';
import { WireExchangeError } from '../../../src/live/request-transport/classify-error';
import { dispatcherFor } from '../../../src/live/request-transport/dispatcher';
import { createEnvProxyResolver } from '../../../src/live/system-proxy/env-proxy-resolver';
import { listenPort, startConnectProxy, startSocks5Proxy } from './connect-proxy-rig';
import { makeRequest } from './helpers';

function listOf(...entries: string[]): PrivateAllowList {
  const parsed = parsePrivateAllowList(entries);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.list;
}

/** The rule of a server whose administrator listed nothing. */
const closedRule = createEgressRule(EMPTY_PRIVATE_ALLOW_LIST);

interface RigRule extends EgressRule {
  /** Every address the rule was asked about, in order. */
  asked: string[];
}

/**
 * The closed rule with this rig's IPv4 loopback let through, as a list
 * lets a private range through — loopback is the one address a rig can
 * listen on everywhere, and the real rule never lets it through.
 */
function loopbackOpenRule(): RigRule {
  const asked: string[] = [];
  return {
    mark: 'rig-loopback-open',
    asked,
    refusalFor: (address) => {
      asked.push(address);
      return address === '127.0.0.1' ? undefined : closedRule.refusalFor(address);
    },
  };
}

interface Listener {
  port: number;
  accepted(): number;
  close(): Promise<void>;
}

/** An origin on the IPv4 loopback: `/hop?to=` redirects, anything else
 *  answers `ok`. */
async function startOrigin(): Promise<Listener> {
  let accepted = 0;
  const server = http.createServer((req, res) => {
    const to = new URL(req.url ?? '/', 'http://rig.openheaders.io').searchParams.get('to');
    if (to !== null) {
      res.writeHead(302, { location: to }).end();
      return;
    }
    res.end('ok');
  });
  server.on('connection', () => {
    accepted += 1;
  });
  const port = await listenPort(server);
  return {
    port,
    accepted: () => accepted,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

/** A listener that only counts: where a proxy would stand. */
async function startCounter(): Promise<Listener> {
  let accepted = 0;
  const sockets = new Set<net.Socket>();
  const server = net.createServer((socket) => {
    accepted += 1;
    sockets.add(socket);
    socket.on('error', () => {});
  });
  const port = await listenPort(server);
  return {
    port,
    accepted: () => accepted,
    close: () =>
      new Promise<void>((resolve) => {
        for (const socket of sockets) socket.destroy();
        server.close(() => resolve());
      }),
  };
}

const closers: Array<() => Promise<void>> = [];
async function rig<T extends { close(): Promise<void> }>(starting: Promise<T>): Promise<T> {
  const started = await starting;
  closers.push(() => started.close());
  return started;
}

afterEach(async () => {
  registerEgressRule(null);
  for (const close of closers.splice(0).reverse()) await close();
});

function ruled(rule: EgressRule | null, request: TransportRequest) {
  return createNodeRequestTransport({ systemProxy: null, egressRule: rule }).send(request);
}

/** The refusal a send ended with: the classified wire error whose code
 *  is the rule's and whose sentence is the refusal's own. */
async function refusalOf(send: Promise<unknown>, kind: EgressRefusalKind, address: string): Promise<void> {
  const failure = await send.then(
    () => undefined,
    (err: unknown) => err,
  );
  expect(failure).toBeInstanceOf(WireExchangeError);
  if (!(failure instanceof WireExchangeError)) return;
  expect(failure.causeCode).toBe(EGRESS_REFUSED_CODE);
  expect(failure.message).toBe(new EgressRefusedError(kind, address).message);
}

async function refused(send: Promise<unknown>): Promise<string> {
  const failure = await send.then(
    () => undefined,
    (err: unknown) => err,
  );
  expect(failure).toBeInstanceOf(WireExchangeError);
  if (!(failure instanceof WireExchangeError)) return '';
  expect(failure.causeCode).toBe(EGRESS_REFUSED_CODE);
  return failure.message;
}

describe('kept connections under an egress rule', () => {
  const rule = (list: PrivateAllowList): EgressRule => createEgressRule(list, () => []);

  it('keeps a held send off an agent dialed with no rule, and off one dialed under another list', () => {
    const request = makeRequest({ resolveToAddress: '10.77.0.1' });
    const none = dispatcherFor(request);
    const ten = dispatcherFor(request, { rule: rule(listOf('10.0.0.0/8')), proxyNamedByRequest: false });
    const tenAgain = dispatcherFor(request, { rule: rule(listOf('10.0.0.0/8')), proxyNamedByRequest: false });
    const wider = dispatcherFor(request, {
      rule: rule(listOf('10.0.0.0/8', '172.16.0.0/12')),
      proxyNamedByRequest: false,
    });
    expect(dispatcherFor(request)).toBe(none);
    expect(ten).not.toBe(none);
    expect(tenAgain).toBe(ten);
    expect(wider).not.toBe(ten);
  });

  it('keeps a request’s own proxy off the agent built for the operator’s proxy at the same URL', () => {
    const request = makeRequest({ proxyUrl: 'http://proxy.openheaders.io:8080' });
    const held = rule(listOf('10.0.0.0/8'));
    const named = dispatcherFor(request, { rule: held, proxyNamedByRequest: true });
    const operators = dispatcherFor(request, { rule: held, proxyNamedByRequest: false });
    expect(named).not.toBe(operators);
    expect(dispatcherFor(request, { rule: held, proxyNamedByRequest: true })).toBe(named);
  });
});

describe('a send under an egress rule — its target', () => {
  it('refuses a target written as a number before any connection', async () => {
    const origin = await rig(startOrigin());
    await refusalOf(
      ruled(closedRule, makeRequest({ url: `http://127.0.0.1:${origin.port}/ping` })),
      'own-machine',
      '127.0.0.1',
    );
    expect(origin.accepted()).toBe(0);
  });

  it.each(['2130706433', '0x7f000001', '127.1', '0177.0.0.1', '0', '0.0.0.0', '[::1]', '[::]', '[::ffff:127.0.0.1]'])(
    'refuses this machine written as %s',
    async (host) => {
      const origin = await rig(startOrigin());
      const sentence = await refused(ruled(closedRule, makeRequest({ url: `http://${host}:${origin.port}/ping` })));
      expect(sentence).toContain('its own machine');
      expect(origin.accepted()).toBe(0);
    },
  );

  it('refuses a metadata address and a private one, each in its own sentence', async () => {
    await refusalOf(
      ruled(closedRule, makeRequest({ url: 'http://169.254.169.254/latest/meta-data/' })),
      'metadata',
      '169.254.169.254',
    );
    await refusalOf(
      ruled(closedRule, makeRequest({ url: 'http://0xa9fea9fe/latest/' })),
      'metadata',
      '169.254.169.254',
    );
    await refusalOf(ruled(closedRule, makeRequest({ url: 'http://10.9.8.7/internal' })), 'private', '10.9.8.7');
  });

  it('refuses a name that resolves to this machine, at the dial’s own resolution', async () => {
    const origin = await rig(startOrigin());
    const sentence = await refused(ruled(closedRule, makeRequest({ url: `http://localhost:${origin.port}/ping` })));
    expect(sentence).toContain('its own machine');
    expect(origin.accepted()).toBe(0);
  });

  it.each([
    ['negotiated over TLS', 'https', {}],
    ['HTTP/1.1', 'http', { httpVersion: '1.1' }],
    ['pinned HTTP/2', 'https', { httpVersion: '2' }],
    ['HTTP/2 prior knowledge', 'http', { httpVersion: '2-prior-knowledge' }],
    ['HTTP/2 prior knowledge over TLS', 'https', { httpVersion: '2-prior-knowledge' }],
    ['a captured dial', 'http', { captureNetwork: true }],
    ['a captured dial over TLS', 'https', { captureNetwork: true }],
    ['a GET with a body', 'http', { body: { kind: 'raw', content: '{}' } }],
  ] as const)('refuses that name on every pipeline: %s', async (_label, scheme, overrides) => {
    const origin = await rig(startOrigin());
    const byName = makeRequest({ url: `${scheme}://localhost:${origin.port}/ping`, ...overrides });
    expect(await refused(ruled(closedRule, byName))).toContain('its own machine');
    const byNumber = makeRequest({ url: `${scheme}://127.0.0.1:${origin.port}/ping`, ...overrides });
    await refusalOf(ruled(closedRule, byNumber), 'own-machine', '127.0.0.1');
    expect(origin.accepted()).toBe(0);
  });

  it('lets a send through to an address the rule lets through', async () => {
    const origin = await rig(startOrigin());
    const response = await ruled(loopbackOpenRule(), makeRequest({ url: `http://127.0.0.1:${origin.port}/ping` }));
    expect(response.status).toBe(200);
    expect(response.body).toBe('ok');
    expect(origin.accepted()).toBe(1);
  });

  it('refuses a local socket the request names', async () => {
    await refusalOf(
      ruled(
        loopbackOpenRule(),
        makeRequest({ url: 'http://api.openheaders.io/', unixSocketPath: '/var/run/rig.sock' }),
      ),
      'own-machine',
      '/var/run/rig.sock',
    );
  });
});

describe('a send under an egress rule — the request’s pin', () => {
  it('dials a pin the rule lets through', async () => {
    const origin = await rig(startOrigin());
    const rule = loopbackOpenRule();
    const response = await ruled(
      rule,
      makeRequest({ url: `http://api.openheaders.io:${origin.port}/ping`, resolveToAddress: '127.0.0.1' }),
    );
    expect(response.status).toBe(200);
    expect(origin.accepted()).toBe(1);
    expect(rule.asked).toEqual(['api.openheaders.io', '127.0.0.1']);
  });

  it('refuses a pin the rule refuses, when the dial asks for it', async () => {
    const origin = await rig(startOrigin());
    await refusalOf(
      ruled(
        closedRule,
        makeRequest({ url: `http://api.openheaders.io:${origin.port}/ping`, resolveToAddress: '127.0.0.1' }),
      ),
      'own-machine',
      '127.0.0.1',
    );
    await refusalOf(
      ruled(
        loopbackOpenRule(),
        makeRequest({ url: `http://api.openheaders.io:${origin.port}/ping`, resolveToAddress: '10.9.8.7' }),
      ),
      'private',
      '10.9.8.7',
    );
    expect(origin.accepted()).toBe(0);
  });
});

describe('a send under an egress rule — a redirect', () => {
  it('ends the send at a hop to a refused address, the first hop reached and no other', async () => {
    const origin = await rig(startOrigin());
    const to = encodeURIComponent('http://169.254.169.254/latest/meta-data/');
    await refusalOf(
      ruled(loopbackOpenRule(), makeRequest({ url: `http://127.0.0.1:${origin.port}/hop?to=${to}` })),
      'metadata',
      '169.254.169.254',
    );
    expect(origin.accepted()).toBe(1);
  });

  it('follows a redirect to an address the rule lets through', async () => {
    const origin = await rig(startOrigin());
    const landing = await rig(startOrigin());
    const to = encodeURIComponent(`http://127.0.0.1:${landing.port}/landed`);
    const response = await ruled(
      loopbackOpenRule(),
      makeRequest({ url: `http://127.0.0.1:${origin.port}/hop?to=${to}` }),
    );
    expect(response.status).toBe(200);
    expect(landing.accepted()).toBe(1);
  });
});

describe('a send under an egress rule — a proxy the request names', () => {
  const kinds = [
    ['the library’s proxy agent', 'http', 'http://api.openheaders.io/', {}],
    ['the SOCKS agent', 'socks5', 'http://api.openheaders.io/', {}],
    ['the pinned HTTP/2 tunnel', 'http', 'https://api.openheaders.io/', { httpVersion: '2' }],
    ['the prior-knowledge tunnel', 'http', 'http://api.openheaders.io/', { httpVersion: '2-prior-knowledge' }],
    ['the library’s proxy agent, a TLS proxy', 'https', 'http://api.openheaders.io/', {}],
    ['the pinned HTTP/2 tunnel, a TLS proxy', 'https', 'https://api.openheaders.io/', { httpVersion: '2' }],
    [
      'the prior-knowledge tunnel, a TLS proxy',
      'https',
      'http://api.openheaders.io/',
      { httpVersion: '2-prior-knowledge' },
    ],
  ] as const;

  it.each(kinds)('refuses the proxy written as a number: %s', async (_label, scheme, url, overrides) => {
    const proxy = await rig(startCounter());
    await refusalOf(
      ruled(closedRule, makeRequest({ url, proxyUrl: `${scheme}://127.0.0.1:${proxy.port}`, ...overrides })),
      'own-machine',
      '127.0.0.1',
    );
    expect(proxy.accepted()).toBe(0);
  });

  it.each(kinds)('refuses the proxy written as a name, on its own leg: %s', async (_label, scheme, url, overrides) => {
    const proxy = await rig(startCounter());
    const sentence = await refused(
      ruled(closedRule, makeRequest({ url, proxyUrl: `${scheme}://localhost:${proxy.port}`, ...overrides })),
    );
    expect(sentence).toContain('its own machine');
    expect(proxy.accepted()).toBe(0);
  });

  it('tunnels through a proxy the rule lets through, asked about the target and the proxy', async () => {
    const origin = await rig(startOrigin());
    const proxy = await rig(startConnectProxy());
    const rule = loopbackOpenRule();
    const response = await ruled(
      rule,
      makeRequest({ url: `http://127.0.0.1:${origin.port}/ping`, proxyUrl: proxy.url }),
    );
    expect(response.status).toBe(200);
    expect(proxy.tunnels).toEqual([`127.0.0.1:${origin.port}`]);
    expect(rule.asked).toEqual(['127.0.0.1', '127.0.0.1']);
  });

  it('dials a SOCKS proxy the rule lets through', async () => {
    const origin = await rig(startOrigin());
    const socks = await rig(startSocks5Proxy());
    const response = await ruled(
      loopbackOpenRule(),
      makeRequest({ url: `http://127.0.0.1:${origin.port}/ping`, proxyUrl: socks.url }),
    );
    expect(response.status).toBe(200);
    expect(socks.targets).toEqual([`127.0.0.1:${origin.port}`]);
  });

  it('still refuses a target written as a number behind such a proxy', async () => {
    const proxy = await rig(startConnectProxy());
    await refusalOf(
      ruled(loopbackOpenRule(), makeRequest({ url: 'http://169.254.169.254/latest/', proxyUrl: proxy.url })),
      'metadata',
      '169.254.169.254',
    );
    expect(proxy.tunnels).toEqual([]);
  });
});

describe('a send under an egress rule — the operator’s own proxy', () => {
  function inheriting(rule: EgressRule, proxyUrl: string, request: TransportRequest) {
    return createNodeRequestTransport({
      systemProxy: createEnvProxyResolver(() => ({ http_proxy: proxyUrl })),
      egressRule: rule,
    }).send(request);
  }

  it('is never asked about: the send tunnels through it, the target alone checked', async () => {
    const origin = await rig(startOrigin());
    const proxy = await rig(startConnectProxy());
    const rule = loopbackOpenRule();
    const response = await inheriting(rule, proxy.url, makeRequest({ url: `http://127.0.0.1:${origin.port}/ping` }));
    expect(response.status).toBe(200);
    expect(response.proxyRoute).toEqual({ plane: 'system', proxyUrl: proxy.url, source: 'env' });
    expect(proxy.tunnels).toEqual([`127.0.0.1:${origin.port}`]);
    expect(rule.asked).toEqual(['127.0.0.1']);
  });

  it('carries no target written as a refused number', async () => {
    const origin = await rig(startOrigin());
    const proxy = await rig(startConnectProxy());
    await refusalOf(
      inheriting(closedRule, proxy.url, makeRequest({ url: `http://127.0.0.1:${origin.port}/ping` })),
      'own-machine',
      '127.0.0.1',
    );
    expect(proxy.tunnels).toEqual([]);
    expect(origin.accepted()).toBe(0);
  });
});

describe('a send under an egress rule — HTTP/3', () => {
  const FAKE_HELPER = fileURLToPath(new URL('../h3-helper/fixtures/fake-helper.mjs', import.meta.url));
  let h3Client: H3HelperClient | null = null;

  afterEach(() => {
    h3Client?.dispose();
    h3Client = null;
  });

  async function h3(rule: EgressRule, overrides: Partial<TransportRequest>) {
    h3Client ??= createH3HelperClient({ binaryPath: process.execPath, args: [FAKE_HELPER], helloTimeoutMs: 2000 });
    const response = await createNodeRequestTransport({ h3Client, systemProxy: null, egressRule: rule }).send(
      makeRequest({ httpVersion: '3', ...overrides }),
    );
    return { status: response.status, headers: Object.fromEntries(response.headers.map((h) => [h.key, h.value])) };
  }

  const listed = createEgressRule(listOf('10.0.0.0/8'), () => []);

  it('hands the helper a pin the rule lets through, and refuses one it does not', async () => {
    const through = await h3(listed, { url: 'https://api.openheaders.io/ok', resolveToAddress: '10.1.2.3' });
    expect(through.status).toBe(200);
    expect(through.headers['x-echo-connect-address']).toBe('10.1.2.3');
    await refusalOf(
      h3(listed, { url: 'https://api.openheaders.io/ok', resolveToAddress: '127.0.0.1' }),
      'own-machine',
      '127.0.0.1',
    );
  });

  it('leaves a host written as a number to the helper, and refuses one the rule refuses', async () => {
    const through = await h3(listed, { url: 'https://5.6.7.9/ok' });
    expect(through.status).toBe(200);
    expect(through.headers['x-echo-connect-address']).toBeUndefined();
    await refusalOf(h3(listed, { url: 'https://192.168.7.21/ok' }), 'private', '192.168.7.21');
  });

  it('resolves a name here and hands the helper the checked address, at every hop', async () => {
    const asked: string[] = [];
    const open: EgressRule = {
      mark: 'rig-open',
      refusalFor: (address) => {
        asked.push(address);
        return undefined;
      },
    };
    const landed = await h3(open, { url: 'https://localhost/redirect' });
    expect(landed.status).toBe(200);
    const handed = landed.headers['x-echo-connect-address'] ?? '';
    expect(net.isIP(handed)).not.toBe(0);
    expect(asked.filter((address) => address === handed)).toHaveLength(2);
  });

  it('refuses a name that resolves to this machine without asking the helper for it', async () => {
    expect(await refused(h3(closedRule, { url: 'https://localhost/ok' }))).toContain('its own machine');
  });
});

describe('the registered rule', () => {
  it('holds a transport made before it was registered, and a kept connection dialed before it is not reused', async () => {
    const origin = await rig(startOrigin());
    const transport = createNodeRequestTransport({ systemProxy: null });
    const request = makeRequest({ url: `http://localhost:${origin.port}/ping` });
    expect((await transport.send(request)).status).toBe(200);
    expect(origin.accepted()).toBe(1);
    registerEgressRule(closedRule);
    expect(await refused(transport.send(request))).toContain('its own machine');
    expect(origin.accepted()).toBe(1);
  });

  it('does not hold a transport made outside it — the operator’s own destination', async () => {
    const origin = await rig(startOrigin());
    registerEgressRule(closedRule);
    const outside = createNodeRequestTransport({ systemProxy: null, egressRule: null });
    const response = await outside.send(makeRequest({ url: `http://127.0.0.1:${origin.port}/ping` }));
    expect(response.status).toBe(200);
    expect(origin.accepted()).toBe(1);
  });
});
