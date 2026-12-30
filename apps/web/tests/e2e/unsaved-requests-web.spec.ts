/**
 * A request of every kind opened from the tab strip's "+", in the built
 * tab behind a built server: it is the tab's own until its Save. The
 * playground's gRPC probe and its WebSocket echo are the servers.
 *
 *   U1  The "+" lists the six kinds. A gRPC request opens as its tab's
 *       own: the bottom bar says "Scratch Request", the sidebar gains
 *       no row and the workspace no collection.
 *   U2  A request nobody typed in closes with no question.
 *   U3  It is sent before it is saved: the open method list asks the
 *       server and a call comes back `0 OK`, with still no row in the
 *       sidebar. Closing it now asks, and Cancel keeps it.
 *   U4  Save asks where. Saved into the collection, the tab is the same
 *       tab: its row stands in the sidebar, the result still stands,
 *       the server's answer is still kept, and Save reads "Saved".
 *   U5  A WebSocket request connected before it is saved stays
 *       connected through its Save.
 *   U6  After a reload a request not saved yet comes back by its name,
 *       still the tab's own.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. The playground is
 * started here unless its origin already answers.
 */

import { expect, type Locator, type Page, test } from '@playwright/test';
import { ensurePlayground, PLAYGROUND_GRPC_PORT } from './fixtures/playground';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import {
  collapseRightSidebar,
  type InvitedPerson,
  showRequestsView,
  signInOnNewDevice,
  trustWorkspacesJoined,
} from './fixtures/served-tab';

// Port etiquette: off every other suite's server port.
const SERVER_PORT = 25037;
const ADDRESS = `127.0.0.1:${PLAYGROUND_GRPC_PORT}`;
const ECHO = 'ws://127.0.0.1:3000/net/ws-echo';
const COLLECTION = 'My Requests';
const EVERY_KIND = [/HTTP/, /gRPC/, /WebSocket/, /Socket\.IO/, /MQTT/, /GraphQL/];

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };

let server: ServedServer;
let stopPlayground: (() => void) | undefined;
let page: Page;

const visible = (testId: string): Locator => page.getByTestId(testId).filter({ visible: true }).first();
const tab = (name: string): Locator => page.getByRole('tab', { name, exact: true }).filter({ visible: true }).first();
const sidebarRows = (prefix: string): Locator => page.locator(`[data-item-id^="${prefix}"]`);
const stripTabs = (prefix: string): Locator => page.locator(`[data-tab-id^="${prefix}"]`).filter({ visible: true });
const requestPane = (): Locator => visible('grpc-url-input').locator('xpath=ancestor::div[@tabindex="-1"][1]');
const saveDialog = (): Locator => page.getByRole('dialog').filter({ hasText: 'Save to' }).filter({ visible: true });
const closePrompt = (): Locator => page.getByRole('dialog').filter({ hasText: 'Save changes?' });
const saveButton = (): Locator => page.getByRole('button', { name: /Save$/ }).filter({ visible: true }).first();
const savedButton = (): Locator => page.getByRole('button', { name: /Saved$/ }).filter({ visible: true });
const bottomBar = (): Locator => page.getByText('Scratch Request', { exact: true }).filter({ visible: true });

/** The tab strip's "+" on its request kinds; the list of them. */
async function openKinds(): Promise<Locator> {
  await page.locator('.rules-tab-action-create').filter({ visible: true }).first().click();
  await page.getByRole('menuitem', { name: /Create API Request/ }).hover();
  const kinds = page.locator('.ant-dropdown-menu-submenu-popup').filter({ visible: true });
  await expect(kinds.getByRole('menuitem').first()).toBeVisible();
  return kinds;
}

/** A request of the kind from the "+", under the name typed into the field the new tab focuses. */
async function openFromPlus(kind: RegExp, opening: string, name: string): Promise<void> {
  const kinds = await openKinds();
  await kinds.getByRole('menuitem', { name: kind }).first().click();
  const nameField = page.locator('input:focus');
  await expect(nameField).toHaveValue(opening);
  await nameField.fill(name);
  await nameField.press('Enter');
}

async function saveInto(collection: string): Promise<void> {
  await saveButton().click();
  await saveDialog().getByText(collection, { exact: true }).first().click();
  await saveDialog().getByRole('button', { name: /Save$/ }).click();
  await expect(saveDialog()).toHaveCount(0);
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);

test.beforeAll(async ({ browser }) => {
  stopPlayground = await ensurePlayground();
  server = await startServedServer({ port: SERVER_PORT, label: 'unsaved-requests-web' });
  // A first request, so the workspace holds a collection to save into.
  await server.callTool('requests_save', {
    request: {
      name: 'A first request',
      method: 'GET',
      url: 'http://127.0.0.1:9/',
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
    },
  });
  const listed = (await server.callTool('workspaces_list', {})) as { workspaces: Array<{ id: string }> };
  const workspaceId = listed.workspaces[0].id;
  const john = await server.admin({
    type: 'oh.daemon.users.create',
    displayName: JOHN.name,
    email: JOHN.email,
    password: JOHN.password,
    grants: [{ workspaceId, role: 'owner' }],
  });
  await server.admin({ type: 'oh.daemon.users.setDaemonAdmin', userId: john.userId, allowed: true });

  page = await signInOnNewDevice(browser, server.origin, JOHN);
  await page.setViewportSize({ width: 1280, height: 900 });
  await trustWorkspacesJoined(page, [workspaceId]);
  await showRequestsView(page);
  await expect(page.getByText('You now have access to a workspace')).toHaveCount(0, { timeout: 30_000 });
  await collapseRightSidebar(page);
});

