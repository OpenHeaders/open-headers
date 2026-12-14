/**
 * Settings › Backup and Sync › Roles and permissions, on the web: the
 * page a person reads what each role may do on. A served tab keeps the
 * acts its server said and no role's name, so the page says the person's
 * own role from those acts.
 *
 *   R1 — an editor opens the page from the group's own page: the first
 *        line names the workspace and says Editor, the Editor column is
 *        theirs, a cell says in words what a role does with a thing, and
 *        "On this server" is folded with no column of theirs.
 *   R2 — made a viewer while the page stands open: the line and the
 *        column follow, with no reload.
 *   R3 — an owner who administers the server: Owner, and under "On this
 *        server" the Administrator column is theirs.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. It dials no playground.
 */

import { DAEMON_ADMIN_FUNCTIONAL_ROLE, WORKSPACE_CREATE_FUNCTIONAL_ROLE } from '@openheaders/core/identity';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import { type InvitedPerson, signInOnNewDevice } from './fixtures/served-tab';

// Port etiquette: off every other suite's server port.
const SERVER_PORT = 24242;

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };
const JANE: InvitedPerson = { name: 'Jane Doe', email: 'jane.doe@openheaders.io', password: 'jane-first-password' };
const TEAM_WORKSPACE = 'Workspace';

let server: ServedServer;
let page: Page;
let workspaceId: string;
let memberId: string;

const ownRole = (on: Page): Locator => on.getByTestId('roles-own-role');
const workspaceRoles = (on: Page): Locator => on.getByTestId('roles-summary-workspace');
const serverRoles = (on: Page): Locator => on.getByTestId('roles-summary-server');
const columnsOfMine = (table: Locator): Locator => table.locator('[role="columnheader"][data-mine]');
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
  await expect(cell(table, 'workspace', 'link')).toHaveText('Reads the published copy');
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
