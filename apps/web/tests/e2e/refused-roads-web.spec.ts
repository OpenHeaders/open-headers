/**
 * The other changes a server does not accept, on a served tab: a delete,
 * a new request, a move and a new workspace, each made with the browser
 * offline and refused when it comes back. A spawned headless server
 * serves the built web app; one headless browser profile signs in to it.
 *
 *   D1  An editor online deletes a request, and the server lets it go.
 *   D2  A delete made offline, the editor made a reader meanwhile: back
 *       online the request is in the sidebar again, the page says what
 *       was not accepted, and Show opens the delete kept on this device.
 *   D2b The same with no wire to the server at all, the tab reloaded
 *       while offline: the delete waits in the tab's queue, back online
 *       it is kept as a row of its own, and an editor again, Apply again
 *       has the server let the request go.
 *   N1  An editor online makes a request, and the server holds it.
 *   N2  A request made offline, the editor made a reader meanwhile: back
 *       online it is off the sidebar and kept on this device.
 *   M1  A request dragged offline, the editor made a reader meanwhile:
 *       back online it is in its old place and the move is kept as one
 *       row, the request's own; an editor again, Apply again puts it
 *       where it was dragged.
 *   S1  A person who may make workspaces makes one online, and the
 *       server holds it.
 *   S1b They make one offline and a collection inside it: back online
 *       the server holds the workspace, the collection stands, and
 *       nothing is told as not accepted.
 *   S1c The same with no wire to the server at all, the tab reloaded
 *       while offline: both wait in the tab's queue, and back online the
 *       server holds the workspace and the collection stands.
 *   S2  A workspace made offline, the tab standing in it, that right
 *       taken back meanwhile: back online one toast says it was kept as
 *       the person's own copy, and the tab stays in the copy.
 *   S2b The same with no wire to the server at all, the tab reloaded
 *       while offline: the writes wait in the tab's queue, the telling
 *       is the same, and the copy holds the collection made inside.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. It dials no playground.
 */

import { EXTENSION_WORKSPACE_GLOBAL_SCOPE } from '@openheaders/core/sync';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import {
  dragOnto,
  type InvitedPerson,
  openRequest,
  reloadOffline,
  showRequestsView,
  signInOnNewDevice,
  storedInTab,
  unsentInTab,
} from './fixtures/served-tab';

// Port etiquette: off every other suite's server port.
const SERVER_PORT = 24240;

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };
const JANE: InvitedPerson = { name: 'Jane Doe', email: 'jane.doe@openheaders.io', password: 'jane-first-password' };

const REQUEST_SENT = 'Made while online';
const REQUEST_HELD = 'Made while offline';
const COLLECTION_NAME = 'My Requests';
const COLLECTION_MADE_INSIDE = 'New Requests Collection';
const TEAM_WORKSPACE = 'Workspace';
const WORKSPACE_SENT = 'Made online';
const WORKSPACE_ALLOWED = 'Allowed while offline';
const WORKSPACE_QUEUED = 'Queued while offline';
const WORKSPACE_HELD = 'Stood in';
const WORKSPACE_HELD_QUEUED = 'Queued, then refused';
const NOT_ACCEPTED = '1 change not accepted';
const KEPT_AS_COPY = 'Workspace kept as your own copy';
// A refusal is told a write at a time, the last a quarter of a second after the first.
const TELLING_SETTLES_MS = 500;

let server: ServedServer;
let page: Page;
let workspaceId: string;
let memberId: string;
const saved = { sentDelete: '', heldDelete: '', queuedDelete: '', stays: '' };
let madeOnline: string;

const sidebarRequest = (uid: string): Locator => page.locator(`[data-item-id="request-${uid}"]`);
const sidebarRequests = (): Locator => page.locator('[data-item-id^="request-"]');
const deletePrompt = (): Locator => page.getByRole('dialog').filter({ hasText: 'Delete item?' });
const saveDialog = (): Locator => page.getByRole('dialog').filter({ hasText: 'Save to' }).filter({ visible: true });
const toasts = (): Locator => page.locator('.ant-notification-notice');
const toldToast = (): Locator => toasts().filter({ hasText: NOT_ACCEPTED });
const toldShow = (): Locator => page.getByTestId(`not-accepted-told-${workspaceId}-show`);
const keptRows = (): Locator => page.getByTestId('not-accepted-row');
const keptRequest = (uid: string): Locator =>
  page.locator(`[data-testid="not-accepted-row"][data-item="request:${uid}"]`);