test.afterAll(async () => {
  await page?.context().close();
  await server?.stop();
  stopPlayground?.();
});

test('U1 — the "+" lists the six kinds, and a gRPC request opens as its tab’s own with nothing written', async () => {
  await expect(sidebarRows('req-col-')).toHaveCount(1);
  const kinds = await openKinds();
  await expect(kinds.getByRole('menuitem')).toHaveText(EVERY_KIND);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  await openFromPlus(/gRPC/, 'New gRPC Request', 'Get a book');

  await expect(visible('grpc-url-input')).toBeVisible();
  await expect(stripTabs('grpc-request-')).toHaveCount(1);
  await expect(bottomBar()).toHaveCount(1);
  await expect(saveButton()).toBeVisible();
  await expect(sidebarRows('grpc-request-')).toHaveCount(0);
  await expect(sidebarRows('req-col-')).toHaveCount(1);
});

test('U2 — a request nobody typed in closes with no question', async () => {
  await openFromPlus(/MQTT/, 'New MQTT Request', 'New MQTT Request');
  await expect(stripTabs('mqtt-request-')).toHaveCount(1);

  await stripTabs('mqtt-request-').locator('.rules-tab-close').click();

  // A question would hold the tab open.
  await expect(stripTabs('mqtt-request-')).toHaveCount(0);
  await expect(closePrompt()).toHaveCount(0);
});

test('U3 — it is sent before it is saved, and closing it then asks', async () => {
  await stripTabs('grpc-request-').click();
  await visible('grpc-url-input').fill(ADDRESS);
  // The probe speaks plaintext: the lock is turned off.
  await visible('grpc-tls-lock').click();
  await expect(visible('grpc-tls-lock')).toHaveAttribute('data-tls', 'off');

  // The open list asks the server by itself.
  await visible('grpc-method-select').click();
  const getBook = page.locator('.ant-select-item-option').filter({ hasText: 'GetBook' }).filter({ visible: true });
  await expect(getBook.first()).toBeVisible({ timeout: 30_000 });
  await getBook.first().click();
  await page.getByText('Use example message').filter({ visible: true }).first().click();
  await visible('grpc-invoke-button').click();

  await expect(requestPane()).toContainText('0 OK', { timeout: 30_000 });
  await expect(sidebarRows('grpc-request-')).toHaveCount(0);

  await stripTabs('grpc-request-').locator('.rules-tab-close').click();
  await expect(closePrompt()).toContainText('Get a book has unsaved changes.');
  await closePrompt().getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(stripTabs('grpc-request-')).toHaveCount(1);
});

test('U4 — Save asks where, and the saved request goes on in the same tab', async () => {
  const tabId = await stripTabs('grpc-request-').first().getAttribute('data-tab-id');

  await saveInto(COLLECTION);

  // The row is the tab's own request: one uid for both.
  await expect(page.locator(`[data-item-id="${tabId}"]`)).toHaveCount(1, { timeout: 15_000 });
  await expect(stripTabs('grpc-request-')).toHaveCount(1);
  await expect(bottomBar()).toHaveCount(0);
  await expect(savedButton()).toHaveCount(1, { timeout: 15_000 });
  // The editor was not mounted again: the result of the call before the Save still stands.
  await expect(requestPane()).toContainText('0 OK');
  // What the server answered while the request was unsaved is the saved request's.
  await tab('Service definition').click();
  await expect(visible('grpc-definition-stamp')).toContainText(/^Reflected /);
  await expect(visible('grpc-definition-summary')).toContainText('7 methods');
});

test('U5 — a WebSocket request connected before it is saved stays connected through its Save', async () => {
  await openFromPlus(/WebSocket/, 'New WebSocket Request', 'Echo');
  await visible('websocket-url-input').fill(ECHO);
  const connect = visible('websocket-connect-button');
  await connect.click();
  await expect(connect).toHaveText(/Disconnect/, { timeout: 20_000 });
  await expect(sidebarRows('websocket-request-')).toHaveCount(0);

  await saveInto(COLLECTION);

  await expect(sidebarRows('websocket-request-')).toHaveCount(1, { timeout: 15_000 });
  await expect(savedButton()).toHaveCount(1, { timeout: 15_000 });
  await expect(connect).toHaveText(/Disconnect/);
  await connect.click();
  await expect(connect).toHaveText(/Connect$/, { timeout: 20_000 });
});

test('U6 — after a reload a request not saved yet comes back by its name, still the tab’s own', async () => {
  await openFromPlus(/GraphQL/, 'New GraphQL Request', 'Viewer');
  await expect(visible('graphql-url-input')).toBeVisible();
  // The tab session is kept a moment after the last change.
  await page.waitForTimeout(1_200);

  await page.reload();

  await expect(stripTabs('graphql-request-')).toHaveCount(1, { timeout: 30_000 });
  await expect(stripTabs('graphql-request-')).toContainText('Viewer');
  await stripTabs('graphql-request-').click();
  await expect(visible('graphql-url-input')).toBeVisible({ timeout: 15_000 });
  await expect(bottomBar()).toHaveCount(1);
  await showRequestsView(page);
  await expect(sidebarRows('graphql-request-')).toHaveCount(0);
});
