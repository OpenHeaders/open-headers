/**
 * The Inspect window's Follow switch, as a new window opens with it.
 *
 * The spec sends the ask the popup's "Inspect this tab" button sends
 * (`openInspectorWindow`) from an extension page, for a tab of a site it
 * serves itself, on a profile where the switch was never turned:
 *
 *   1. The window opens following: its switch is on, and it moves, in
 *      place, to a web page that comes in front.
 *   2. Turned off at the window's own switch, the choice is kept on the
 *      device: the next window opens with the switch off, and stays on its
 *      tab while another web page comes in front.
 *   3. Turned on again, the window after it opens following.
 */

import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');
const HOLD_KEY = 'oh.inspectorWindow';
const CHOICE_KEY = 'oh.inspectorWindow.followChoice';

const SITE_PAGE = `<!doctype html><html><head><title>Follow choice site</title>
<link rel="icon" href="data:,"></head><body>
<script>document.title = 'Site ' + location.pathname;</script></body></html>`;

interface Hold {
  tabId: number | null;
  follow: boolean;
  followId: string | null;
}

let server: http.Server;
let origin: string;
let context: BrowserContext;
let workbench: WorkbenchPage;
let workbenchPage: Page;
let first: number;
let windowPage: Page;

function hold(): Promise<Hold | null> {
  return workbenchPage.evaluate(
    async (key) => ((await chrome.storage.session.get(key))[key] as Hold | undefined) ?? null,
    HOLD_KEY,
  );
}

function keptChoice(): Promise<unknown> {
  return workbenchPage.evaluate(async (key) => (await chrome.storage.local.get(key))[key] ?? null, CHOICE_KEY);
}

/** The ask opens a window on the first tab; says its page. */
async function openWindow(): Promise<Page> {
  const arriving = context.waitForEvent('page');
  expect(await workbench.rpc('openInspectorWindow', { tabId: first })).toEqual({ ok: true });
  const page = await arriving;
  await expect(page.locator('.dt-panel-root')).toBeVisible({ timeout: 15_000 });
  return page;
}

/** The window closes, and the background holds none. */
async function closeWindow(): Promise<void> {
  await windowPage.close();
  await expect.poll(hold).toBeNull();
}

/** A web page in a browser window made now is the tab in front; says its tab. */
function bringInFront(pathname: string): Promise<number> {
  return workbenchPage.evaluate(
    async (url) => (await chrome.windows.create({ url }))?.tabs?.[0]?.id ?? -1,
    `${origin}${pathname}`,
  );
}

/** The tab the browser names as the one in front. */
function tabInFront(): Promise<number | undefined> {
  return workbenchPage.evaluate(
    async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id,
  );
}

const followSwitch = () => windowPage.getByTestId('held-window-strip').getByRole('switch');

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  test.setTimeout(90_000);
  server = http.createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(SITE_PAGE);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  context = await launchExtensionContext('', extensionPath, ['--silent-debugger-extension-api']);
  const sw = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const extensionId = sw.url().split('/')[2]!;
  workbenchPage = await context.newPage();
  workbench = await WorkbenchPage.open(workbenchPage, extensionId);
  // The panel's tour would lie over the window on a fresh profile.
  await workbenchPage.evaluate(() => chrome.storage.local.set({ panelOnboardingCompleted: true }));
  // The ask waits for the background's start; the start has its own budget here.
  await expect(async () => {
    const res = await workbench.rpc<{ snapshot?: { cdp?: object } }>('getStatusSnapshot');
    expect(res?.snapshot?.cdp).toBeTruthy();
  }).toPass({ timeout: 30_000 });

  const site = await context.newPage();
  await site.goto(`${origin}/first`);
  first = await workbench.tabIdForUrl(`${origin}/first`);
});

test.afterAll(async () => {
  await context?.close();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test('a new window follows the focused tab where its switch was never turned', async () => {
  expect(await keptChoice()).toBeNull();
  windowPage = await openWindow();

  expect(await hold()).toMatchObject({ tabId: first, follow: true, followId: expect.any(String) });
  await expect(followSwitch()).toHaveAttribute('aria-checked', 'true');
  await expect(windowPage.getByTestId('held-window-tab')).toContainText('Site /first');
  // Opening it kept no choice: none was made.
  expect(await keptChoice()).toBeNull();

  // A web page comes in front: the window moves to it, the same document.
  const document = await windowPage.evaluate(() => performance.timeOrigin);
  const front = await bringInFront('/front');
  await expect.poll(hold).toMatchObject({ tabId: front, follow: true });
  await expect(windowPage.getByTestId('held-window-tab')).toContainText('Site /front');
  expect(await windowPage.evaluate(() => performance.timeOrigin)).toBe(document);
});

test('turned off at its switch, the next window opens with it off and stays on its tab', async () => {
  await followSwitch().click();
  await expect.poll(hold).toMatchObject({ follow: false });
  await expect.poll(keptChoice).toBe(false);
  await closeWindow();

  windowPage = await openWindow();
  expect(await hold()).toMatchObject({ tabId: first, follow: false, followId: null });
  await expect(followSwitch()).toHaveAttribute('aria-checked', 'false');

  // A web page comes in front: the window stays where the press put it.
  const other = await bringInFront('/other');
  await expect.poll(tabInFront).toBe(other);
  await windowPage.waitForTimeout(1_000);
  expect(await hold()).toMatchObject({ tabId: first, follow: false });
  await expect(windowPage.getByTestId('held-window-tab')).toContainText('Site /first');
});

test('turned on again, the window after it opens following', async () => {
  await followSwitch().click();
  await expect.poll(hold).toMatchObject({ follow: true });
  await expect.poll(keptChoice).toBe(true);
  await closeWindow();

  windowPage = await openWindow();
  expect(await hold()).toMatchObject({ tabId: first, follow: true, followId: expect.any(String) });
  await expect(followSwitch()).toHaveAttribute('aria-checked', 'true');
});