const switcher = (): Locator => page.getByRole('button', { name: /is editing workspace/ });
const tabEdits = (name: string): RegExp => new RegExp(`is editing workspace: ${name}\\.`);
/** One place's workspaces in the switcher's list, under the place's own header. */
const listedUnder = (place: string): Locator =>
  page.getByTestId('workspace-dropdown-rows').locator('> div').filter({ hasText: place }).getByRole('menuitem');

async function saveAtServer(name: string): Promise<string> {
  const made = (await server.callTool('requests_save', {
    request: {
      name,
      method: 'GET',
      url: 'https://api.openheaders.io/users',
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
    },
  })) as { request: { uid: string } };
  return made.request.uid;
}

/** Whether the server holds the request. */
async function heldAtTheServer(uid: string): Promise<boolean> {
  const { requests } = (await server.callTool('requests_list', {})) as { requests: Array<{ uid: string }> };
  return requests.some((request) => request.uid === uid);
}

/** The names of the workspaces the server holds. */
async function workspacesAtTheServer(): Promise<string[]> {
  const { workspaces } = (await server.callTool('workspaces_list', {})) as { workspaces: Array<{ name: string }> };
  return workspaces.map((workspace) => workspace.name);
}

async function grant(role: 'editor' | 'viewer'): Promise<void> {
  await server.admin({ type: 'oh.daemon.users.grant', userId: memberId, workspaceId, role });
}

async function mayMakeWorkspaces(allowed: boolean): Promise<void> {
  await server.admin({ type: 'oh.daemon.users.setCreateWorkspaces', userId: memberId, allowed });
}

/** Whether the tab keeps, as its server's word, that the person may make workspaces: no surface draws it from a kept copy. */
async function tabKeepsTheRightToMakeWorkspaces(): Promise<boolean> {
  const [kept] = (await storedInTab(page, ['oh.backendActs'])) as Array<Record<string, { server: string[] }> | null>;
  return Object.values(kept ?? {}).some((told) => told.server.includes('workspace:create'));
}

/** Back online, the mouse off the corner: a hovered toast never expires, and the one over Show must be the new one. */
async function comeBackOnline(): Promise<void> {
  await page.context().setOffline(false);
  await page.mouse.move(0, 0);
}

/** Delete a request from its sidebar row. */
async function deleteRequest(uid: string): Promise<void> {
  await sidebarRequest(uid).click();
  await page.keyboard.press('Delete');
  await deletePrompt().getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(deletePrompt()).toHaveCount(0);
  await expect(sidebarRequest(uid)).toHaveCount(0);
}

/** The + of the Requests section, an HTTP request, named and saved into the collection; its uid. */
async function makeRequest(name: string): Promise<string> {
  await page.getByTestId('sidebar-create-request').click();
  await page.getByRole('menuitem', { name: /New Request/ }).hover();
  await page.getByRole('menuitem', { name: /HTTP$/ }).first().click();
  // The new tab's name stands in a focused field.
  const nameField = page.locator('input:focus');
  await expect(nameField).toHaveValue('New Request');
  await nameField.fill(name);
  await nameField.press('Enter');

  await page.getByRole('button', { name: /Save$/ }).filter({ visible: true }).first().click();
  await saveDialog().getByText(COLLECTION_NAME, { exact: true }).click();
  await saveDialog().getByRole('button', { name: /Save$/ }).click();
  await expect(saveDialog()).toHaveCount(0);

  const row = sidebarRequests().filter({ hasText: name });
  await expect(row).toHaveCount(1);
  return ((await row.getAttribute('data-item-id')) ?? '').replace(/^request-/, '');
}

/** The requests named, in the sidebar's order. */
async function inSidebarOrder(uids: readonly string[]): Promise<string[]> {
  const ids = await sidebarRequests().evaluateAll((rows) => rows.map((row) => row.getAttribute('data-item-id') ?? ''));
  return ids.map((id) => id.replace(/^request-/, '')).filter((uid) => uids.includes(uid));
}

/** Open the switcher's list by the trigger's left edge — its centre is a badge, whose tooltip swallows the click. */
async function openWorkspaceList(): Promise<void> {
  await page.mouse.move(0, 0);
  await switcher().click({ position: { x: 12, y: 12 } });
  await expect(page.getByTestId('workspace-dropdown-rows')).toBeVisible();
}

