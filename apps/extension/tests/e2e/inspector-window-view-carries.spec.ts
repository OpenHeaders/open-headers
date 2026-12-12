/**
 * What a person set in the Inspect window stays as they set it on the tab
 * the window moves to.
 *
 * The spec opens the window on a tab of a site it serves itself, as the
 * popup's "Inspect this tab" button does, on a fresh profile — so the
 * window follows the focused tab:
 *
 *   1. A filter line with a switch of it, a resource type, a column shown,
 *      Preserve log and the filter bar hidden, set on the first tab, are as
 *      they were set once the window has moved to a second tab, and the
 *      second tab's list is narrowed by them.
 *   2. Changed on a third tab, they are as changed on the second tab
 *      again.
 *   3. The Storage tool's section and filter line, and the Console's filter
 *      line, are as set on the tab the window moves to.
 *   4. The recorder stopped on one tab is stopped on the tab the window
 *      moves to: what that tab recorded before is listed, a request made
 *      while it is stopped is not, and started again it records.
 *   5. A column dragged in the Storage tool is as wide on the tab the
 *      window moves to.
 */

import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');
const HOLD_KEY = 'oh.inspectorWindow';

const SITE_PAGE = `<!doctype html><html><head><title>View carries site</title>
<link rel="icon" href="data:,"></head><body>
<script>
  document.title = 'Site ' + location.pathname;
  localStorage.setItem('theme', 'dark');
  window.ohRequest = (marker) => fetch('/api/user?oh-case=' + marker).then((r) => r.json());
</script></body></html>`;

declare global {
  interface Window {
    ohRequest(marker: string): Promise<unknown>;
  }
}

let server: http.Server;
let origin: string;
let context: BrowserContext;
let workbench: WorkbenchPage;
let workbenchPage: Page;
let first: { page: Page; id: number };
let second: { page: Page; id: number };
let third: { page: Page; id: number };
let windowPage: Page;

function heldTab(): Promise<number | null> {
  return workbenchPage.evaluate(
    async (key) =>
      ((await chrome.storage.session.get(key))[key] as { tabId: number | null } | undefined)?.tabId ?? null,
    HOLD_KEY,
  );
}

function rowsOf(marker: string): Locator {
  return windowPage.locator('.dt-row').filter({ hasText: `oh-case=${marker}` });
}

/** The Network list's own header: the one that holds the resource types. */
const networkHeader = (): Locator => windowPage.locator('.dt-header-filter-row:has(.dt-filter-pill)');
const filterLine = (): Locator => networkHeader().getByPlaceholder('Filter');
const typePill = (name: string): Locator => networkHeader().locator('.dt-filter-pill').filter({ hasText: name });
const preserveLog = (): Locator => windowPage.locator('.dt-toolbar').getByRole('checkbox', { name: 'Preserve log' });
const recordSwitch = (): Locator => windowPage.locator('.dt-toolbar .dt-toolbar-icon--record');
/** The Network filter line's Match Case switch. */
const matchCase = (): Locator => networkHeader().getByRole('button', { name: /^Match Case/ });
/** The toolbar's switch that shows and hides the Network filter bar. */
const filterBar = (): Locator => windowPage.locator('.dt-toolbar').getByRole('button', { name: 'Filter', exact: true });
/** The Network list's Method column, by its header: a new list does not show it. */
const methodColumn = (): Locator => windowPage.locator('.dt-table-header').getByRole('button', { name: /^Method/ });
/** The Storage tool: the one that holds the sections' list. */
const storageTool = (): Locator => windowPage.locator('.dt-panel:has(.dt-storage-nav)');
const storageSection = (name: string): Locator => storageTool().locator(`.dt-storage-nav-item[title="${name}"]`);
const storageLine = (): Locator => storageTool().locator('.dt-header-filter-row').getByPlaceholder('Filter');
const consoleLine = (): Locator => windowPage.getByRole('textbox', { name: 'Filter console messages' });
const storageGrid = (): Locator => storageTool().getByRole('grid', { name: 'Storage entries' });
/** The template the Storage grid hands its header and rows: its columns' widths. */
const storageColumns = (): Promise<string> =>
  storageGrid().evaluate((grid: HTMLElement) => grid.style.getPropertyValue('--dt-storage-cols'));

/** The window is on the tab, the same document as before. */
async function expectOn(tab: { id: number }, pathname: string): Promise<void> {
  await expect.poll(heldTab).toBe(tab.id);
  await expect(windowPage.getByTestId('held-window-tab')).toContainText(`Site ${pathname}`);
}

/** A new tab comes in front in a browser window; says its id. */
function bringInFront(windowId: number, url: string): Promise<number> {
  return workbenchPage.evaluate(
    async ([inWindow, address]) =>
      (await chrome.tabs.create({ windowId: inWindow, url: address, active: true })).id ?? -1,
    [windowId, url] as const,
  );
}

