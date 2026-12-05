/**
 * The served tab's page policy, in the built tab behind a built server:
 * the server sends the policy the tab's build wrote with every file of
 * the bundle, and the page lives under it — online, and offline from the
 * service worker's cache, whose stored document carries the header it
 * came with.
 *
 * What a policy does is a browser's, so it is held here and in more than
 * one engine (the config's projects). That a script still runs under it
 * is the script rooms' spec, which runs behind the same server: without
 * the frame's words in the page's policy its first leg is red.
 *
 *   P1  Every file of the bundle is served under the bundle's policy:
 *       the document, a client-side route, a script and the service
 *       worker. It names the rooms' frame by a hash, and allows no
 *       inline script and no run-time code. No tab keeps the file.
 *   P2  The page builds no code, reaches no other origin and shows no
 *       picture from another site: each is refused, and nothing left.
 *   P3  The same with the server gone and the tab reloaded from the
 *       service worker's cache.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. It dials no playground.
 */

import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { SERVED_PAGE_POLICY_FILE } from '@openheaders/core/scripts/page-policy';
import { expect, type Page, test } from '@playwright/test';
import { type ServedServer, startServedServer } from './fixtures/served-server';

// Port etiquette: off every other suite's server port.
const SERVER_PORT = 23537;

let server: ServedServer;
let elsewhere: http.Server;
let elsewhereUrl: string;
let askedElsewhere = 0;
let page: Page;

/** Another origin on this machine, counting what it is asked for. */
async function startElsewhere(): Promise<http.Server> {
  const other = http.createServer((_req, res) => {
    askedElsewhere += 1;
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
    res.end('{}');
  });
  await new Promise<void>((resolve) => other.listen(0, '127.0.0.1', resolve));
  return other;
}

/**
 * The page tries the three ways out: code from a text, a fetch of
 * another origin, a picture from it. What its policy refused, by
 * directive. The text goes to a timer: a `new Function` tried here would
 * be the debugger's own evaluation, which no page policy holds.
 */
async function triesToLeave(): Promise<{ refused: string[]; ranFromText: boolean; fetched: boolean }> {
  return await page.evaluate(async (target) => {
    const refused: string[] = [];
    document.addEventListener('securitypolicyviolation', (event) => refused.push(event.effectiveDirective));
    const scope = globalThis as { ohE2eRanFromText?: boolean };
    setTimeout('globalThis.ohE2eRanFromText = true', 0);
    const fetched = await fetch(`${target}?leak=fetch`, { mode: 'no-cors' }).then(
      () => true,
      () => false,
    );
    const image = new Image();
    const imageSettled = new Promise((resolve) => {
      image.onload = resolve;
      image.onerror = resolve;
    });
    image.src = `${target}?leak=image`;
    await imageSettled;
    await new Promise((resolve) => setTimeout(resolve, 100));
    return { refused, ranFromText: scope.ohE2eRanFromText === true, fetched };
  }, elsewhereUrl);
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async ({ browser }) => {
  test.setTimeout(60_000);
  elsewhere = await startElsewhere();
  elsewhereUrl = `http://127.0.0.1:${(elsewhere.address() as AddressInfo).port}/elsewhere`;
  server = await startServedServer({ port: SERVER_PORT, label: 'page-policy' });
  page = await (await browser.newContext({ locale: 'en-US' })).newPage();
});

test.afterAll(async () => {
  await page?.context().close();
  await server?.stop();
  elsewhere?.closeAllConnections();
  elsewhere?.close();
  if (server && test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test('P1 — every file of the bundle is served under the policy its build wrote, the frame named by a hash', async () => {
  const written = await (await fetch(`${server.origin}/${SERVED_PAGE_POLICY_FILE}`)).text();
  expect(written).toMatch(/script-src 'self' 'sha256-[A-Za-z0-9+/]{43}=' 'wasm-unsafe-eval';/);
  expect(written).not.toContain("'unsafe-eval'");
  expect(written.split('; ').find((directive) => directive.startsWith('script-src'))).not.toContain("'unsafe-inline'");

  const document = await fetch(`${server.origin}/`);
  const entry = /<script type="module"[^>]* src="([^"]+)"/.exec(await document.text())?.[1];
  if (entry === undefined) throw new Error('the built document names no module script');
  for (const path of ['/', '/workbench/requests', entry, '/sw.js']) {
    const served = await fetch(`${server.origin}${path}`);
    await served.arrayBuffer();
    expect(served.status, path).toBe(200);
    expect(served.headers.get('content-security-policy'), path).toBe(written);
  }

  // The file is a server's to send: the service worker's list of what a tab keeps leaves it out.
  expect(await (await fetch(`${server.origin}/sw.js`)).text()).not.toContain(SERVED_PAGE_POLICY_FILE);
});

test('P2 — the page builds no code, reaches no other origin and shows no picture from another site', async () => {
  await page.goto(server.origin);
  await page.waitForSelector('[data-testid=login-gate]');

  const came = await triesToLeave();
  expect(came.refused).toContain('script-src');
  expect(came.refused).toContain('connect-src');
  expect(came.refused).toContain('img-src');
  expect(came.ranFromText).toBe(false);
  expect(came.fetched).toBe(false);
  expect(askedElsewhere).toBe(0);
});

test('P3 — the same with the server gone, the tab reloaded from the service worker’s cache', async () => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await server.stop();

  // No gate: the server does not answer, and the Workbench mounts on the
  // tab's own data, every file out of the cache.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Create rule', exact: false }).first()).toBeVisible();
  expect(await page.$('[data-testid=login-gate]')).toBeNull();

  const came = await triesToLeave();
  expect(came.refused).toContain('script-src');
  expect(came.refused).toContain('connect-src');
  expect(came.refused).toContain('img-src');
  expect(came.ranFromText).toBe(false);
  expect(came.fetched).toBe(false);
  expect(askedElsewhere).toBe(0);
});
