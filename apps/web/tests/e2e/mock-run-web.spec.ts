/**
 * A mock run from its tab on a served tab — the browser tab a server
 * serves, where the server is the one place and its door answers every
 * mock at one address, a path a mock. A spawned headless server serves
 * the built web app; two headless browser profiles sign in to it.
 *
 *   M1  an owner's new mock with one route, saved, shows no address
 *       before Start and starts on the server: the running mark, Stop,
 *       and the whole address the server gave it, under its door.
 *   M2  the address answers: the route's answer for a call it takes, the
 *       runner's own 404 for one no route takes — and the Log's count
 *       follows the calls with no press, told by the server.
 *   M3  another member's tab reads the mock as running at the same
 *       address, answering with the owner's values by name; the owner's
 *       tab reads them as its own.
 *   M4  Stop: Start is back, the door answers that no mock runs at the
 *       address, and the other member's tab reads nothing running.
 *   M5  a saved response becomes a route: a request sent to an address no
 *       mock runs at, its 404 saved, "Add to Mock" on the saved response
 *       with the route's line and the workspace's mock — and the mock,
 *       started again, answers that method and path with that response.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. It dials no playground.
 */

import { expect, type Locator, type Page, test } from '@playwright/test';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import { type InvitedPerson, invokeTab, openRequest, showRequestsView, signInOnNewDevice } from './fixtures/served-tab';

// Port etiquette: off every other suite's ports (ledger through 24337).
const SERVER_PORT = 24437;
const MOCKS_PORT = 24438;
const DOOR = `http://127.0.0.1:${MOCKS_PORT}`;

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };
const JANE: InvitedPerson = { name: 'Jane Doe', email: 'jane.doe@openheaders.io', password: 'jane-first-password' };

interface RunningRow {
  mockUid: string;
  address?: string;
  valuesBy?: { you: boolean; name?: string };
}

let server: ServedServer;
let page: Page;
let other: Page;
let workspaceId: string;
let address: string;

const editor = (): Locator => page.getByTestId('mock-editor');
const pill = (): Locator => editor().getByTestId('mock-editor-address');

/** What runs in the workspace as one tab reads it, through the tab's own channel. */
async function runningIn(tab: Page): Promise<RunningRow[]> {
  const { mocks } = await invokeTab<{ mocks: RunningRow[] }>(tab, { type: 'listRunningMocks', workspaceId });
  return mocks;
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  server = await startServedServer({ port: SERVER_PORT, label: 'mock-run', mocksPort: MOCKS_PORT });
  // The first write mints the server's workspace.
  await server.callTool('requests_save', {
    request: {
      name: 'mock run: plain',
      method: 'GET',
      url: 'https://api.openheaders.io/users',
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
    },
  });
  const listed = (await server.callTool('workspaces_list', {})) as { workspaces: Array<{ id: string }> };
  expect(listed.workspaces[0]).toBeTruthy();
  workspaceId = listed.workspaces[0].id;

  // John is the server's admin: a server with none draws the setup card, not the sign-in form.
  const john = await server.admin({
    type: 'oh.daemon.users.create',
    displayName: JOHN.name,
    email: JOHN.email,
    password: JOHN.password,
    grants: [{ workspaceId, role: 'owner' }],
  });
  await server.admin({ type: 'oh.daemon.users.setDaemonAdmin', userId: john.userId, allowed: true });
  await server.admin({
    type: 'oh.daemon.users.create',
    displayName: JANE.name,
    email: JANE.email,
    password: JANE.password,
    grants: [{ workspaceId, role: 'editor' }],
  });

  page = await signInOnNewDevice(browser, server.origin, JOHN);
  other = await signInOnNewDevice(browser, server.origin, JANE);
  await showRequestsView(page);
});

