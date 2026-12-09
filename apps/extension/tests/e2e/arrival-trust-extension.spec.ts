/**
 * Trust at arrival in the extension with no back end — a collection the
 * Import window brings in from a file is held on this device until the
 * person at the browser trusts it, and its Scripts tab is where they
 * do. The extension says no script mode, so the grant's chip is the only
 * chip its Scripts tabs ever carry.
 *
 *   X1  A request the person made by hand carries no chip; a request of
 *       the collection a file brought carries the grant's chip on its
 *       Scripts tab, on the label's own line; its press opens the
 *       collection's box and switches no tab.
 *   X2  A Send while the collection is held goes without its script, and
 *       the response's strip says so: its tag counts the script not run
 *       and its box, opened under the pointer, offers the same trust.
 *   X3  The box's one press trusts the collection: the worker keeps it,
 *       the tab carries no chip, and the next Send runs the script in
 *       the extension's own room. Until that Send the response on the
 *       page keeps its tag, whose box says the collection is trusted
 *       now.
 *
 * Requires `pnpm --filter @openheaders/extension build:chrome` first;
 * the playground boots as Playwright's webServer.
 */

import path from 'node:path';
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';
import { API_ECHO_URL } from '../../../../playground/scripts/api-client-matrix';
import { launchExtensionContext } from './fixtures/launch-extension';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');

/** A collection as a file carries it: one request, no script of its own. */
const ARRIVING_FILE = {
  info: {
    name: 'Arrived by file',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  item: [{ name: 'Scripted echo', request: { method: 'POST', url: API_ECHO_URL } }],
};

const RECORD_KEY = /^oh\.ws\..+\.arrivalTrust$/;

let context: BrowserContext;
let page: Page;
let workbench: WorkbenchPage;
let handMadeUid: string;
let arrivedUid: string;

interface Echo {
  headers: Record<string, string | string[] | undefined>;
}

/** Every trust record the extension keeps, read through a page of its own. */
function keptRecords(): Promise<unknown[]> {
  return page.evaluate(
    (pattern) =>
      new Promise<unknown[]>((resolve) => {
        chrome.storage.local.get(null, (items) => {
          const key = new RegExp(pattern);
          resolve(
            Object.entries(items)
              .filter(([name]) => key.test(name))
              .map(([, value]) => value),
          );
        });
      }),
    RECORD_KEY.source,
  );
}

function scriptsTab(): Locator {
  return page
    .getByRole('tab', { name: /^Scripts/ })
    .filter({ visible: true })
    .first();
}

function grantChip(): Locator {
  return page.getByTestId('oh-arrival-trust-tag').filter({ visible: true });
}

function grantBox(): Locator {
  return page.getByTestId('oh-arrival-trust-box').filter({ visible: true });
}

function modeChip(): Locator {
  return page.getByTestId('oh-script-mode-tag').filter({ visible: true });
}

function stripTag(): Locator {
  return page.getByTestId('oh-response-held-back').filter({ visible: true });
}

function stripBox(): Locator {
  return page.getByTestId('oh-left-out-box').filter({ visible: true });
}

/** The strip's tags open under the pointer, and close once it has left. */
async function openStripBox(): Promise<Locator> {
  await stripTag().hover();
  await expect(stripBox()).toHaveCount(1);
  return stripBox();
}

async function closeStripBox(): Promise<void> {
  await page.mouse.move(0, 0);
  await expect(stripBox()).toHaveCount(0);
}

async function sendAndReadHeaders(): Promise<Echo['headers']> {
  await workbench.send();
  return (await workbench.responseEcho<Echo>()).headers;
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  context = await launchExtensionContext('', extensionPath);
  const sw = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const extensionId = sw.url().split('/')[2] ?? '';

  page = await context.newPage();
  workbench = await WorkbenchPage.open(page, extensionId);
  // A request made by hand, through the store's own create: no door brings it.
  handMadeUid = await workbench.seedRequest({
    name: 'made by hand',
    method: 'POST',
    url: API_ECHO_URL,
    auth: { type: 'none' },
    body: { type: 'none' },
  });
  await workbench.reload();
  await workbench.showRequestsView();
  await workbench.collapseRightSidebar();

  // The Import window takes a file: the collection it makes arrives.
  await page.getByRole('button', { name: 'Add request' }).filter({ visible: true }).click();
  await page.getByRole('menuitem', { name: /Import…/ }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /Browse files…/ }).click();
  await (await chooser).setFiles({
    name: 'arrived.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(ARRIVING_FILE)),
  });
  const importWindows = page.getByRole('dialog').filter({ visible: true });
  await importWindows.getByRole('button', { name: /Import$/ }).click();
  await expect(importWindows).toHaveCount(0);

  await expect
    .poll(
      async () => {
        const { requests } = await workbench.rpc<{ requests: Array<{ uid: string; name: string }> }>(
          'getLocalRequests',
        );
        arrivedUid = requests.find((request) => request.name === 'Scripted echo')?.uid ?? '';
        return arrivedUid;
      },
      { timeout: 15_000 },
    )
    .not.toBe('');
});

