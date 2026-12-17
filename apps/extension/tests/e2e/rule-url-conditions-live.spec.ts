/**
 * A rule's URL conditions mean the same thing whichever plane applies it.
 *
 * One rule of each type carries the same conditions, and a page asks for the
 * same addresses. The header rule is Chrome's own answer (the browser's
 * rule engine judges it); the others are judged by the extension — in the page
 * on a plain tab, at the network layer on a tab in Debug mode — and must agree:
 *
 *   - a URL pattern and a request domain must BOTH match;
 *   - a request domain takes its subdomains;
 *   - an excluded request domain is left alone.
 *
 * The spec serves its own hosts (`*.openheaders.io` mapped to a local port):
 * the conditions are about host names, which the playground has one of.
 */

import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { type BrowserContext, expect, type Page, test, type Worker } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');
const DOMAIN = 'openheaders.io';
const DELAY_MS = 600;

type Kind = 'header' | 'response' | 'request-body' | 'delay' | 'ws' | 'sse';

const ACTIONS: Record<Kind, Record<string, unknown>> = {
  header: {
    requestHeaders: [{ operation: 'override', headerName: 'X-OH-Ran', value: 'yes' }],
    responseHeaders: [],
  },
  response: {
    responseSource: 'network',
    statusCode: 0,
    contentType: '',
    bodyType: 'static',
    responseBody: 'ran',
    responseHeaders: {},
    resourceType: 'rest',
  },
  'request-body': { bodyType: 'static', resourceType: 'rest', requestBody: 'ran' },
  delay: { delayMs: DELAY_MS },
  ws: { operation: 'modify', direction: 'receive', payload: 'ran' },
  sse: { operation: 'modify', payload: 'ran' },
};
const KINDS = Object.keys(ACTIONS) as Kind[];

/** Two rules per type, on hosts of its own so no rule meets another's request. */
const RULES = KINDS.flatMap((kind) => [
  {
    name: `${kind} · pattern and domain`,
    type: kind,
    enabled: true,
    conditions: [
      { type: 'url-filter', values: [`/${kind}/quote`] },
      { type: 'request-domains', values: [`${kind}.${DOMAIN}`] },
      { type: 'exclude-request-domains', values: [`off.${kind}.${DOMAIN}`] },
    ],
    action: ACTIONS[kind],
  },
  {
    name: `${kind} · domain alone`,
    type: kind,
    enabled: true,
    conditions: [{ type: 'request-domains', values: [`all-${kind}.${DOMAIN}`] }],
    action: ACTIONS[kind],
  },
]);

/** Address → whether the rule applies there. */
const addresses = (kind: Kind): Record<string, boolean> => ({
  [`${kind}.${DOMAIN}/${kind}/quote`]: true,
  [`eu.${kind}.${DOMAIN}/${kind}/quote`]: true,
  [`${kind}.${DOMAIN}/other`]: false,
  [`cdn.${DOMAIN}/${kind}/quote`]: false,
  [`off.${kind}.${DOMAIN}/${kind}/quote`]: false,
  [`all-${kind}.${DOMAIN}/any`]: true,
  [`eu.all-${kind}.${DOMAIN}/any`]: true,
});

interface ImportResult {
  ok: boolean;
  error?: string;
  rules?: Array<{ name: string; complete: boolean }>;
}

let server: Server;
let context: BrowserContext;
let workbench: WorkbenchPage;

/** Echoes `ran` when the request carries a rule's mark, `plain` otherwise —
 *  as a body, a first socket frame, or a first stream event. */
function startServer(): Server {
  const http = createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') {
      res.end();
      return;
    }
    if (req.headers.accept === 'text/event-stream') {
      res.setHeader('Content-Type', 'text/event-stream');
      res.write('data: plain\n\n');
      return;
    }
    let body = '';
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      if (req.url?.startsWith('/page')) res.setHeader('Content-Type', 'text/html');
      res.end(body === 'ran' || req.headers['x-oh-ran'] === 'yes' ? 'ran' : 'plain');
    });
  });
  http.on('upgrade', (req, socket) => {
    const accept = createHash('sha1')
      .update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest('base64');
    socket.on('error', () => {});
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    socket.write(Buffer.concat([Buffer.from([0x81, 5]), Buffer.from('plain')]));
  });
  return http;
}