/** A tab that is there comes in front again. */
function bringBack(tabId: number): Promise<void> {
  return workbenchPage.evaluate(async (id) => {
    await chrome.tabs.update(id, { active: true });
  }, tabId);
}

/** Ticks a column, or takes its tick away, in the menu of the Network list's header. */
async function tickColumn(name: string): Promise<void> {
  await windowPage.locator('.dt-table-header').click({ button: 'right' });
  const menu = windowPage.locator('.dt-ctx-menu').first();
  await menu
    .locator('.dt-ctx-check')
    .filter({ hasText: new RegExp(`^✓?${name}$`) })
    .click();
  await windowPage.keyboard.press('Escape');
  await expect(windowPage.locator('.dt-ctx-menu')).toHaveCount(0);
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

  context = await launchExtensionContext('', extensionPath, ['--silent-debugger-extension-api']);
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

  const page = await context.newPage();
  await page.goto(`${origin}/first`);
  first = { page, id: await workbench.tabIdForUrl(`${origin}/first`) };

  const arriving = context.waitForEvent('page');
  expect(await workbench.rpc('openInspectorWindow', { tabId: first.id })).toEqual({ ok: true });
  windowPage = await arriving;
  await expect(windowPage.locator('.dt-panel-root')).toBeVisible({ timeout: 15_000 });
});

