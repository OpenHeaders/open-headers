/**
 * The other changes a server does not accept, in the workbench: a rule's
 * delete, a new request, a request's move and a new workspace, each made
 * with the server's row off and refused when John connects again.
 *
 * John Doe owns the team's workspace and may make workspaces. Each road
 * is walked connected first, and the server takes it. Then, with the
 * row off:
 *
 *   - he deletes a rule and is made a reader meanwhile: connected again
 *     the rule is back in the sidebar, the page says what was not
 *     accepted, and Show opens the delete kept on this device;
 *   - he makes a request and is made a reader meanwhile: connected again
 *     it is off the sidebar and kept on this device;
 *   - he drags a request and is made a reader meanwhile: connected again
 *     it is in its old place and the move is kept as one row, the
 *     request's own; an owner again, Apply again puts it where he
 *     dragged it;
 *   - he makes a workspace and a collection inside it, still allowed to:
 *     connected again the server holds the workspace, the collection
 *     stands, and nothing is told as not accepted;
 *   - he makes a workspace and stands in it, and that right is taken
 *     back meanwhile: connected again one toast says it was kept as his
 *     own copy, and the tab stays in the copy.
 *
 * Requires the extension's `dist/chrome` and the server's build
 * (`pnpm turbo build --filter=@openheaders/daemon`).
 */

import path from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  closeSettings,
  openWorkbench,
  setServerRowConnected,
  signInToServer,
  switchToServerWorkspace,
  type WorkbenchSession,
} from './fixtures/server-sign-in';
import { startTeamServer, type TeamServer } from './fixtures/team-server';
import { TreeRows } from './pages/tree-rows';
import { WorkbenchPage } from './pages/workbench-page';

const EXTENSION_PATH = path.resolve(__dirname, '../../dist/chrome');
// Port etiquette: off every other suite's server port.
const SERVER_PORT = 24239;
const JOHN = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };

const RULES_COLLECTION = 'My Rules';
const REQUESTS_COLLECTION = 'My Requests';
const COLLECTION_MADE_INSIDE = 'New Requests Collection';
const REQUEST_SENT = 'Made while connected';
const REQUEST_HELD = 'Made while off';
const TEAM_WORKSPACE = 'Workspace';
const WORKSPACE_SENT = 'Made connected';
const WORKSPACE_ALLOWED = 'Allowed while off';
const WORKSPACE_HELD = 'Stood in';
const NOT_ACCEPTED = '1 change not accepted';
const KEPT_AS_COPY = 'Workspace kept as your own copy';
// A refusal is told a write at a time, the last a quarter of a second after the first.
const TELLING_SETTLES_MS = 500;

let server: TeamServer;
let session: WorkbenchSession | undefined;
let page: Page;
let workbench: WorkbenchPage;
let rows: TreeRows;
let teamWorkspaceId: string;
let johnId: string;
let standingRequestUid: string;
let madeConnectedUid: string;
const rules = { sentDelete: '', heldDelete: '' };

const sidebarRule = (uid: string): Locator => page.locator(`[data-item-id="rule-${uid}"]`);
const sidebarRequest = (uid: string): Locator => page.locator(`[data-item-id="request-${uid}"]`);
const sidebarRequests = (): Locator => page.locator('[data-item-id^="request-"]');
const deletePrompt = (): Locator => page.getByRole('dialog').filter({ hasText: 'Delete item?' });
const saveDialog = (): Locator => page.getByRole('dialog').filter({ hasText: 'Save to' }).filter({ visible: true });
const toasts = (): Locator => page.locator('.ant-notification-notice');
const toldToast = (): Locator => toasts().filter({ hasText: NOT_ACCEPTED });
const toldShow = (): Locator => page.getByTestId(`not-accepted-told-${teamWorkspaceId}-show`);
const keptRows = (): Locator => page.getByTestId('not-accepted-row');
const keptItem = (key: string): Locator => page.locator(`[data-testid="not-accepted-row"][data-item="${key}"]`);
const switcher = (): Locator => page.getByRole('button', { name: /is editing workspace/ });
const tabEdits = (name: string): RegExp => new RegExp(`is editing workspace: ${name}\\.`);
/** One place's workspaces in the switcher's list, under the place's own header. */
const listedUnder = (place: string): Locator =>
  page.getByTestId('workspace-dropdown-rows').locator('> div').filter({ hasText: place }).getByRole('menuitem');

function workbenchSession(): WorkbenchSession {
  if (!session) throw new Error('the workbench is not open');
  return session;
}

