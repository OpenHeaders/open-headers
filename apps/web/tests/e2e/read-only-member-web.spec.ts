/**
 * A read-only member on a served tab. The tab's server opens the socket
 * of every send and judges the person, so a member it would refuse has
 * no Send there. A spawned headless server serves the built web app; two
 * headless browser profiles sign in to it; a small HTTP rig this spec
 * hosts counts the sends that reached it.
 *
 *   R1  An owner's request tab holds Send; its press and the chord each
 *       reach the request's target.
 *   R2  A read-only member's tab says it is read-only and holds no Send;
 *       the place button stays, and the chord reaches nothing.
 *   R3  Made an editor while the tab is open, the member gets Send with
 *       no reload, and its press reaches the target.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. It dials no playground.
 */

import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import {
  collapseRightSidebar,
  type InvitedPerson,
  openRequest,
  showRequestsView,
  signInOnNewDevice,
} from './fixtures/served-tab';

// Port etiquette: off every other suite's server port.
const SERVER_PORT = 23837;

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };
const JANE: InvitedPerson = { name: 'Jane Doe', email: 'jane.doe@openheaders.io', password: 'jane-first-password' };

const READ_ONLY_LINE = 'You can only read this workspace. Changes here are not saved.';
const CHORD = process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter';

let server: ServedServer;
let rig: http.Server;
let owner: Page;
let member: Page;
let workspaceId: string;
let memberId: string;
let reached = 0;

function send(page: Page): Locator {
  return page.getByRole('button', { name: /Send$/ }).filter({ visible: true });
}

function placeButton(page: Page): Locator {
  return page.getByTestId('execution-place-chip').filter({ visible: true });
}

/** The chord from inside the request's editor: its open tab's label holds the focus. */
async function pressTheChord(page: Page): Promise<void> {
  await page
    .getByRole('tab', { name: /^Params/ })
    .filter({ visible: true })
    .first()
    .focus();
  await page.keyboard.press(CHORD);
}

/** One admin call that must succeed; its payload. */
async function admin(call: Record<string, unknown>): Promise<{ ok: boolean; error?: string; userId?: string }> {
  const [answer] = await server.adminOverWire([call]);
  const payload = answer.payload as { ok: boolean; error?: string; userId?: string };
  expect(payload.ok, payload.error).toBe(true);
  return payload;
}

/** Sign a person in on a device of their own and open the request's tab. */
async function openTheRequestAs(browser: Browser, person: InvitedPerson, uid: string): Promise<Page> {
  const page = await signInOnNewDevice(browser, server.origin, person);
  await showRequestsView(page);
  await collapseRightSidebar(page);
  await openRequest(page, uid);
  await expect(placeButton(page)).toHaveCount(1);
  return page;
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  rig = http.createServer((_req, res) => {
    reached += 1;
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end('{}');
  });
  await new Promise<void>((resolve) => rig.listen(0, '127.0.0.1', resolve));
  const rigUrl = `http://127.0.0.1:${(rig.address() as AddressInfo).port}/echo`;

  // The first write mints the server's workspace: the request both people open.
  server = await startServedServer({ port: SERVER_PORT, label: 'read-only-member' });
  const saved = (await server.callTool('requests_save', {
    request: {
      name: 'read-only member: plain',
      method: 'GET',
      url: rigUrl,
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
    },
  })) as { request: { uid: string } };
  const listed = (await server.callTool('workspaces_list', {})) as { workspaces: Array<{ id: string }> };
  expect(listed.workspaces[0]).toBeTruthy();
  workspaceId = listed.workspaces[0].id;

  // John is the server's admin too: a server with none draws the setup card, not the sign-in form.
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
    grants: [{ workspaceId, role: 'viewer' }],
  });
  if (jane.userId === undefined) throw new Error('the admission named no user');
  memberId = jane.userId;

  owner = await openTheRequestAs(browser, JOHN, saved.request.uid);
  member = await openTheRequestAs(browser, JANE, saved.request.uid);
});

test.afterAll(async () => {
  await owner?.context().close();
  await member?.context().close();
  await server?.stop();
  rig?.closeAllConnections();
  rig?.close();
  if (server && test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test('R1 — an owner’s request tab holds Send; its press and the chord each reach the target', async () => {
  await expect(owner.getByText(READ_ONLY_LINE)).toHaveCount(0);
  await expect(send(owner)).toHaveCount(1);

  await send(owner).click();
  await expect.poll(() => reached, { timeout: 10_000 }).toBe(1);
  await expect(send(owner)).toHaveCount(1);

  await pressTheChord(owner);
  await expect.poll(() => reached, { timeout: 10_000 }).toBe(2);
});

test('R2 — a read-only member’s tab holds no Send; the place button stays and the chord reaches nothing', async () => {
  await expect(member.getByText(READ_ONLY_LINE).filter({ visible: true })).toHaveCount(1);
  await expect(send(member)).toHaveCount(0);
  await expect(placeButton(member)).toHaveCount(1);

  await pressTheChord(member);
  // Nothing to wait for: the owner's chord reached the target within this window, and R3 counts every arrival.
  await member.waitForTimeout(1_000);
  expect(reached).toBe(2);
  await expect(member.getByText('permission denied', { exact: false })).toHaveCount(0);
});

test('R3 — made an editor while the tab is open, the member gets Send with no reload, and it reaches the target', async () => {
  await admin({ type: 'oh.daemon.users.grant', userId: memberId, workspaceId, role: 'editor' });

  await expect(send(member)).toHaveCount(1, { timeout: 10_000 });
  await expect(member.getByText(READ_ONLY_LINE)).toHaveCount(0);

  await send(member).click();
  await expect.poll(() => reached, { timeout: 10_000 }).toBe(3);
});
