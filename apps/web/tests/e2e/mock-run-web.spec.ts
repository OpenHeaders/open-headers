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
 *   M6  a spec's operations become routes: a spec made by the page and
 *       saved, "Add to Mock" on its tab — a row of the header's menu where
 *       the header has no room for a button beside the spec's name, a button
 *       of its own in a wider window — with a row a route: each answer
 *       named, a body made from a schema said, an operation with no status
 *       left out with the reason; the mock, started, answers with the spec's
 *       example, with the body made from the schema and with no body; a
 *       second press finds every route already there and adds none.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. It dials no playground.
 */

import { expect, type Locator, type Page, test } from '@playwright/test';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import {
  type InvitedPerson,
  invokeTab,
  openRequest,
  replaceEditorText,
  showRequestsView,
  signInOnNewDevice,
} from './fixtures/served-tab';

// Port etiquette: off every other suite's ports (ledger through 24337).
const SERVER_PORT = 24437;
const MOCKS_PORT = 24438;
const DOOR = `http://127.0.0.1:${MOCKS_PORT}`;

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };
const JANE: InvitedPerson = { name: 'Jane Doe', email: 'jane.doe@openheaders.io', password: 'jane-first-password' };

/** A spec on one line, as the editor takes one insert: an example, a schema alone, no body, and no status. */
const ORDERS_API = JSON.stringify({
  openapi: '3.1.0',
  info: { title: 'Orders API', version: '1.0.0' },
  paths: {
    '/orders': {
      post: {
        responses: {
          201: {
            description: 'Created',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { id: { type: 'integer' }, status: { type: 'string', enum: ['open', 'shipped'] } },
                },
              },
            },
          },
        },
      },
    },
    '/orders/{id}': {
      get: {
        responses: {
          200: { description: 'OK', content: { 'application/json': { example: { id: 42, status: 'open' } } } },
        },
      },
      delete: { responses: { 204: { description: 'Deleted' } } },
    },
    '/health': { get: { responses: { default: { description: 'Any answer' } } } },
  },
});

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

test('M6 — a spec’s operations become routes of the mock, the mock answers with them, and a second press adds none', async () => {
  test.setTimeout(90_000);
  // A fresh profile has Specs folded.
  const specsHeader = page.getByRole('button', { name: /SPECS/ }).filter({ visible: true }).first();
  if ((await specsHeader.getAttribute('aria-expanded')) !== 'true') await specsHeader.click();
  await page.getByTestId('sidebar-create-spec').filter({ visible: true }).first().click();
  await page
    .locator('.ant-dropdown')
    .filter({ visible: true })
    .getByRole('menuitem', { name: /OpenAPI 3\.1/ })
    .first()
    .click();
  // The create gesture's rename arrives focused with the default label selected.
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const el = document.activeElement;
        return el instanceof HTMLInputElement ? el.value : '';
      }),
    )
    .toMatch(/^New Specification/);
  await page.keyboard.type('Orders API');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('spec-header-name').filter({ visible: true }).first()).toHaveText('Orders API');
  await replaceEditorText(page, ORDERS_API);
  await page
    .locator('button')
    .filter({ hasText: /^Save$/ })
    .filter({ visible: true })
    .first()
    .click();
  await expect(
    page
      .locator('button')
      .filter({ hasText: /^Saved$/ })
      .filter({ visible: true })
      .first(),
  ).toBeVisible();

  // In the suite's window the header has no room for a button beside the spec's name: the name stands whole
  // and the press is the first row of the header's menu.
  const press = page.getByTestId('spec-add-to-mock');
  await expect(page.getByTestId('spec-header-name').filter({ visible: true }).first()).toHaveText('Orders API');
  await expect(press).toHaveCount(0);
  await page
    .locator('.rules-editor-header-actions')
    .filter({ visible: true })
    .last()
    .getByRole('button', { name: 'More actions', exact: true })
    .click();
  await expect(page.locator('.ant-dropdown').filter({ visible: true }).getByRole('menuitem').first()).toHaveText(
    'Add to Mock…',
  );
  await page.getByTestId('spec-add-to-mock-menu').click();

  // The window: the workspace's one mock, a row a route in the spec's order, what each row says at its end.
  const rows = page.getByTestId('add-spec-to-mock-row');
  await expect(rows).toHaveText([
    /^POST\/orders201 Created \(from schema\)$/,
    /^GET\/orders\/:id200 OK$/,
    /^DEL\/orders\/:id204 Deleted$/,
    /^GET\/healthleft out: no status number$/,
  ]);
  await expect(page.getByTestId('add-spec-to-mock-counts')).toHaveText('3 routes · 3 answers');
  await page.getByTestId('add-spec-to-mock-confirm').click();
  const said = page.getByTestId('add-spec-to-mock-said');
  await expect(said).toContainText(/Added to .+: 3 routes\./);
  await expect(said).toContainText('Bodies made from a schema: 1.');
  await said.getByTestId('add-spec-to-mock-open').click();

  // The mock's tab, at the first route added; started, its address answers as the spec says.
  await expect(editor()).toBeVisible();
  await expect(editor()).toContainText('/orders/:id');
  await editor().getByTestId('mock-start').click();
  await expect(editor().getByTestId('mock-stop')).toBeVisible();
  const [row] = await runningIn(page);
  // M5's route holds /orders/42 itself: another order lands on the spec's.
  const example = await fetch(`${row?.address}/orders/7`);
  expect([example.status, example.headers.get('content-type')]).toEqual([200, 'application/json']);
  expect(await example.json()).toEqual({ id: 42, status: 'open' });
  const made = await fetch(`${row?.address}/orders`, { method: 'POST' });
  expect(made.status).toBe(201);
  expect(await made.json()).toEqual({ id: 0, status: 'open' });
  const deleted = await fetch(`${row?.address}/orders/7`, { method: 'DELETE' });
  expect([deleted.status, await deleted.text()]).toEqual([204, '']);
  await editor().getByTestId('mock-stop').click();
  await expect(editor().getByTestId('mock-start')).toBeVisible();

  // A second press, in a wider window: the button is drawn, after "Generate Collection", and the name is whole.
  // The mock holds every route the spec makes, so each is left as it stands and nothing is added.
  await page
    .locator('[data-item-id^="spec-"]')
    .filter({ hasText: 'Orders API' })
    .filter({ visible: true })
    .first()
    .click();
  await page.setViewportSize({ width: 1512, height: 900 });
  await expect(press).toBeVisible();
  await expect(page.getByTestId('spec-header-name').filter({ visible: true }).first()).toHaveText('Orders API');
  await press.click();
  await expect(rows).toHaveText([
    /^POST\/ordersalready in .+$/,
    /^GET\/orders\/:idalready in .+$/,
    /^DEL\/orders\/:idalready in .+$/,
    /^GET\/healthleft out: no status number$/,
  ]);
  await expect(page.getByTestId('add-spec-to-mock-confirm')).toBeDisabled();
});
