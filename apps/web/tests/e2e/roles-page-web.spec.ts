/**
 * Settings › Backup and Sync › Roles and permissions, on the web: the
 * page a person reads what each role may do on. A served tab keeps the
 * acts its server said and no role's name, so the page says the person's
 * own role from those acts.
 *
 *   R1 — an editor opens the page from the group's own page: the first
 *        line names the workspace and says Editor, the Editor column is
 *        theirs, a cell says in words what a role does with a thing,
 *        "Anyone with the link" says public links are off (a server starts
 *        with them off), and "On this server" is folded with no column of
 *        theirs.
 *   R2 — made a viewer while the page stands open: the line and the
 *        column follow, with no reload.
 *   R3 — an owner who administers the server: Owner, and under "On this
 *        server" the Administrator column is theirs.
 *   R4 — the "View" switch at the end of the first line: a press shows
 *        every permission as a row, another a card a role, the person's
 *        own marked in each; the choice is kept, and the page opens on it
 *        after a reload.
 *   R5 — the Members window's last line, pressed by an owner from the
 *        workspace list: the window closes and Settings opens on the
 *        page.
 *   R6 — the operator turns public links on and restarts the server: the
 *        page, left open, says what a visitor reads, with no reload.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. It dials no playground.
 */

import { DAEMON_ADMIN_FUNCTIONAL_ROLE, WORKSPACE_CREATE_FUNCTIONAL_ROLE } from '@openheaders/core/identity';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import { type InvitedPerson, signInOnNewDevice, storedInTab } from './fixtures/served-tab';

// Port etiquette: off every other suite's server port.
const SERVER_PORT = 24242;

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };
const JANE: InvitedPerson = { name: 'Jane Doe', email: 'jane.doe@openheaders.io', password: 'jane-first-password' };
const TEAM_WORKSPACE = 'Workspace';
/** Where a tab keeps the person's own settings. */
const OWN_SETTINGS = 'oh.settings.user';
/** Where a tab keeps what its server said of its public links. */
const PUBLIC_COPIES = 'oh.backendPublicCopies';

let server: ServedServer;
let page: Page;
let workspaceId: string;
let memberId: string;

const ownRole = (on: Page): Locator => on.getByTestId('roles-own-role');
const workspaceRoles = (on: Page): Locator => on.getByTestId('roles-summary-workspace');
const serverRoles = (on: Page): Locator => on.getByTestId('roles-summary-server');
const columnsOfMine = (table: Locator): Locator => table.locator('[role="columnheader"][data-mine]');
const viewSwitch = (on: Page): Locator => on.getByTestId('roles-view');
const everyPermission = (on: Page): Locator => on.getByTestId('roles-permissions-workspace');
const byRole = (on: Page): Locator => on.getByTestId('roles-by-role-workspace');
const cell = (table: Locator, thing: string, column: string): Locator =>
  table.locator(`[data-thing="${thing}"] [data-column="${column}"]`);

/** Settings, then the group's own page, then the page's link on it. */
async function openRolesPage(on: Page): Promise<void> {
  await on.getByRole('button', { name: 'Settings menu' }).click();
  await on.getByRole('button', { name: 'Settings…' }).click();
  await on.locator('.settings-category-nav').getByText('Backup and Sync', { exact: true }).click();
  const shell = on.locator('.settings-shell');
  await shell.getByRole('button', { name: 'Roles and permissions', exact: true }).click();
  await expect(shell.locator('h2').first()).toContainText('Roles and permissions');
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  server = await startServedServer({ port: SERVER_PORT, label: 'roles-page-web' });
  const listed = (await server.callTool('workspaces_list', {})) as { workspaces: Array<{ id: string }> };
  workspaceId = listed.workspaces[0].id;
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
  memberId = String(jane.userId);
  page = await signInOnNewDevice(browser, server.origin, JANE);
});

test.afterAll(async () => {
  await server?.stop();
});