async function createRuleAtServer(name: string): Promise<void> {
  await server.callTool('rules_create', {
    rule: {
      name,
      type: 'header',
      enabled: true,
      published: true,
      conditions: [{ type: 'url-filter', values: ['https://api.openheaders.io/*'] }],
      action: {
        requestHeaders: [{ operation: 'override', headerName: 'X-Team', value: 'one' }],
        responseHeaders: [],
      },
    },
  });
}

/** Whether the server holds the rule. */
async function ruleAtTheServer(uid: string): Promise<boolean> {
  const { rules: held } = (await server.callTool('rules_list', {})) as { rules: Array<{ uid: string }> };
  return held.some((rule) => rule.uid === uid);
}

/** Whether the server holds the request. */
async function requestAtTheServer(uid: string): Promise<boolean> {
  const { requests } = (await server.callTool('requests_list', {})) as { requests: Array<{ uid: string }> };
  return requests.some((request) => request.uid === uid);
}

/** The names of the workspaces the server holds. */
async function workspacesAtTheServer(): Promise<string[]> {
  const { workspaces } = (await server.callTool('workspaces_list', {})) as { workspaces: Array<{ name: string }> };
  return workspaces.map((workspace) => workspace.name);
}

async function grant(role: 'owner' | 'viewer'): Promise<void> {
  await server.admin({ type: 'oh.daemon.users.grant', userId: johnId, workspaceId: teamWorkspaceId, role });
}

async function mayMakeWorkspaces(allowed: boolean): Promise<void> {
  await server.admin({ type: 'oh.daemon.users.setCreateWorkspaces', userId: johnId, allowed });
}

async function turnTheRowOff(): Promise<void> {
  await setServerRowConnected(workbenchSession(), server.lanAddress, false);
}

/** Connected again, the mouse off the corner: a hovered toast never expires, and the one over Show must be the new one. */
async function connectAgain(): Promise<void> {
  await setServerRowConnected(workbenchSession(), server.lanAddress, true);
  await page.mouse.move(0, 0);
}

/** Delete a rule from its sidebar row. */
async function deleteRule(uid: string): Promise<void> {
  await sidebarRule(uid).click();
  await page.keyboard.press('Delete');
  await deletePrompt().getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(deletePrompt()).toHaveCount(0);
  await expect(sidebarRule(uid)).toHaveCount(0);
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
  await saveDialog().getByText(REQUESTS_COLLECTION, { exact: true }).click();
  await saveDialog().getByRole('button', { name: /Save$/ }).click();
  await expect(saveDialog()).toHaveCount(0);

  const row = sidebarRequests().filter({ hasText: name });
  await expect(row).toHaveCount(1);
  return ((await row.getAttribute('data-item-id')) ?? '').replace(/^request-/, '');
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
  await page.getByRole('menuitem', { name: /Manage workspaces$/ }).click();
  await page
    .getByRole('button', { name: /New workspace$/ })
    .filter({ visible: true })
    .click();
  const dialog = page.locator('.ant-modal').filter({ visible: true });
  await dialog.getByLabel('Name').fill(name);
  await dialog
    .locator('button:visible')
    .filter({ hasText: /^Create$/ })
    .click();
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  server = await startTeamServer({ port: SERVER_PORT, label: 'refused-roads' });
  await createRuleAtServer('refused roads: deleted connected');
  await createRuleAtServer('refused roads: deleted while off');
  await createRuleAtServer('refused roads: stays');
  const listed = (await server.callTool('rules_list', {})) as {
    workspaceId: string;
    rules: Array<{ uid: string; name: string }>;
  };
  teamWorkspaceId = listed.workspaceId;
  rules.sentDelete = listed.rules.find((rule) => rule.name === 'refused roads: deleted connected')?.uid ?? '';
  rules.heldDelete = listed.rules.find((rule) => rule.name === 'refused roads: deleted while off')?.uid ?? '';
  const made = (await server.callTool('requests_save', {
    request: {
      name: 'refused roads: stays',
      method: 'GET',
      url: 'https://api.openheaders.io/users',
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
    },
  })) as { request: { uid: string } };
  standingRequestUid = made.request.uid;

  const john = await server.admin({
    type: 'oh.daemon.users.create',
    displayName: JOHN.name,
    email: JOHN.email,
    password: JOHN.password,
    grants: [{ workspaceId: teamWorkspaceId, role: 'owner' }],
  });
  johnId = john.userId ?? '';
  await mayMakeWorkspaces(true);
});