test.afterAll(async () => {
  await context?.close();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test('a filter line, a resource type and Preserve log set on one tab are as set on the tab the window moves to', async () => {
  await expectOn(first, '/first');
  await first.page.evaluate(() => window.ohRequest('kept-a'));
  await first.page.evaluate(() => window.ohRequest('other-a'));
  await expect(rowsOf('kept-a')).toHaveCount(1, { timeout: 10_000 });
  await expect(rowsOf('other-a')).toHaveCount(1);

  // As a new window has them: no line, no switch of it on, every type, Preserve log on, no Method column,
  // the filter bar shown.
  await expect(filterLine()).toHaveValue('');
  await expect(matchCase()).toHaveAttribute('aria-pressed', 'false');
  await expect(typePill('All')).toHaveAttribute('data-active', 'true');
  await expect(preserveLog()).toBeChecked();
  await expect(methodColumn()).toHaveCount(0);
  await expect(filterBar()).toHaveAttribute('data-active', 'true');

  await filterLine().fill('kept');
  await matchCase().click();
  await typePill('Fetch/XHR').click();
  await preserveLog().uncheck();
  await tickColumn('Method');
  await expect(methodColumn()).toBeVisible();
  await expect(rowsOf('kept-a')).toHaveCount(1);
  await expect(rowsOf('other-a')).toHaveCount(0);
  // The filter bar is hidden last: what was set on it stands under it.
  await filterBar().click();
  await expect(networkHeader()).toHaveCount(0);

  // A web page in a browser window made now is the tab in front: the window moves to it.
  const arriving = context.waitForEvent('page');
  const secondId = await workbenchPage.evaluate(
    async (url) => (await chrome.windows.create({ url }))?.tabs?.[0]?.id ?? -1,
    `${origin}/second`,
  );
  second = { page: await arriving, id: secondId };
  await expectOn(second, '/second');
  await second.page.waitForLoadState('load');

  // The filter bar is hidden here too; shown again, what was set on it is as it was set.
  await expect(filterBar()).toHaveAttribute('data-active', 'false');
  await expect(networkHeader()).toHaveCount(0);
  await filterBar().click();
  await expect(filterLine()).toHaveValue('kept');
  await expect(matchCase()).toHaveAttribute('aria-pressed', 'true');
  await expect(typePill('Fetch/XHR')).toHaveAttribute('data-active', 'true');
  await expect(typePill('All')).toHaveAttribute('data-active', 'false');
  await expect(preserveLog()).not.toBeChecked();
  await expect(methodColumn()).toBeVisible();

  // The second tab's list is narrowed by them: its document is no fetch, and one request has no "kept".
  await second.page.evaluate(() => window.ohRequest('kept-b'));
  await second.page.evaluate(() => window.ohRequest('other-b'));
  await expect(rowsOf('kept-b')).toHaveCount(1, { timeout: 10_000 });
  await expect(rowsOf('other-b')).toHaveCount(0);
  await expect(windowPage.locator('.dt-row')).toHaveCount(1);
});

test('changed on a third tab, they are as changed on the second tab again', async () => {
  // A third tab comes in front in the second tab's browser window: the window moves to it.
  const inWindow = await workbenchPage.evaluate(async (tabId) => (await chrome.tabs.get(tabId)).windowId, second.id);
  const arriving = context.waitForEvent('page');
  const thirdId = await bringInFront(inWindow, `${origin}/third`);
  third = { page: await arriving, id: thirdId };
  await expectOn(third, '/third');
  await third.page.waitForLoadState('load');
  await third.page.evaluate(() => window.ohRequest('kept-c'));
  await third.page.evaluate(() => window.ohRequest('other-c'));
  await expect(rowsOf('kept-c')).toHaveCount(1, { timeout: 10_000 });
  await expect(rowsOf('other-c')).toHaveCount(0);

  await filterLine().fill('other');
  await typePill('All').click();
  await preserveLog().check();
  await expect(rowsOf('other-c')).toHaveCount(1);
  await expect(rowsOf('kept-c')).toHaveCount(0);

  // The second tab comes in front again: the window moves back.
  await bringBack(second.id);
  await expectOn(second, '/second');

  await expect(filterLine()).toHaveValue('other');
  await expect(typePill('All')).toHaveAttribute('data-active', 'true');
  await expect(preserveLog()).toBeChecked();
  // The tab it came back to shows the list it left, under the line as it stands now.
  await expect(rowsOf('other-b')).toHaveCount(1, { timeout: 10_000 });
  await expect(rowsOf('kept-b')).toHaveCount(0);
});

/** Shows a tool of the window: the Console takes the Storage tool's place, and the other way round. */
async function showTool(id: 'console' | 'storage'): Promise<void> {
  const tab = windowPage.locator(`[data-tool-window="${id}"]`).first();
  if ((await tab.getAttribute('aria-selected')) !== 'true') await tab.click();
}

test('the Storage tool’s section and filter line, and the Console’s filter line, are as set on the tab the window moves to', async () => {
  await showTool('storage');
  await expect(storageSection('Local storage')).toHaveAttribute('data-active', 'true');
  await expect(storageLine()).toHaveValue('');
  await storageSection('Cookies').click();
  await storageLine().fill('session');

  await showTool('console');
  await expect(consoleLine()).toHaveValue('');
  await consoleLine().fill('failed');

  // The third tab comes in front again: the window moves there.
  await bringBack(third.id);
  await expectOn(third, '/third');

  await expect(consoleLine()).toHaveValue('failed');
  await showTool('storage');
  await expect(storageSection('Cookies')).toHaveAttribute('data-active', 'true');
  await expect(storageSection('Local storage')).toHaveAttribute('data-active', 'false');
  await expect(storageLine()).toHaveValue('session');
});

test('the recorder stopped on one tab is stopped on the tab the window moves to, and what it recorded is still listed', async () => {
  await filterLine().fill('');
  await expect(recordSwitch()).toHaveAttribute('data-active', 'true');
  await expect(rowsOf('kept-c')).toHaveCount(1);
  await recordSwitch().click();
  await expect(recordSwitch()).toHaveAttribute('data-active', 'false');
  await expect(rowsOf('kept-c')).toHaveCount(1);

  // The second tab comes in front again: the window moves there.
  await bringBack(second.id);
  await expectOn(second, '/second');
  await expect(recordSwitch()).toHaveAttribute('data-active', 'false');
  // What this tab's requests were before the stop is listed; one made while the recorder is stopped is not.
  await expect(rowsOf('kept-b')).toHaveCount(1, { timeout: 10_000 });
  await expect(rowsOf('other-b')).toHaveCount(1);
  await second.page.evaluate(() => window.ohRequest('stopped-b'));

  await recordSwitch().click();
  await expect(recordSwitch()).toHaveAttribute('data-active', 'true');
  await second.page.evaluate(() => window.ohRequest('started-b'));
  await expect(rowsOf('started-b')).toHaveCount(1, { timeout: 10_000 });
  await expect(rowsOf('stopped-b')).toHaveCount(0);
});

test('a column dragged in the Storage tool is as wide on the tab the window moves to', async () => {
  await showTool('storage');
  await storageSection('Local storage').click();
  await storageLine().fill('');
  await expect(storageGrid()).toBeVisible({ timeout: 10_000 });
  const asDrawn = await storageColumns();

  const grip = storageTool().getByRole('button', { name: 'Resize Key column' });
  const box = await grip.boundingBox();
  if (box === null) throw new Error('the Key column draws no grip');
  const y = box.y + box.height / 2;
  await windowPage.mouse.move(box.x + box.width / 2, y);
  await windowPage.mouse.down();
  await windowPage.mouse.move(box.x + box.width / 2 + 60, y, { steps: 4 });
  await windowPage.mouse.up();
  const dragged = await storageColumns();
  expect(dragged).not.toBe(asDrawn);

  // The third tab comes in front again: the window moves there.
  await bringBack(third.id);
  await expectOn(third, '/third');
  await expect(storageSection('Local storage')).toHaveAttribute('data-active', 'true');
  await expect(storageGrid()).toBeVisible({ timeout: 10_000 });
  await expect.poll(storageColumns).toBe(dragged);
});