test('R1 — an editor opens the page: their role is said from the acts the server told, and the table says each role in words', async () => {
  await openRolesPage(page);

  await expect(ownRole(page)).toHaveText(`Your role in "${TEAM_WORKSPACE}":Editor`);
  const table = workspaceRoles(page);
  await expect(columnsOfMine(table)).toHaveCount(1);
  await expect(columnsOfMine(table)).toHaveAttribute('data-column', 'editor');
  await expect(columnsOfMine(table)).toHaveText('EditorYou');
  await expect(cell(table, 'request', 'viewer')).toHaveText('See');
  await expect(cell(table, 'request', 'editor')).toHaveText('See, create, edit, delete, send');
  await expect(cell(table, 'workspace', 'owner')).toHaveText(
    'See everything in it, rename, recolor, move, delete, change who sees it, publish a link',
  );
  await expect(cell(table, 'workspace', 'link')).toHaveText('Public links are off on this server');
  await expect(table.locator('[role="row"][data-thing]')).toHaveCount(15);

  await expect(serverRoles(page)).toHaveCount(0);
  await page.getByRole('button', { name: /On this server$/ }).click();
  await expect(cell(serverRoles(page), 'user', DAEMON_ADMIN_FUNCTIONAL_ROLE)).toHaveText(
    'See, add, change, deactivate',
  );
  await expect(cell(serverRoles(page), 'workspace', WORKSPACE_CREATE_FUNCTIONAL_ROLE)).toHaveText('Create');
  await expect(columnsOfMine(serverRoles(page))).toHaveCount(0);
});

test('R2 — made a viewer while the page stands open: the line and the column follow, with no reload', async () => {
  await server.admin({ type: 'oh.daemon.users.grant', userId: memberId, workspaceId, role: 'viewer' });

  await expect(ownRole(page)).toHaveText(`Your role in "${TEAM_WORKSPACE}":Viewer`);
  await expect(columnsOfMine(workspaceRoles(page))).toHaveAttribute('data-column', 'viewer');
  await expect(columnsOfMine(workspaceRoles(page))).toHaveCount(1);
});

test('R3 — an owner who administers the server: Owner, and the Administrator column of "On this server" is theirs', async ({
  browser,
}) => {
  const owners = await signInOnNewDevice(browser, server.origin, JOHN);
  await openRolesPage(owners);

  await expect(ownRole(owners)).toHaveText(`Your role in "${TEAM_WORKSPACE}":Owner`);
  await expect(columnsOfMine(workspaceRoles(owners))).toHaveAttribute('data-column', 'owner');
  await owners.getByRole('button', { name: /On this server$/ }).click();
  await expect(columnsOfMine(serverRoles(owners))).toHaveCount(1);
  await expect(columnsOfMine(serverRoles(owners))).toHaveAttribute('data-column', DAEMON_ADMIN_FUNCTIONAL_ROLE);
  await owners.context().close();
});