test.afterAll(async () => {
  await session?.context.close();
  if (!server) return;
  await server.stop();
  if (test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test("an owner connected to the server deletes the team's rule, and the server lets it go", async () => {
  session = await openWorkbench(EXTENSION_PATH);
  page = session.page;
  workbench = new WorkbenchPage(page);
  rows = new TreeRows(page);
  await signInToServer(session, server.lanAddress, JOHN);
  await closeSettings(session);
  await switchToServerWorkspace(session);

  const rulesSection = page.getByRole('button', { name: /RULES/ }).filter({ visible: true }).first();
  if ((await rulesSection.getAttribute('aria-expanded')) !== 'true') await rulesSection.click();
  await page.locator('[data-item-id^="col-"]').filter({ hasText: RULES_COLLECTION }).click();

  await deleteRule(rules.sentDelete);
  await expect.poll(() => ruleAtTheServer(rules.sentDelete), { timeout: 10_000 }).toBe(false);
});

test('a rule deleted with the row off, made a reader meanwhile: connected again the rule is back in the sidebar, and Show opens the delete kept in Not accepted', async () => {
  await turnTheRowOff();
  await deleteRule(rules.heldDelete);
  await grant('viewer');

  await connectAgain();

  await expect(toldToast()).toBeVisible({ timeout: 10_000 });
  await expect(sidebarRule(rules.heldDelete)).toBeVisible();
  expect(await ruleAtTheServer(rules.heldDelete)).toBe(true);

  await page.waitForTimeout(TELLING_SETTLES_MS);
  await toldShow().click();
  await expect(toldToast()).toHaveCount(0);
  await expect(page.getByTestId('activity-source-not-accepted-count')).toHaveText('1');
  await expect(keptRows()).toHaveCount(1);
  const kept = keptItem(`rule:${rules.heldDelete}`);
  await expect(kept.getByTestId('not-accepted-chip')).toHaveText('Deleted');
  await expect(kept.getByTestId('not-accepted-discard')).toBeVisible();
  await expect(kept.getByTestId('not-accepted-open')).toHaveCount(0);
  await expect(kept.getByTestId('not-accepted-copy')).toHaveCount(0);
  await expect(kept.getByTestId('not-accepted-apply-again')).toHaveCount(0);
});

test('an owner connected to the server makes a request, and the server holds it', async () => {
  await grant('owner');
  await workbench.showRequestsView();
  await expect(page.getByTestId('sidebar-create-request')).toBeVisible({ timeout: 15_000 });
  await workbench.openRequest(standingRequestUid);

  madeConnectedUid = await makeRequest(REQUEST_SENT);
  await expect.poll(() => requestAtTheServer(madeConnectedUid), { timeout: 10_000 }).toBe(true);
});

test('a request made with the row off, made a reader meanwhile: connected again it is off the sidebar, and Show opens it kept in Not accepted', async () => {
  await turnTheRowOff();
  const uid = await makeRequest(REQUEST_HELD);
  await grant('viewer');

  await connectAgain();

  await expect(toldToast()).toBeVisible({ timeout: 10_000 });
  await expect(sidebarRequest(uid)).toHaveCount(0);
  expect(await requestAtTheServer(uid)).toBe(false);

  await page.waitForTimeout(TELLING_SETTLES_MS);
  await toldShow().click();
  await expect(toldToast()).toHaveCount(0);
  const kept = keptItem(`request:${uid}`);
  await expect(kept).toContainText(REQUEST_HELD);
  await expect(kept.getByTestId('not-accepted-chip')).toHaveText('Created');
  await expect(keptRows().and(page.locator('[data-item^="request-collection:"]'))).toHaveCount(0);
  await expect(kept.getByTestId('not-accepted-copy')).toBeVisible();
  await expect(kept.getByTestId('not-accepted-discard')).toBeVisible();
  await expect(kept.getByTestId('not-accepted-open')).toHaveCount(0);
  await expect(kept.getByTestId('not-accepted-apply-again')).toHaveCount(0);
});

test('a request dragged with the row off, made a reader meanwhile: connected again it is in its old place, Show opens the move kept as one row of its own, and an owner again applies it again', async () => {
  await grant('owner');
  await expect(page.getByTestId('sidebar-create-request')).toBeVisible({ timeout: 15_000 });
  const stays = `request-${standingRequestUid}`;
  const madeConnected = `request-${madeConnectedUid}`;
  const asLeft = [stays, madeConnected];
  const asDragged = [madeConnected, stays];
  await expect.poll(() => rows.orderOf(asLeft)).toEqual(asLeft);

  await turnTheRowOff();
  await rows.drag(rows.row(stays), rows.row(madeConnected), 0.8);
  await expect.poll(() => rows.orderOf(asLeft)).toEqual(asDragged);
  await grant('viewer');

  await connectAgain();

  await expect(toldToast()).toBeVisible({ timeout: 10_000 });
  await expect.poll(() => rows.orderOf(asLeft)).toEqual(asLeft);

  await page.waitForTimeout(TELLING_SETTLES_MS);
  await toldShow().click();
  await expect(toldToast()).toHaveCount(0);
  const kept = keptItem(`request:${standingRequestUid}`);
  await expect(kept.getByTestId('not-accepted-chip')).toHaveText('Edited');
  await expect(keptRows().and(page.locator('[data-item^="request-collection:"]'))).toHaveCount(0);
  await expect(kept.getByTestId('not-accepted-discard')).toBeVisible();
  await expect(kept.getByTestId('not-accepted-open')).toHaveCount(0);
  await expect(kept.getByTestId('not-accepted-copy')).toHaveCount(0);
  await expect(kept.getByTestId('not-accepted-apply-again')).toHaveCount(0);

  await grant('owner');
  await expect(kept.getByTestId('not-accepted-apply-again')).toBeVisible({ timeout: 15_000 });
  await kept.getByTestId('not-accepted-apply-again').click();

  await expect(kept).toHaveCount(0);
  await expect.poll(() => rows.orderOf(asLeft)).toEqual(asDragged);
  await page.waitForTimeout(TELLING_SETTLES_MS);
  await expect(toasts().filter({ hasText: /not accepted/ })).toHaveCount(0);
});

test('an owner who may make workspaces makes one connected, and the server holds it', async () => {
  await grant('owner');
  await expect(page.getByTestId('sidebar-create-request')).toBeVisible({ timeout: 15_000 });

  await makeWorkspace(WORKSPACE_SENT);
  await expect.poll(workspacesAtTheServer, { timeout: 10_000 }).toContain(WORKSPACE_SENT);
});

test('a workspace made with the row off by an owner who may, a collection made inside: connected again the server holds it, the collection stands, and nothing is told as not accepted', async () => {
  await turnTheRowOff();
  await makeWorkspace(WORKSPACE_ALLOWED);
  await toasts().filter({ hasText: WORKSPACE_ALLOWED }).getByRole('button', { name: 'Open workspace' }).click();
  await expect(switcher()).toHaveAccessibleName(tabEdits(WORKSPACE_ALLOWED));

  await workbench.showRequestsSection();
  await page.getByTestId('sidebar-create-request').click();
  await page.getByRole('menuitem', { name: /New Collection/ }).click();
  const madeInside = page.getByText(COLLECTION_MADE_INSIDE, { exact: true });
  await expect(madeInside).toBeVisible();

  await connectAgain();

  await expect.poll(workspacesAtTheServer, { timeout: 10_000 }).toContain(WORKSPACE_ALLOWED);
  await page.waitForTimeout(TELLING_SETTLES_MS);
  await expect(toasts().filter({ hasText: /not accepted/ })).toHaveCount(0);
  await expect(madeInside).toBeVisible();
  await expect(switcher()).toHaveAccessibleName(tabEdits(WORKSPACE_ALLOWED));
});

test('a workspace made with the row off and stood in, that right taken back meanwhile: connected again one toast says it was kept as a copy, and the tab stays in the copy', async () => {
  await turnTheRowOff();
  await makeWorkspace(WORKSPACE_HELD);
  await toasts().filter({ hasText: WORKSPACE_HELD }).getByRole('button', { name: 'Open workspace' }).click();
  await expect(switcher()).toHaveAccessibleName(tabEdits(WORKSPACE_HELD));

  // What is made inside it is refused with it.
  await workbench.showRequestsSection();
  await page.getByTestId('sidebar-create-request').click();
  await page.getByRole('menuitem', { name: /New Collection/ }).click();
  await expect(page.getByText(COLLECTION_MADE_INSIDE, { exact: true })).toBeVisible();
  await mayMakeWorkspaces(false);

  await connectAgain();

  const told = toasts().filter({ hasText: WORKSPACE_HELD });
  await expect(told).toContainText(KEPT_AS_COPY, { timeout: 10_000 });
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