/** The list's Manage workspaces, New workspace, named, Create. */
async function makeWorkspace(name: string): Promise<void> {
  await openWorkspaceList();
  await page.getByText('Manage workspaces', { exact: true }).click();
  await page.getByRole('button', { name: 'New workspace' }).click();
  await page.locator('.ant-modal').getByLabel('Name').fill(name);
  await page
    .locator('.ant-modal button:visible')
    .filter({ hasText: /^Create$/ })
    .click();
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(45_000);

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  // The first write mints the server's workspace.
  server = await startServedServer({ port: SERVER_PORT, label: 'refused-roads' });
  saved.sentDelete = await saveAtServer('refused roads: deleted online');
  saved.heldDelete = await saveAtServer('refused roads: deleted offline');
  saved.queuedDelete = await saveAtServer('refused roads: deleted in the queue');
  saved.stays = await saveAtServer('refused roads: stays');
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
  const jane = await server.admin({
    type: 'oh.daemon.users.create',
    displayName: JANE.name,
    email: JANE.email,
    password: JANE.password,
    grants: [{ workspaceId, role: 'editor' }],
  });
  if (jane.userId === undefined) throw new Error('the admission named no user');
  memberId = jane.userId;
  await mayMakeWorkspaces(true);

  page = await signInOnNewDevice(browser, server.origin, JANE);
  await showRequestsView(page);
  await openRequest(page, saved.stays);
});

