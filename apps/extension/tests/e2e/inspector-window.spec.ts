/**
 * The Inspect window — the panel in a window of its own, held on one tab.
 *
 * The spec sends the ask the popup's "Inspect this tab" button sends
 * (`openInspectorWindow`) from an extension page, for two tabs of a site
 * it serves itself:
 *
 *   1. The ask opens one window on the first tab: the background holds
 *      that tab, and the window lists a request the tab makes.
 *   2. The ask for the second tab moves that window there without loading
 *      its page again: no second window, the same document, its address
 *      and the hold on the second tab, no row of the first tab left; a
 *      request the second tab makes is listed, one the first tab makes
 *      is not.
 *   3. The ask for the first tab again moves it back the same way.
 *   4. Following the tab in front is off in a new window and is the
 *      window's own choice: its page turns it on and off, another
 *      extension page and a panel address typed by hand do not, and a
 *      move to another tab keeps it as chosen.
 */

import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');
const HOLD_KEY = 'oh.inspectorWindow';

const SITE_PAGE = `<!doctype html><html><head><title>Inspect window site</title></head><body>
<script>
  document.title = 'Site ' + location.pathname;
  window.ohRequest = (marker) => fetch('/api/user?oh-case=' + marker).then((r) => r.json());
</script></body></html>`;

declare global {
  interface Window {
    ohRequest(marker: string): Promise<unknown>;
  }
}

interface Hold {
  windowId: number;
  windowTabId: number;
  tabId: number;
  token: string;
  follow: boolean;
}

let server: http.Server;
let origin: string;
let context: BrowserContext;
let workbench: WorkbenchPage;
let workbenchPage: Page;
let first: { page: Page; id: number };
let second: { page: Page; id: number };
let windowPage: Page;
let windowDocument: number;

async function siteTab(pathname: string): Promise<{ page: Page; id: number }> {
  const page = await context.newPage();
  await page.goto(`${origin}${pathname}`);
  return { page, id: await workbench.tabIdForUrl(`${origin}${pathname}`) };
}

function hold(): Promise<Hold | null> {
  return workbenchPage.evaluate(
    async (key) => ((await chrome.storage.session.get(key))[key] as Hold | undefined) ?? null,
    HOLD_KEY,
  );
}

function rowsOf(marker: string): Locator {
  return windowPage.locator('.dt-row').filter({ hasText: `oh-case=${marker}` });
}

/** The window's page is the document it was, on the tab asked for. */
async function expectMovedInPlace(tabId: number): Promise<void> {
  await expect.poll(() => windowPage.evaluate(() => window.location.search)).toBe(`?ohInspectTabId=${tabId}`);
  expect(await windowPage.evaluate(() => performance.timeOrigin)).toBe(windowDocument);
  expect(context.pages().filter((page) => page.url().includes('/panel.html'))).toHaveLength(1);
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  test.setTimeout(90_000);
  server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (url.pathname.startsWith('/api/')) {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ name: 'John Doe', case: url.searchParams.get('oh-case') }));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(SITE_PAGE);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  context = await launchExtensionContext('', extensionPath);
  const sw = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const extensionId = sw.url().split('/')[2]!;
  workbenchPage = await context.newPage();
  workbench = await WorkbenchPage.open(workbenchPage, extensionId);
  // The panel's tour would lie over the list on a fresh profile.
  await workbenchPage.evaluate(() => chrome.storage.local.set({ panelOnboardingCompleted: true }));
  // The ask waits for the background's start; the start has its own budget here.
  await expect(async () => {
    const res = await workbench.rpc<{ snapshot?: { cdp?: object } }>('getStatusSnapshot');
    expect(res?.snapshot?.cdp).toBeTruthy();
  }).toPass({ timeout: 30_000 });

  first = await siteTab('/first');
  second = await siteTab('/second');
});

test.afterAll(async () => {
  await context?.close();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test('the ask opens one window, held on the tab asked for', async () => {
  const arriving = context.waitForEvent('page');
  expect(await workbench.rpc('openInspectorWindow', { tabId: first.id })).toEqual({ ok: true });
  windowPage = await arriving;
  await expect(windowPage.locator('.dt-panel-root')).toBeVisible({ timeout: 15_000 });
  expect(new URL(windowPage.url()).search).toBe(`?ohInspectTabId=${first.id}`);
  windowDocument = await windowPage.evaluate(() => performance.timeOrigin);
  expect(await hold()).toMatchObject({ tabId: first.id, follow: false });

  await first.page.evaluate(() => window.ohRequest('first-a'));
  await expect(rowsOf('first-a')).toHaveCount(1, { timeout: 10_000 });
});

test('the ask for another tab moves the window there without loading its page again', async () => {
  const before = await hold();
  expect(await workbench.rpc('openInspectorWindow', { tabId: second.id })).toEqual({ ok: true });

  await expectMovedInPlace(second.id);
  const after = await hold();
  expect(after).toMatchObject({ windowId: before?.windowId, windowTabId: before?.windowTabId, tabId: second.id });
  expect(after?.token).not.toBe(before?.token);
  await expect(rowsOf('first-a')).toHaveCount(0);

  await first.page.evaluate(() => window.ohRequest('stray-a'));
  await second.page.evaluate(() => window.ohRequest('second-b'));
  await expect(rowsOf('second-b')).toHaveCount(1, { timeout: 10_000 });
  await expect(rowsOf('stray-a')).toHaveCount(0);
});

test('the ask for the first tab again moves it back the same way', async () => {
  expect(await workbench.rpc('openInspectorWindow', { tabId: first.id })).toEqual({ ok: true });

  await expectMovedInPlace(first.id);
  expect(await hold()).toMatchObject({ tabId: first.id });
  await expect(rowsOf('second-b')).toHaveCount(0);

  await second.page.evaluate(() => window.ohRequest('stray-b'));
  await first.page.evaluate(() => window.ohRequest('back-a'));
  await expect(rowsOf('back-a')).toHaveCount(1, { timeout: 10_000 });
  await expect(rowsOf('stray-b')).toHaveCount(0);
});

/** A page of the extension asks for following; the background says whether it took the ask. */
function askFollow(page: Page, follow: boolean): Promise<{ ok: boolean }> {
  return page.evaluate((on) => chrome.runtime.sendMessage({ type: 'setInspectorWindowFollow', follow: on }), follow);
}

test('following is the window’s own choice, off until its own page turns it on', async () => {
  expect(await hold()).toMatchObject({ tabId: first.id, follow: false });

  // Another extension page, and a panel address typed by hand, are not the window.
  expect(await askFollow(workbenchPage, true)).toEqual({ ok: false });
  const typed = await context.newPage();
  await typed.goto(windowPage.url());
  expect(await askFollow(typed, true)).toEqual({ ok: false });
  await typed.close();
  expect(await hold()).toMatchObject({ follow: false });

  expect(await askFollow(windowPage, true)).toEqual({ ok: true });
  expect(await hold()).toMatchObject({ tabId: first.id, follow: true });

  // A move to another tab keeps the choice.
  expect(await workbench.rpc('openInspectorWindow', { tabId: second.id })).toEqual({ ok: true });
  await expectMovedInPlace(second.id);
  expect(await hold()).toMatchObject({ tabId: second.id, follow: true });

  expect(await askFollow(windowPage, false)).toEqual({ ok: true });
  expect(await hold()).toMatchObject({ tabId: second.id, follow: false });
});
