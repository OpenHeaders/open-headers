/**
 * A change the server does not accept, on a served tab. A spawned
 * headless server serves the built web app; one headless browser profile
 * signs in to it.
 *
 *   W1  An editor online renames a request, and the server holds the new
 *       name.
 *   W2  With the browser offline, a rename stays on this device.
 *   W3  Made a reader at the server meanwhile, the browser comes back
 *       online: the rename is undone, the page says one change was not
 *       accepted, and Show opens Activity on that change, kept on this
 *       device with its Open, Copy and Discard and no Apply again.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. It dials no playground.
 */

import { expect, type Locator, type Page, test } from '@playwright/test';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import { type InvitedPerson, openRequest, showRequestsView, signInOnNewDevice } from './fixtures/served-tab';

// Port etiquette: off every other suite's server port.
const SERVER_PORT = 24238;

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };
const JANE: InvitedPerson = { name: 'Jane Doe', email: 'jane.doe@openheaders.io', password: 'jane-first-password' };

const NAME_SENT = 'Sent while online';
const NAME_HELD = 'Held while offline';
const NOT_ACCEPTED = '1 change not accepted';
const READ_ONLY = 'You can only read this workspace.';

let server: ServedServer;
let page: Page;
let workspaceId: string;
let requestUid: string;
let memberId: string;

const sidebarRequest = (): Locator => page.locator(`[data-item-id="request-${requestUid}"]`);
const renameField = (): Locator => page.locator('.rules-sidebar-rename-input');
const toldToast = (): Locator => page.locator('.ant-notification-notice').filter({ hasText: NOT_ACCEPTED });
const toldShow = (): Locator => page.getByTestId(`not-accepted-told-${workspaceId}-show`);
const keptRows = (): Locator => page.getByTestId('not-accepted-row');

/** One admin call that must succeed; its payload. */
async function admin(call: Record<string, unknown>): Promise<{ ok: boolean; error?: string; userId?: string }> {
  const [answer] = await server.adminOverWire([call]);
  const payload = answer.payload as { ok: boolean; error?: string; userId?: string };
  expect(payload.ok, payload.error).toBe(true);
  return payload;
}

/** The name the server holds for the request. */
async function nameAtTheServer(): Promise<string | undefined> {
  const { requests } = (await server.callTool('requests_list', {})) as {
    requests: Array<{ uid: string; name: string }>;
  };
  return requests.find((request) => request.uid === requestUid)?.name;
}

/** Rename the request from its sidebar row. */
async function renameRequest(name: string): Promise<void> {
  await sidebarRequest().click();
  await page.keyboard.press('F2');
  await renameField().fill(name);
  await page.keyboard.press('Enter');
  await expect(renameField()).toHaveCount(0);
  await expect(sidebarRequest()).toContainText(name);
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  // The first write mints the server's workspace: the request the member renames.
  server = await startServedServer({ port: SERVER_PORT, label: 'refused-write' });
  const saved = (await server.callTool('requests_save', {
    request: {
      name: 'refused write: plain',
      method: 'GET',
      url: 'https://api.openheaders.io/users',
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
    },
  })) as { request: { uid: string } };
  requestUid = saved.request.uid;
  const listed = (await server.callTool('workspaces_list', {})) as { workspaces: Array<{ id: string }> };
  expect(listed.workspaces[0]).toBeTruthy();
  workspaceId = listed.workspaces[0].id;

  // John is the server's admin: a server with none draws the setup card, not the sign-in form.
  const john = await admin({
    type: 'oh.daemon.users.create',
    displayName: JOHN.name,
    email: JOHN.email,
    password: JOHN.password,
    grants: [{ workspaceId, role: 'owner' }],
  });
  await admin({ type: 'oh.daemon.users.setDaemonAdmin', userId: john.userId, allowed: true });
  const jane = await admin({
    type: 'oh.daemon.users.create',
    displayName: JANE.name,
    email: JANE.email,
    password: JANE.password,
    grants: [{ workspaceId, role: 'editor' }],
  });
  if (jane.userId === undefined) throw new Error('the admission named no user');
  memberId = jane.userId;

  page = await signInOnNewDevice(browser, server.origin, JANE);
  await showRequestsView(page);
  await openRequest(page, requestUid);
});

test.afterAll(async () => {
  await page?.context().close();
  if (!server) return;
  await server.stop();
  if (test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test('W1 — an editor online renames a request, and the server holds the new name', async () => {
  await renameRequest(NAME_SENT);
  await expect.poll(nameAtTheServer, { timeout: 10_000 }).toBe(NAME_SENT);
});

test('W2 — with the browser offline, a rename stays on this device', async () => {
  await page.context().setOffline(true);

  await renameRequest(NAME_HELD);
  expect(await nameAtTheServer()).toBe(NAME_SENT);
});

test('W3 — made a reader meanwhile and online again: the rename is undone, the page says so, and Show opens the change kept in Not accepted', async () => {
  await admin({ type: 'oh.daemon.users.grant', userId: memberId, workspaceId, role: 'viewer' });

  await page.context().setOffline(false);
  // A hovered toast never expires, and the one over Show must be this one.
  await page.mouse.move(0, 0);

  await expect(toldToast()).toBeVisible({ timeout: 15_000 });
  await expect(sidebarRequest()).toContainText(NAME_SENT);
  expect(await nameAtTheServer()).toBe(NAME_SENT);

  await toldShow().click();
  await expect(toldToast()).toHaveCount(0);
  await expect(page.getByTestId('activity-source-not-accepted-count')).toHaveText('1');
  await expect(page.getByTestId('not-accepted-head')).toContainText(READ_ONLY);
  await expect(keptRows()).toHaveCount(1);
  await expect(keptRows()).toContainText(NAME_HELD);
  await expect(keptRows().getByTestId('not-accepted-chip')).toHaveText('Edited');
  await expect(keptRows().getByTestId('not-accepted-open')).toBeVisible();
  await expect(keptRows().getByTestId('not-accepted-copy')).toBeVisible();
  await expect(keptRows().getByTestId('not-accepted-discard')).toBeVisible();
  await expect(keptRows().getByTestId('not-accepted-apply-again')).toHaveCount(0);
});