test('R4 — the "View" switch: every permission as a row, a card a role, and the choice kept across a reload', async () => {
  await expect(viewSwitch(page)).toHaveText('ViewSummaryEvery permissionBy role');
  await expect(viewSwitch(page)).toHaveAttribute('data-view', 'summary');
  const line = await ownRole(page).locator('span').first().boundingBox();
  const choice = await viewSwitch(page).boundingBox();
  if (line === null || choice === null) throw new Error('the first line or its switch has no box');
  expect(Math.abs(line.y + line.height / 2 - (choice.y + choice.height / 2))).toBeLessThan(6);
  expect(choice.x).toBeGreaterThan(line.x + line.width);

  await viewSwitch(page).getByText('Every permission', { exact: true }).click();
  await expect(workspaceRoles(page)).toHaveCount(0);
  const table = everyPermission(page);
  await expect(table.locator('[role="row"][data-act]')).toHaveCount(51);
  await expect(columnsOfMine(table)).toHaveAttribute('data-column', 'viewer');
  const send = table.locator('[role="row"][data-act="request:run"]');
  await expect(send.getByRole('rowheader')).toHaveText('Send');
  await expect(send.locator('[data-column="viewer"]')).toHaveText('–');
  await expect(send.locator('[data-column="editor"]').getByLabel('Yes')).toBeVisible();

  await viewSwitch(page).getByText('By role', { exact: true }).click();
  await expect(everyPermission(page)).toHaveCount(0);
  await expect(byRole(page).locator('[data-role]')).toHaveCount(4);
  await expect(byRole(page).locator('[data-mine]')).toHaveAttribute('data-role', 'viewer');
  await expect(byRole(page).locator('[data-role="editor"] [data-builds-on]')).toHaveText(
    'Everything a Viewer may, and:',
  );
  await expect(byRole(page).locator('[data-role="owner"] [data-thing="member"]')).toHaveText(
    'MembersAdd, change, remove',
  );

  // The settings store writes a moment after a change: the choice is in the tab's storage before the reload.
  await expect
    .poll(async () => {
      const [settings] = (await storedInTab(page, [OWN_SETTINGS])) as Array<Record<string, unknown> | null>;
      return settings?.['roles.view'] ?? null;
    })
    .toBe('byRole');
  await page.reload();
  await openRolesPage(page);
  await expect(viewSwitch(page)).toHaveAttribute('data-view', 'byRole');
  await expect(byRole(page).locator('[data-mine]')).toHaveAttribute('data-role', 'viewer');
  await expect(workspaceRoles(page)).toHaveCount(0);
});

test("R5 — the Members window's last line: a press closes the window and Settings opens on the page", async ({
  browser,
}) => {
  const owners = await signInOnNewDevice(browser, server.origin, JOHN);
  // The switcher's list by the trigger's left edge: its centre is a badge, whose tooltip swallows the click.
  await owners.mouse.move(0, 0);
  await owners.getByRole('button', { name: /is editing workspace/ }).click({ position: { x: 12, y: 12 } });
  await owners.getByText('Manage workspaces', { exact: true }).click();
  await owners.getByTestId(`workspace-members-open-${workspaceId}`).click();

  const members = owners.getByRole('dialog', { name: `Members of "${TEAM_WORKSPACE}"` });
  const line = members.getByTestId('workspace-members-roles');
  await expect(line).toHaveText('What each role may do: Roles and permissions');
  // Both boxes in one read: the window zooms in as it opens, and two reads can fall in two frames of it.
  const drawn = await members.evaluate((dialog) => {
    const rows = dialog.querySelectorAll('[data-testid^="workspace-members-row-"]');
    const lastMember = rows[rows.length - 1];
    const rolesLine = dialog.querySelector('[data-testid="workspace-members-roles"]');
    if (!lastMember || !rolesLine) throw new Error('the last member or the last line is not drawn');
    return {
      lastMemberBottom: lastMember.getBoundingClientRect().bottom,
      lineTop: rolesLine.getBoundingClientRect().top,
    };
  });
  expect(drawn.lineTop).toBeGreaterThan(drawn.lastMemberBottom);

  await line.getByRole('button', { name: 'Roles and permissions', exact: true }).click();
  await expect(members).toBeHidden();
  await expect(owners.locator('.settings-shell h2').first()).toContainText('Roles and permissions');
  await expect(ownRole(owners)).toHaveText(`Your role in "${TEAM_WORKSPACE}":Owner`);
  await owners.context().close();
});

test('R6 — the operator turns public links on and restarts: the page, left open, says what a visitor reads', async () => {
  const link = byRole(page).locator('[data-role="link"]');
  await expect(link).toHaveText('Anyone with the linkPublic links are off on this server');

  await server.restartWithPublicLinks(true);

  await expect(link).toHaveText('Anyone with the linkReads the published copy', { timeout: 20_000 });
  const [kept] = (await storedInTab(page, [PUBLIC_COPIES])) as Array<Record<string, boolean> | null>;
  expect(Object.values(kept ?? {})).toEqual([true]);
});