test.afterAll(async () => {
  await context.close();
});

test('X1 — a request made by hand carries no chip; a request of the collection a file brought carries the grant’s chip, and its press opens the collection’s box and switches no tab', async () => {
  expect(await keptRecords()).toEqual([{ workspaceHeld: false, heldCollections: [expect.any(String)] }]);

  await workbench.openRequest(handMadeUid);
  await expect(page.getByRole('tab', { name: 'Scripts', exact: true }).filter({ visible: true })).toHaveCount(1);
  await expect(grantChip()).toHaveCount(0);
  await expect(modeChip()).toHaveCount(0);

  await workbench.openRequest(arrivedUid);
  const chip = grantChip();
  await expect(chip).toHaveCount(1);
  await expect(chip).toHaveAttribute('aria-label', 'Not trusted on this device');
  await expect(modeChip()).toHaveCount(0);

  // The chip rides the label's own line: inside the tab, never under or beside it.
  const tabBox = await scriptsTab().boundingBox();
  const chipBox = await chip.boundingBox();
  if (tabBox === null || chipBox === null) throw new Error('the Scripts tab or its chip has no box');
  expect(chipBox.x).toBeGreaterThanOrEqual(tabBox.x);
  expect(chipBox.x + chipBox.width).toBeLessThanOrEqual(tabBox.x + tabBox.width);
  expect(chipBox.y).toBeGreaterThanOrEqual(tabBox.y);
  expect(chipBox.y + chipBox.height).toBeLessThanOrEqual(tabBox.y + tabBox.height);

  await expect(scriptsTab()).toHaveAttribute('aria-selected', 'false');
  await chip.click();
  const box = grantBox();
  await expect(box).toHaveCount(1);
  await expect(scriptsTab()).toHaveAttribute('aria-selected', 'false');

  await expect(box).toContainText(
    'Scripts in this collection do not run and its requests read no secret kept on this device until you trust it.',
  );
  // The file carried no script: the script is written in X2, and a draft's is not counted.
  await expect(box.getByTestId('oh-arrival-trust-scripts')).toHaveText('None');
  await expect(box.getByTestId('oh-arrival-trust-grant')).toHaveText('Trust this collection');
  await expect(box.getByTestId('oh-arrival-trust-developer')).toHaveCount(0);
  // Its laid-out width: the box zooms in, so its drawn rectangle is narrower for a moment.
  expect(await box.evaluate((el: HTMLElement) => el.offsetWidth)).toBe(470);

  // The chip's second press closes its box.
  await chip.click();
  await expect(grantBox()).toHaveCount(0);
});

test('X2 — a Send while the collection is held goes without its script, and its response says so and offers the trust', async () => {
  await workbench.openEditorTab(/^Scripts/);
  await workbench.fillMonaco(0, `oh.setHeader('X-From-Script', 'ran');`);
  const headers = await sendAndReadHeaders();
  expect(headers['x-from-script']).toBeUndefined();
  await expect(grantChip()).toHaveCount(1);

  await expect(stripTag()).toHaveText('Not trusted · 1 script not run');
  const box = await openStripBox();
  await expect(box.getByTestId('oh-left-out-script')).toHaveCount(1);
  await expect(box.getByTestId('oh-left-out-script')).toContainText('Before request · Request');
  await expect(box.getByTestId('oh-arrival-trust-grant')).toHaveText('Trust this collection');
  await closeStripBox();
});

test('X3 — the box’s press trusts the collection: the worker keeps it, the tab carries no chip, and the next Send runs the script', async () => {
  await grantChip().click();
  await grantBox().getByTestId('oh-arrival-trust-grant').click();

  await expect(grantChip()).toHaveCount(0);
  await expect(grantBox()).toHaveCount(0);
  await expect(modeChip()).toHaveCount(0);
  await expect(page.getByRole('tab', { name: 'Scripts', exact: true }).filter({ visible: true })).toHaveCount(1);
  expect(await keptRecords()).toEqual([{ workspaceHeld: false, heldCollections: [] }]);

  // The response on the page is still the one that went without: its tag stays and says the past in the
  // neutral tone, and its box says so with a check, no press left in it.
  await expect(stripTag()).toHaveText('Sent before trust · 1 script not run');
  await expect(stripTag()).not.toHaveClass(/ant-tag-warning/);
  const box = await openStripBox();
  await expect(page.locator('.oh-info-popover-title').filter({ visible: true })).toHaveText(
    'Sent before it was trusted',
  );
  await expect(box.getByTestId('oh-left-out-trusted')).toHaveText('Trusted now: try again.');
  await expect(box.getByTestId('oh-left-out-trusted').locator('.anticon-check-circle')).toHaveCount(1);
  await expect(box.getByTestId('oh-arrival-trust-grant')).toHaveCount(0);
  await closeStripBox();

  const headers = await sendAndReadHeaders();
  expect(headers['x-from-script']).toBe('ran');
  await expect(stripTag()).toHaveCount(0);
});
