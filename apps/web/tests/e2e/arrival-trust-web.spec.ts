/**
 * Trust at arrival, in the served tab — a workspace a tab's server sent
 * down is held on that device until the person there trusts it, and the
 * Scripts tab is where they do. A spawned headless server serves the
 * built web app; a headless browser signs in to it; a small HTTP rig
 * this spec hosts keeps the headers of each send it was reached by.
 *
 *   G1  A request of the joined workspace carries the grant's chip in
 *       its Scripts tab, on the label's own line; its press opens the
 *       workspace's box and switches no tab.
 *   G2  A Send while the workspace is held goes without its script, and
 *       the response's strip says so: its tag counts the script not run
 *       and its box, opened under the pointer, offers the same trust.
 *   G3  The box's one press trusts the workspace: the chip turns back to
 *       the script mode's with no reload, and the next Send runs the
 *       script. Until that Send the response on the page keeps its tag,
 *       whose box says the workspace is trusted now.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. It dials no playground.
 */

import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import {
  collapseRightSidebar,
  type InvitedPerson,
  openRequest,
  showRequestsView,
  signInOnNewDevice,
} from './fixtures/served-tab';

// Port etiquette: off every other suite's server port.
const SERVER_PORT = 23937;

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };

let server: ServedServer;
let rig: http.Server;
let page: Page;
let requestUid: string;
const reached: http.IncomingHttpHeaders[] = [];

function scriptsTab(): Locator {
  return page
    .getByRole('tab', { name: /Scripts/ })
    .filter({ visible: true })
    .first();
}

function grantChip(): Locator {
  return page.getByTestId('oh-arrival-trust-tag').filter({ visible: true });
}

function grantBox(): Locator {
  return page.getByTestId('oh-arrival-trust-box').filter({ visible: true });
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

/** One press of the editor's Send; the headers the rig was reached with. */
async function sendAndReadHeaders(): Promise<http.IncomingHttpHeaders> {
  const before = reached.length;
  await page.getByRole('button', { name: /Send$/ }).filter({ visible: true }).click();
  await expect.poll(() => reached.length, { timeout: 10_000 }).toBe(before + 1);
  return reached[before];
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  rig = http.createServer((req, res) => {
    reached.push(req.headers);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end('{}');
  });
  await new Promise<void>((resolve) => rig.listen(0, '127.0.0.1', resolve));
  const rigUrl = `http://127.0.0.1:${(rig.address() as AddressInfo).port}/echo`;

  // The first write mints the server's workspace: the request the legs open.
  server = await startServedServer({ port: SERVER_PORT, label: 'arrival-trust' });
  const saved = (await server.callTool('requests_save', {
    request: {
      name: 'arrival trust: scripted',
      method: 'GET',
      url: rigUrl,
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
      preRequestScript: "oh.setHeader('x-from-script', 'ran');",
    },
  })) as { request: { uid: string } };
  requestUid = saved.request.uid;
  const listed = (await server.callTool('workspaces_list', {})) as { workspaces: Array<{ id: string }> };
  expect(listed.workspaces[0]).toBeTruthy();

  // John is the server's admin too: a server with none draws the setup card, not the sign-in form.
  const [created] = await server.adminOverWire([
    {
      type: 'oh.daemon.users.create',
      displayName: JOHN.name,
      email: JOHN.email,
      password: JOHN.password,
      grants: [{ workspaceId: listed.workspaces[0].id, role: 'owner' }],
    },
  ]);
  const admitted = created.payload as { ok: boolean; error?: string; userId?: string };
  expect(admitted.ok, admitted.error).toBe(true);
  const [promoted] = await server.adminOverWire([
    { type: 'oh.daemon.users.setDaemonAdmin', userId: admitted.userId, allowed: true },
  ]);
  expect((promoted.payload as { ok: boolean }).ok).toBe(true);

  // The server's workspace arrives on this device held, and stays so: the legs trust it by the chip.
  page = await signInOnNewDevice(browser, server.origin, JOHN);
  await showRequestsView(page);
  await collapseRightSidebar(page);
  await openRequest(page, requestUid);
});

