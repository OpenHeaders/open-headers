/**
 * What an administrator reads of a server's mocks, on the browser tab
 * the server serves. A spawned headless server serves the built web app;
 * two headless browser profiles sign in to it — a member who runs a mock,
 * and the server's administrator.
 *
 *   A1  a member's mock starts on the server and takes two calls; her
 *       own Administration has no Mocks page.
 *   A2  the administrator's Administration › Mocks lists it on one line:
 *       its workspace, its whole address, whose values it answers with,
 *       its calls — and nothing opens.
 *   A3  Administration › Server shows the address the server's mocks
 *       answer under, read-only, with the still of "Run mock on".
 *   A4  Stop, behind its confirm: the line leaves the list, the door
 *       answers that no mock runs there, and the member's tab reads
 *       Start again with no press.
 *   A5  the member starts it again and the administrator leaves the
 *       workspace: the server still lists the mock to them, and no
 *       longer says its address.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. It dials no playground.
 */

import { expect, type Locator, type Page, test } from '@playwright/test';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import { type InvitedPerson, invokeTab, showRequestsView, signInOnNewDevice } from './fixtures/served-tab';

// Port etiquette: off every other suite's ports (ledger through 24539).
const SERVER_PORT = 24637;
const MOCKS_PORT = 24638;
const DOOR = `http://127.0.0.1:${MOCKS_PORT}`;

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };
const JANE: InvitedPerson = { name: 'Jane Doe', email: 'jane.doe@openheaders.io', password: 'jane-first-password' };

interface ListedMock {
  workspaceId: string;
  mockUid: string;
  name: string;
  address?: string;
  valuesBy?: { userId: string; you: boolean };
  calls: number;
}

let server: ServedServer;
/** The administrator's tab. */
let admin: Page;
/** The member's tab. */
let member: Page;
let workspaceId: string;
let johnId: string;
let janeId: string;
let address: string;

const editor = (): Locator => member.getByTestId('mock-editor');
const lines = (): Locator => admin.locator('[data-testid^="server-admin-mock-row-"]');

/** Administration, then a page of its Organization group. */
async function openOrganizationPage(on: Page, section: 'mocks' | 'server'): Promise<void> {
  const strip = on.locator('[data-tool-window="server-admin"]').first();
  if ((await strip.getAttribute('aria-selected')) !== 'true') await strip.click();
  await on.click(`[data-testid=server-admin-panel-group-organization] [data-testid=server-admin-panel-${section}]`);
  await expect(on.getByTestId(`server-admin-${section}`)).toBeVisible();
}