/** Ask for `address` the way the rule type acts on, and say whether it ran. */
function didRun(page: Page, kind: Kind, address: string): Promise<boolean> {
  return page.evaluate(
    async ({ k, a, delayMs }) => {
      const firstMessage = (target: WebSocket | EventSource): Promise<boolean> =>
        new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error(`no message from ${a}`)), 4_000);
          target.addEventListener('message', (ev) => {
            clearTimeout(timer);
            target.close();
            resolve((ev as MessageEvent).data === 'ran');
          });
        });
      if (k === 'ws') return firstMessage(new WebSocket(`ws://${a}`));
      if (k === 'sse') return firstMessage(new EventSource(`http://${a}`));
      const startedAt = performance.now();
      const text = await (await fetch(`http://${a}`, { method: 'POST', body: 'plain' })).text();
      return k === 'delay' ? performance.now() - startedAt >= delayMs : text === 'ran';
    },
    { k: kind, a: address, delayMs: DELAY_MS },
  );
}

async function importRules(sw: Worker): Promise<void> {
  // On a fresh profile the seam throws until the sync service is up.
  await expect(async () => {
    const result = (await sw.evaluate(async (specs) => {
      const seam = (globalThis as Record<string, unknown>).__OH_PARITY_IMPORT_RULES__;
      if (typeof seam !== 'function') return { ok: false, error: '__OH_PARITY_IMPORT_RULES__ not installed' };
      return (seam as (s: unknown[]) => Promise<unknown>)(specs);
    }, RULES as unknown[])) as ImportResult;
    expect(result.error).toBeUndefined();
    expect(result.rules?.filter((r) => !r.complete).map((r) => r.name)).toEqual([]);
  }).toPass({ timeout: 20_000 });
}

test.beforeAll(async () => {
  test.setTimeout(60_000);
  server = startServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  context = await launchExtensionContext('', extensionPath, [
    '--silent-debugger-extension-api',
    `--host-resolver-rules=MAP *.${DOMAIN}:80 127.0.0.1:${port}`,
  ]);
  const sw = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const workbenchPage = await context.newPage();
  workbench = await WorkbenchPage.open(workbenchPage, sw.url().split('/')[2]!);
  await workbenchPage.evaluate(() =>
    chrome.storage.local.set({ __oh_parity_hook__: true, 'oh.settings.user': { 'inspection.cdpEnabled': true } }),
  );
  await importRules(sw);

  // The first compile reaches the browser's engine and the pages opened after
  // it, not a page already open: see the header rule act before any test's page.
  const firstPage = await context.newPage();
  await firstPage.goto(`http://page.${DOMAIN}/page`);
  const [address] = Object.keys(addresses('header'));
  await expect.poll(() => didRun(firstPage, 'header', address!), { timeout: 15_000 }).toBe(true);
  await firstPage.close();
});

test.afterAll(async () => {
  await context?.close();
  server?.closeAllConnections();
  server?.close();
});

for (const debugMode of [false, true]) {
  test(`every rule type takes the same addresses, Debug mode ${debugMode ? 'on' : 'off'}`, async () => {
    const url = `http://page.${DOMAIN}/page?debug=${debugMode}`;
    const page = await context.newPage();
    await page.goto(url);
    if (debugMode) {
      const tabId = await workbench.tabIdForUrl(url);
      await workbench.rpc('setCdpTabPin', { tabId, pinned: true });
      await expect
        .poll(
          async () => {
            const status = await workbench.rpc<{
              snapshot?: { cdp?: { context?: { tabs?: Array<{ tabId: number }> } } };
            }>('getStatusSnapshot');
            return (status.snapshot?.cdp?.context?.tabs ?? []).some((t) => t.tabId === tabId);
          },
          { timeout: 15_000 },
        )
        .toBe(true);
    }

    for (const kind of KINDS) {
      const expected = addresses(kind);
      // Page scripts land one by one after the page commits: wait for this rule
      // to act before reading where it does not.
      await expect.poll(() => didRun(page, kind, Object.keys(expected)[0]!), { timeout: 10_000 }).toBe(true);
      const actual: Record<string, boolean> = {};
      for (const address of Object.keys(expected)) actual[address] = await didRun(page, kind, address);
      expect(actual, kind).toEqual(expected);
    }
    await page.close();
  });
}