test.afterAll(async () => {
  await page?.context().close();
  await server?.stop();
  rig?.closeAllConnections();
  rig?.close();
  if (server && test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test('G1 — a request of the joined workspace carries the grant’s chip on its Scripts tab; its press opens the workspace’s box and switches no tab', async () => {
  const chip = grantChip();
  await expect(chip).toHaveCount(1);
  await expect(chip).toHaveAttribute('aria-label', 'Not trusted on this device');
  await expect(page.getByTestId('oh-script-mode-tag').filter({ visible: true })).toHaveCount(0);

  // The chip rides the label's own line: inside the tab, never under or beside it.
  const tabBox = await scriptsTab().boundingBox();
  const chipBox = await chip.boundingBox();
  if (tabBox === null || chipBox === null) throw new Error('the Scripts tab or its chip has no box');
  expect(chipBox.x).toBeGreaterThanOrEqual(tabBox.x);
  expect(chipBox.x + chipBox.width).toBeLessThanOrEqual(tabBox.x + tabBox.width);
  expect(chipBox.y).toBeGreaterThanOrEqual(tabBox.y);
  expect(chipBox.y + chipBox.height).toBeLessThanOrEqual(tabBox.y + tabBox.height);

  const selectedBefore = await page.getByRole('tab', { selected: true }).filter({ visible: true }).allInnerTexts();
  await expect(scriptsTab()).toHaveAttribute('aria-selected', 'false');
  await chip.click();
  const box = grantBox();
  await expect(box).toHaveCount(1);
  expect(await page.getByRole('tab', { selected: true }).filter({ visible: true }).allInnerTexts()).toEqual(
    selectedBefore,
  );

  await expect(box).toContainText('Not trusted on this device');
  await expect(box).toContainText(
    'Scripts in this workspace do not run and its requests read no secret kept on this device until you trust it; whatever its editors change later is trusted with it.',
  );
  await expect(box.getByTestId('oh-arrival-trust-scripts')).toHaveText(
    "1 script in this workspace's collections, folders and requests",
  );
  await expect(box).toContainText('On this device only — the choice never syncs.');
  await expect(box.getByTestId('oh-arrival-trust-grant')).toHaveText('Trust this workspace');
  await expect(box.getByTestId('oh-arrival-trust-developer')).toHaveCount(0);
  // Its laid-out width: the box zooms in, so its drawn rectangle is narrower for a moment.
  expect(await box.evaluate((el: HTMLElement) => el.offsetWidth)).toBe(470);

  // The chip's second press closes its box.
  await chip.click();
  await expect(grantBox()).toHaveCount(0);
});

test('G2 — a Send while the workspace is held goes without its script, and its response says so and offers the trust', async () => {
  const headers = await sendAndReadHeaders();
  expect(headers['x-from-script']).toBeUndefined();
  await expect(grantChip()).toHaveCount(1);

  await expect(stripTag()).toHaveText('Not trusted · 1 script not run');
  const box = await openStripBox();
  await expect(
    page.getByText(
      "This request ran without its scripts and without this device's secrets: it was not trusted on this device.",
    ),
  ).toBeVisible();
  await expect(box.getByTestId('oh-left-out-script')).toHaveCount(1);
  await expect(box.getByTestId('oh-left-out-script')).toContainText('Before request · Request');
  await expect(box).toContainText('Trust it, then try again.');
  await expect(box.getByTestId('oh-arrival-trust-grant')).toHaveText('Trust this workspace');
  await closeStripBox();
});

test('G3 — the box’s press trusts the workspace: the chip turns back with no reload, and the next Send runs the script', async () => {
  await grantChip().click();
  await grantBox().getByTestId('oh-arrival-trust-grant').click();

  await expect(page.getByTestId('oh-script-mode-tag').filter({ visible: true })).toHaveCount(1);
  await expect(grantChip()).toHaveCount(0);
  await expect(grantBox()).toHaveCount(0);

  // The response on the page is still the one that went without: its tag stays, with no press left in its box.
  await expect(stripTag()).toHaveText('Not trusted · 1 script not run');
  const box = await openStripBox();
  await expect(box.getByTestId('oh-left-out-trusted')).toHaveText('Trusted now: try again.');
  await expect(box.getByTestId('oh-arrival-trust-grant')).toHaveCount(0);
  await closeStripBox();

  const headers = await sendAndReadHeaders();
  expect(headers['x-from-script']).toBe('ran');
  await expect(stripTag()).toHaveCount(0);
});