/** The server's mocks as it says them to the person signed in on a tab. */
async function saidTo(tab: Page): Promise<{ address: string | null; stated: boolean; mocks: ListedMock[] }> {
  return invokeTab(tab, { type: 'oh.daemon.mocks.list' });
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  server = await startServedServer({ port: SERVER_PORT, label: 'mock-admin', mocksPort: MOCKS_PORT });
  // The first write mints the server's workspace.
  await server.callTool('requests_save', {
    request: {
      name: 'mock admin: plain',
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

  // John administers the server and is, for now, a member of its workspace.
  const john = await server.admin({
    type: 'oh.daemon.users.create',
    displayName: JOHN.name,
    email: JOHN.email,
    password: JOHN.password,
    grants: [{ workspaceId, role: 'editor' }],
  });
  johnId = String(john.userId);
  await server.admin({ type: 'oh.daemon.users.setDaemonAdmin', userId: johnId, allowed: true });
  const jane = await server.admin({
    type: 'oh.daemon.users.create',
    displayName: JANE.name,
    email: JANE.email,
    password: JANE.password,
    grants: [{ workspaceId, role: 'owner' }],
  });
  janeId = String(jane.userId);

  admin = await signInOnNewDevice(browser, server.origin, JOHN);
  member = await signInOnNewDevice(browser, server.origin, JANE);
  await showRequestsView(member);
});

test.afterAll(async () => {
  await admin?.context().close();
  await member?.context().close();
  if (!server) return;
  await server.stop();
  if (test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test('A1 — a member’s mock starts on the server and takes two calls; her Administration has no Mocks page', async () => {
  await member.getByTestId('sidebar-create-mock').filter({ visible: true }).first().click();
  await expect(editor()).toBeVisible();
  await editor().getByTestId('mock-add-route').click();
  await editor().locator('button').filter({ hasText: 'Save' }).click();
  await expect(editor().locator('button').filter({ hasText: 'Saved' })).toBeVisible();
  await editor().getByTestId('mock-start').click();
  await expect(editor().getByTestId('mock-stop')).toBeVisible();

  const { mocks } = await invokeTab<{ mocks: Array<{ address?: string }> }>(member, {
    type: 'listRunningMocks',
    workspaceId,
  });
  address = mocks[0]?.address ?? '';
  expect(address).toMatch(new RegExp(`^${DOOR}/[a-z0-9-]+-[a-z0-9]{8}$`));
  expect((await fetch(`${address}/`)).status).toBe(200);
  expect((await fetch(`${address}/nothing`)).status).toBe(404);

  // She administers nothing: the plane refuses her, and her nav holds no Organization group.
  await expect(saidTo(member)).rejects.toThrow();
  const strip = member.locator('[data-tool-window="server-admin"]').first();
  if ((await strip.getAttribute('aria-selected')) !== 'true') await strip.click();
  await expect(member.getByTestId('server-admin-panel-group-workspace')).toBeVisible();
  await expect(member.getByTestId('server-admin-panel-group-organization')).toHaveCount(0);
  await showRequestsView(member);
});

test('A2 — the administrator’s Mocks page lists it on one line: workspace, whole address, whose values, calls', async () => {
  await openOrganizationPage(admin, 'mocks');
  await expect(lines()).toHaveCount(1);
  await expect(admin.getByTestId('administration-page-count')).toHaveText('1');

  const cells = lines().first().getByRole('cell');
  await expect(cells.nth(2)).toHaveText(address);
  await expect(cells.nth(3)).toContainText(JANE.name);
  await expect(cells.nth(5)).toHaveText('2');
  expect((await cells.nth(0).innerText()).trim()).not.toBe('');
  expect((await cells.nth(1).innerText()).trim()).not.toBe('');

  // Nothing opens: a press on the line leaves it one line.
  await lines().first().click();
  expect(await lines().first().getAttribute('aria-expanded')).toBeNull();
  await expect(lines()).toHaveCount(1);

  const [row] = (await saidTo(admin)).mocks;
  expect(row).toMatchObject({ workspaceId, address, valuesBy: { userId: janeId, you: false }, calls: 2 });
});

test('A3 — the Server page shows the address for mocks, read-only, with the still of "Run mock on"', async () => {
  await openOrganizationPage(admin, 'server');
  const card = admin.getByTestId('server-admin-mocks-address');
  await expect(card).toBeVisible();
  // The rig states a port and no address: a server that answers this computer alone works its address out.
  await expect(card).toHaveAttribute('data-state', 'worked-out');
  await expect(card.getByTestId('server-admin-mocks-address-value')).toHaveText(DOOR);
  await expect(card.locator('input:not([type=radio])')).toHaveCount(0);
  const picture = card.getByTestId('server-admin-mocks-address-picture');
  await expect(picture).toContainText('Run mock on');
  await expect(picture.locator('[data-testid=execution-place-option][data-role=workspace-server]')).toHaveAttribute(
    'data-available',
    'true',
  );
  // The requests card's still, on the same page, keeps its own pick.
  const requests = admin.getByTestId('server-admin-requests-picture');
  await expect(requests.locator('input[type=radio]:checked')).toHaveCount(1);
  await expect(picture.locator('input[type=radio]:checked')).toHaveCount(1);
  expect(await saidTo(admin)).toMatchObject({ address: DOOR, stated: false });
});

test('A4 — Stop, behind its confirm: the line leaves, the door says no mock runs there, the member’s tab reads Start again', async () => {
  await openOrganizationPage(admin, 'mocks');
  await expect(lines()).toHaveCount(1);
  await lines().first().hover();
  await lines().first().locator('[data-testid^="server-admin-mock-stop-"]').click();
  const confirm = admin.locator('.ant-popconfirm').filter({ hasText: 'Stop this mock?' });
  await expect(confirm).toContainText('Its address stops answering until a member of');
  // Asked, not done.
  expect((await fetch(`${address}/`)).status).toBe(200);
  await confirm.getByRole('button', { name: 'Stop' }).click();

  await expect(lines()).toHaveCount(0);
  await expect(admin.getByTestId('server-admin-empty-list')).toContainText('No mock is running');
  expect((await fetch(`${address}/`)).status).toBe(404);
  // Told by the server, with no press on her tab.
  await expect(editor().getByTestId('mock-start')).toBeVisible({ timeout: 10_000 });
});

test('A5 — started again, with the administrator no longer a member: still listed to them, its address no longer said', async () => {
  await editor().getByTestId('mock-start').click();
  await expect(editor().getByTestId('mock-stop')).toBeVisible();
  // The list follows the server: the line is back with no press on the administrator's tab.
  await expect(lines()).toHaveCount(1, { timeout: 10_000 });
  await expect(lines().first().getByRole('cell').nth(2)).toHaveText(address);

  await server.admin({ type: 'oh.daemon.users.revokeGrant', userId: johnId, workspaceId });
  const [row] = (await saidTo(admin)).mocks;
  expect(row).toMatchObject({ workspaceId, valuesBy: { userId: janeId, you: false } });
  expect(row?.address).toBeUndefined();
});