test.afterAll(async () => {
  await page?.context().close();
  await other?.context().close();
  if (!server) return;
  await server.stop();
  if (test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test('M1 — a new mock with one route starts on the server: the running mark, Stop, and its address under the door', async () => {
  await page.getByTestId('sidebar-create-mock').filter({ visible: true }).first().click();
  await expect(editor()).toBeVisible();
  await editor().getByTestId('mock-add-route').click();
  await editor().locator('button').filter({ hasText: 'Save' }).click();
  await expect(editor().locator('button').filter({ hasText: 'Saved' })).toBeVisible();

  // At a server a mock has no address until the server gives it one.
  await expect(editor()).not.toContainText(DOOR);
  expect(await runningIn(page)).toEqual([]);

  await editor().getByTestId('mock-start').click();
  await expect(editor().getByTestId('mock-run-refusal')).toHaveCount(0);
  await expect(editor().getByTestId('mock-stop')).toBeVisible();
  await expect(pill().locator('[data-running="true"]')).toHaveCount(1);

  const [row] = await runningIn(page);
  expect(row?.address).toMatch(new RegExp(`^${DOOR}/[a-z0-9-]+-[a-z0-9]{8}$`));
  address = row?.address ?? '';
});

test('M2 — the address answers, and the Log counts the calls with no press', async () => {
  const taken = await fetch(`${address}/`);
  expect(taken.status).toBe(200);

  const missed = await fetch(`${address}/nothing`);
  expect(missed.status).toBe(404);
  expect(await missed.json()).toEqual({ error: 'No route matched', method: 'GET', path: '/nothing' });

  await expect(editor().getByTestId('mock-tab-log').getByTestId('oh-section-count')).toHaveText('2');
});

test('M3 — another member’s tab reads it running, with the owner’s values by name', async () => {
  await expect
    .poll(async () => (await runningIn(other)).map((row) => row.address), { timeout: 10_000 })
    .toEqual([address]);
  expect((await runningIn(other))[0]?.valuesBy).toEqual({ you: false, name: JOHN.name });
  expect((await runningIn(page))[0]?.valuesBy).toEqual({ you: true });
});

test('M4 — Stop: Start is back, the door says no mock runs there, and the other tab reads nothing running', async () => {
  await editor().getByTestId('mock-stop').click();
  await expect(editor().getByTestId('mock-start')).toBeVisible();

  const gone = await fetch(`${address}/`);
  expect(gone.status).toBe(404);
  expect(await runningIn(page)).toEqual([]);
  await expect.poll(() => runningIn(other), { timeout: 10_000 }).toEqual([]);
});

test('M5 — a saved response becomes a route of the mock, and the mock answers with it', async () => {
  test.setTimeout(60_000);
  // Nothing runs at the door now: a call to it gets the door's own 404, a response to save.
  const saved = (await server.callTool('requests_save', {
    request: {
      name: 'Get order',
      method: 'GET',
      url: `${DOOR}/orders/42`,
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
    },
  })) as { request: { uid: string } };
  await openRequest(page, saved.request.uid);
  await page.getByRole('button', { name: /Send$/ }).filter({ visible: true }).click();
  await expect(page.getByTestId('oh-response-status').filter({ visible: true })).toContainText('404');
  await page.getByRole('button', { name: 'More response actions' }).filter({ visible: true }).click();
  await page.getByRole('menuitem', { name: 'Save Response' }).click();

  // The saved response's tab: the pick stands on the workspace's one mock, under the route's line.
  await page.getByTestId('add-to-mock').filter({ visible: true }).click();
  const card = page.getByTestId('add-to-mock-card');
  await expect(card.getByTestId('add-to-mock-route')).toHaveText('GET /orders/42 → 404');
  await card.getByTestId('add-to-mock-confirm').click();
  const said = page.getByTestId('add-to-mock-said');
  await expect(said).toHaveAttribute('data-kind', 'new-route');
  await expect(said).toContainText('GET /orders/42 added to');
  await said.getByTestId('add-to-mock-open').click();

  await expect(editor()).toBeVisible();
  await expect(editor()).toContainText('/orders/42');
  await editor().getByTestId('mock-start').click();
  await expect(editor().getByTestId('mock-stop')).toBeVisible();
  const [row] = await runningIn(page);
  const answered = await fetch(`${row?.address}/orders/42`);
  expect(answered.status).toBe(404);
  expect(await answered.json()).toEqual({ error: 'No mock runs at this address' });

  await editor().getByTestId('mock-stop').click();
  await expect(editor().getByTestId('mock-start')).toBeVisible();
});