test.afterAll(async () => {
  await page?.context().close();
  if (!server) return;
  await server.stop();
  if (test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test('D1 — an editor online deletes a request, and the server lets it go', async () => {
  await deleteRequest(saved.sentDelete);
  await expect.poll(() => heldAtTheServer(saved.sentDelete), { timeout: 10_000 }).toBe(false);
});

test('D2 — a delete made offline, made a reader meanwhile: back online the request is in the sidebar again, and Show opens the delete kept in Not accepted', async () => {
  await page.context().setOffline(true);
  await deleteRequest(saved.heldDelete);
  await grant('viewer');

  await comeBackOnline();

  await expect(toldToast()).toBeVisible({ timeout: 15_000 });
  await expect(sidebarRequest(saved.heldDelete)).toBeVisible();
  expect(await heldAtTheServer(saved.heldDelete)).toBe(true);

  await page.waitForTimeout(TELLING_SETTLES_MS);
  await toldShow().click();
  await expect(toldToast()).toHaveCount(0);
  await expect(page.getByTestId('activity-source-not-accepted-count')).toHaveText('1');
  await expect(keptRows()).toHaveCount(1);
  const kept = keptRequest(saved.heldDelete);
  await expect(kept.getByTestId('not-accepted-chip')).toHaveText('Deleted');
  await expect(kept.getByTestId('not-accepted-discard')).toBeVisible();
  await expect(kept.getByTestId('not-accepted-open')).toHaveCount(0);
  await expect(kept.getByTestId('not-accepted-copy')).toHaveCount(0);
  await expect(kept.getByTestId('not-accepted-apply-again')).toHaveCount(0);
});

test('D2b — the same with no wire to the server, the tab reloaded while offline: the delete waits in the tab, back online it is kept as a row of its own, and an editor again applies it again', async () => {
  await grant('editor');
  await expect(page.getByTestId('sidebar-create-request')).toBeVisible({ timeout: 15_000 });

  await reloadOffline(page);
  await showRequestsView(page);
  await deleteRequest(saved.queuedDelete);

  // The delete and its parent's slot, both under the workspace's scope.
  await expect.poll(() => unsentInTab(page)).toEqual([workspaceId, workspaceId]);
  expect(await heldAtTheServer(saved.queuedDelete)).toBe(true);
  await grant('viewer');

  await comeBackOnline();

  await expect(toldToast()).toBeVisible({ timeout: 15_000 });
  await expect(sidebarRequest(saved.queuedDelete)).toBeVisible();
  expect(await heldAtTheServer(saved.queuedDelete)).toBe(true);
  await expect.poll(() => unsentInTab(page), { timeout: 10_000 }).toEqual([]);

  await page.waitForTimeout(TELLING_SETTLES_MS);
  await toldShow().click();
  await expect(toldToast()).toHaveCount(0);
  const kept = keptRequest(saved.queuedDelete);
  await expect(kept.getByTestId('not-accepted-chip')).toHaveText('Deleted');
  await expect(kept.getByTestId('not-accepted-discard')).toBeVisible();
  await expect(kept.getByTestId('not-accepted-open')).toHaveCount(0);
  await expect(kept.getByTestId('not-accepted-copy')).toHaveCount(0);
  await expect(kept.getByTestId('not-accepted-apply-again')).toHaveCount(0);

  await grant('editor');
  await expect(kept.getByTestId('not-accepted-apply-again')).toBeVisible({ timeout: 15_000 });
  await kept.getByTestId('not-accepted-apply-again').click();

  await expect(kept).toHaveCount(0);
  await expect(sidebarRequest(saved.queuedDelete)).toHaveCount(0);
  await expect.poll(() => heldAtTheServer(saved.queuedDelete), { timeout: 10_000 }).toBe(false);
  await page.waitForTimeout(TELLING_SETTLES_MS);
  await expect(toasts().filter({ hasText: /not accepted/ })).toHaveCount(0);
});

test('N1 — an editor online makes a request, and the server holds it', async () => {
  await grant('editor');
  await expect(page.getByTestId('sidebar-create-request')).toBeVisible({ timeout: 15_000 });

  madeOnline = await makeRequest(REQUEST_SENT);
  await expect.poll(() => heldAtTheServer(madeOnline), { timeout: 10_000 }).toBe(true);
});

test('N2 — a request made offline, made a reader meanwhile: back online it is off the sidebar, and Show opens it kept in Not accepted', async () => {
  await page.context().setOffline(true);
  const uid = await makeRequest(REQUEST_HELD);
  await grant('viewer');

  await comeBackOnline();

  await expect(toldToast()).toBeVisible({ timeout: 15_000 });
  await expect(sidebarRequest(uid)).toHaveCount(0);
  expect(await heldAtTheServer(uid)).toBe(false);

  await page.waitForTimeout(TELLING_SETTLES_MS);
  await toldShow().click();
  await expect(toldToast()).toHaveCount(0);
  const kept = keptRequest(uid);
  await expect(kept).toContainText(REQUEST_HELD);
  await expect(kept.getByTestId('not-accepted-chip')).toHaveText('Created');
  await expect(keptRows().and(page.locator('[data-item^="request-collection:"]'))).toHaveCount(0);
  await expect(kept.getByTestId('not-accepted-copy')).toBeVisible();
  await expect(kept.getByTestId('not-accepted-discard')).toBeVisible();
  await expect(kept.getByTestId('not-accepted-open')).toHaveCount(0);
  await expect(kept.getByTestId('not-accepted-apply-again')).toHaveCount(0);
});

test('M1 — a request dragged offline, made a reader meanwhile: back online it is in its old place, Show opens the move kept as one row of its own, and an editor again applies it again', async () => {
  await grant('editor');
  await expect(page.getByTestId('sidebar-create-request')).toBeVisible({ timeout: 15_000 });
  const asLeft = [saved.stays, madeOnline];
  const asDragged = [madeOnline, saved.stays];
  await expect.poll(() => inSidebarOrder(asLeft)).toEqual(asLeft);

  await page.context().setOffline(true);
  await dragOnto(page, sidebarRequest(saved.stays), sidebarRequest(madeOnline), 0.8);
  await expect.poll(() => inSidebarOrder(asLeft)).toEqual(asDragged);
  await grant('viewer');

  await comeBackOnline();

  await expect(toldToast()).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => inSidebarOrder(asLeft)).toEqual(asLeft);

  await page.waitForTimeout(TELLING_SETTLES_MS);
  await toldShow().click();
  await expect(toldToast()).toHaveCount(0);
  const kept = keptRequest(saved.stays);
  await expect(kept.getByTestId('not-accepted-chip')).toHaveText('Edited');
  await expect(keptRows().and(page.locator('[data-item^="request-collection:"]'))).toHaveCount(0);
  await expect(kept.getByTestId('not-accepted-discard')).toBeVisible();
  await expect(kept.getByTestId('not-accepted-open')).toHaveCount(0);
  await expect(kept.getByTestId('not-accepted-copy')).toHaveCount(0);
  await expect(kept.getByTestId('not-accepted-apply-again')).toHaveCount(0);

  await grant('editor');
  await expect(kept.getByTestId('not-accepted-apply-again')).toBeVisible({ timeout: 15_000 });
  await kept.getByTestId('not-accepted-apply-again').click();

  await expect(kept).toHaveCount(0);
  await expect.poll(() => inSidebarOrder(asLeft)).toEqual(asDragged);
  await page.waitForTimeout(TELLING_SETTLES_MS);
  await expect(toasts().filter({ hasText: /not accepted/ })).toHaveCount(0);
});

test('S1 — a person who may make workspaces makes one online, and the server holds it', async () => {
  await grant('editor');
  await expect(page.getByTestId('sidebar-create-request')).toBeVisible({ timeout: 15_000 });

  await makeWorkspace(WORKSPACE_SENT);
  await expect.poll(workspacesAtTheServer, { timeout: 10_000 }).toContain(WORKSPACE_SENT);
});

test('S1b — a workspace made offline by a person who may, a collection made inside: back online the server holds it, the collection stands, and nothing is told as not accepted', async () => {
  await page.context().setOffline(true);
  await makeWorkspace(WORKSPACE_ALLOWED);
  await toasts().filter({ hasText: WORKSPACE_ALLOWED }).getByRole('button', { name: 'Open workspace' }).click();
  await expect(switcher()).toHaveAccessibleName(tabEdits(WORKSPACE_ALLOWED));

  await showRequestsView(page);
  await page.getByTestId('sidebar-create-request').click();
  await page.getByRole('menuitem', { name: /New Collection/ }).click();
  const madeInside = page.getByText(COLLECTION_MADE_INSIDE, { exact: true });
  await expect(madeInside).toBeVisible();

  await comeBackOnline();

  await expect.poll(workspacesAtTheServer, { timeout: 15_000 }).toContain(WORKSPACE_ALLOWED);
  await page.waitForTimeout(TELLING_SETTLES_MS);
  await expect(toasts().filter({ hasText: /not accepted/ })).toHaveCount(0);
  await expect(madeInside).toBeVisible();
  await expect(switcher()).toHaveAccessibleName(tabEdits(WORKSPACE_ALLOWED));
});

test('S1c — the same with no wire to the server, the tab reloaded while offline: both wait in the tab, and back online the server holds the workspace, the collection stands, and nothing is told as not accepted', async () => {
  await reloadOffline(page);
  await makeWorkspace(WORKSPACE_QUEUED);
  await toasts().filter({ hasText: WORKSPACE_QUEUED }).getByRole('button', { name: 'Open workspace' }).click();
  await expect(switcher()).toHaveAccessibleName(tabEdits(WORKSPACE_QUEUED));

  await showRequestsView(page);
  await page.getByTestId('sidebar-create-request').click();
  await page.getByRole('menuitem', { name: /New Collection/ }).click();
  const madeInside = page.getByText(COLLECTION_MADE_INSIDE, { exact: true });
  await expect(madeInside).toBeVisible();

  // The workspace list's write and the new workspace's own, each under its scope.
  await expect.poll(async () => new Set(await unsentInTab(page)).size).toBe(2);
  expect(await unsentInTab(page)).toContain(EXTENSION_WORKSPACE_GLOBAL_SCOPE);
  expect(await workspacesAtTheServer()).not.toContain(WORKSPACE_QUEUED);

  await comeBackOnline();

  await expect.poll(workspacesAtTheServer, { timeout: 15_000 }).toContain(WORKSPACE_QUEUED);
  await expect.poll(() => unsentInTab(page), { timeout: 10_000 }).toEqual([]);
  await page.waitForTimeout(TELLING_SETTLES_MS);
  await expect(toasts().filter({ hasText: /not accepted/ })).toHaveCount(0);
  await expect(madeInside).toBeVisible();
  await expect(switcher()).toHaveAccessibleName(tabEdits(WORKSPACE_QUEUED));
});

test('S2 — a workspace made offline and stood in, that right taken back meanwhile: back online one toast says it was kept as a copy, and the tab stays in the copy', async () => {
  await page.context().setOffline(true);
  await makeWorkspace(WORKSPACE_HELD);
  await toasts().filter({ hasText: WORKSPACE_HELD }).getByRole('button', { name: 'Open workspace' }).click();
  await expect(switcher()).toHaveAccessibleName(tabEdits(WORKSPACE_HELD));

  // What is made inside it is refused with it.
  await showRequestsView(page);
  await page.getByTestId('sidebar-create-request').click();
  await page.getByRole('menuitem', { name: /New Collection/ }).click();
  await expect(page.getByText(COLLECTION_MADE_INSIDE, { exact: true })).toBeVisible();
  await mayMakeWorkspaces(false);

  await comeBackOnline();

  const told = toasts().filter({ hasText: WORKSPACE_HELD });
  await expect(told).toContainText(KEPT_AS_COPY, { timeout: 15_000 });
  await page.waitForTimeout(TELLING_SETTLES_MS);
  await expect(told).toHaveCount(1);
  await expect(told).toContainText(KEPT_AS_COPY);
  await expect(toasts().filter({ hasText: /not accepted/ })).toHaveCount(0);
  await expect(switcher()).toHaveAccessibleName(tabEdits(WORKSPACE_HELD));
  expect(await workspacesAtTheServer()).not.toContain(WORKSPACE_HELD);

  await openWorkspaceList();
  await expect(listedUnder('This browser').filter({ hasText: WORKSPACE_HELD })).toHaveCount(1);
  await expect(listedUnder('· server').filter({ hasText: WORKSPACE_HELD })).toHaveCount(0);
  await expect(listedUnder('· server').filter({ hasText: 'Active' })).toContainText(TEAM_WORKSPACE);
});

test('S2b — the same with no wire to the server, the tab reloaded while offline: the writes wait in the tab, and back online one toast says it was kept as a copy, the tab stays in the copy, and the copy holds the collection', async () => {
  // A new workspace lands at the server only once the tab holds that right again.
  await mayMakeWorkspaces(true);
  await expect.poll(tabKeepsTheRightToMakeWorkspaces, { timeout: 15_000 }).toBe(true);

  await reloadOffline(page);
  await makeWorkspace(WORKSPACE_HELD_QUEUED);
  await toasts().filter({ hasText: WORKSPACE_HELD_QUEUED }).getByRole('button', { name: 'Open workspace' }).click();
  await expect(switcher()).toHaveAccessibleName(tabEdits(WORKSPACE_HELD_QUEUED));

  await showRequestsView(page);
  await page.getByTestId('sidebar-create-request').click();
  await page.getByRole('menuitem', { name: /New Collection/ }).click();
  const madeInside = page.getByText(COLLECTION_MADE_INSIDE, { exact: true });
  await expect(madeInside).toBeVisible();

  // The workspace list's write and the new workspace's own, each under its scope.
  await expect.poll(async () => new Set(await unsentInTab(page)).size).toBe(2);
  expect(await unsentInTab(page)).toContain(EXTENSION_WORKSPACE_GLOBAL_SCOPE);
  expect(await workspacesAtTheServer()).not.toContain(WORKSPACE_HELD_QUEUED);
  await mayMakeWorkspaces(false);

  await comeBackOnline();

  const told = toasts().filter({ hasText: WORKSPACE_HELD_QUEUED });
  await expect(told).toContainText(KEPT_AS_COPY, { timeout: 15_000 });
  await page.waitForTimeout(TELLING_SETTLES_MS);
  await expect(told).toHaveCount(1);
  await expect(told).toContainText(KEPT_AS_COPY);
  await expect(toasts().filter({ hasText: /not accepted/ })).toHaveCount(0);
  await expect(switcher()).toHaveAccessibleName(tabEdits(WORKSPACE_HELD_QUEUED));
  expect(await workspacesAtTheServer()).not.toContain(WORKSPACE_HELD_QUEUED);
  await expect.poll(() => unsentInTab(page), { timeout: 10_000 }).toEqual([]);

  // The copy's Requests section stands closed after the move.
  await showRequestsView(page);
  await expect(madeInside).toBeVisible();

  await openWorkspaceList();
  await expect(listedUnder('This browser').filter({ hasText: WORKSPACE_HELD_QUEUED })).toHaveCount(1);
  await expect(listedUnder('· server').filter({ hasText: WORKSPACE_HELD_QUEUED })).toHaveCount(0);
  await expect(listedUnder('· server').filter({ hasText: 'Active' })).toContainText(TEAM_WORKSPACE);
});
