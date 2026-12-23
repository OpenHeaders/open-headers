/**
 * A team workspace's members and who sees it, from the extension's
 * workbench (the Permissions plan, slice 11's one home).
 *
 * John Doe owns the team's workspace and signs in to its server from
 * the extension. On that workspace Administration's Workspace group
 * lists Members, Access and Roles and permissions, each asked of the
 * workspace's own server:
 *
 *   W1  Members lists who the server holds, John's own line marked
 *       "You" by the server;
 *   W2  he removes Jane Doe, a viewer, and adds her back: each waits,
 *       marked on her line, for the header row's Save, and each list
 *       after it is read again from the server;
 *   W3  on Access he makes the workspace Public, which waits for Save
 *       too with the link's card still on the stored choice, and shares
 *       a copy: the link is on the server's own address, and the server
 *       answers it; he takes it down;
 *   W4  made a viewer at the server, he still reads the list with
 *       nothing that changes it, and Access says the fact with no link.
 *
 * Requires the extension's `dist/chrome` and the server's build
 * (`pnpm turbo build --filter=@openheaders/daemon`).
 */

import path from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  closeSettings,
  openWorkbench,
  signInToServer,
  switchToServerWorkspace,
  type WorkbenchSession,
} from './fixtures/server-sign-in';
import { startTeamServer, type TeamServer } from './fixtures/team-server';

const EXTENSION_PATH = path.resolve(__dirname, '../../dist/chrome');
// Port etiquette: off every other suite's server port.
const SERVER_PORT = 24243;
const JOHN = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };
const JANE = { name: 'Jane Doe', email: 'jane.doe@openheaders.io', password: 'jane-first-password' };
const WORKSPACE_PAGES = [
  ['members', 'Members'],
  ['access', 'Access'],
  ['roles', 'Roles and permissions'],
] as const;

let server: TeamServer;
let session: WorkbenchSession | undefined;
let page: Page;
let teamWorkspaceId: string;
let johnId: string;
let janeId: string;

const workspaceGroup = (): Locator => page.getByTestId('server-admin-panel-group-workspace');
const membersList = (): Locator => page.getByTestId('workspace-members-list');
const memberRow = (userId: string): Locator => page.getByTestId(`workspace-members-row-${userId}`);
const roleBox = (userId: string): Locator => page.getByTestId(`workspace-members-role-${userId}`);
const roleWord = (userId: string): Locator => page.getByTestId(`workspace-members-role-word-${userId}`);
const removals = (): Locator => page.locator('[data-testid^="workspace-members-remove-"]');
/** What the page's draft did to a member's line. */
const draftOf = (userId: string): Locator => memberRow(userId).locator('[data-draft]');
/** A page's Save, in its header row: it reads Saved at rest and Save with work pending. */
const saveOf = (section: 'members' | 'access'): Locator =>
  page
    .getByTestId(`administration-page-${section}`)
    .locator('.rules-editor-header-actions button', { hasText: /^Saved?$/ });
/** What a Save said has gone: it lies over the header row while it stands. */
const theSaveSaid = async (): Promise<void> => {
  await expect(page.getByText('Changes saved.')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('.ant-message-notice')).toHaveCount(0, { timeout: 10_000 });
};
const linkCard = (): Locator => page.getByTestId('workspace-public-share');
const confirmOfTheOpenAsk = (): Locator => page.locator('.ant-popconfirm').filter({ visible: true });

async function createPerson(
  person: { name: string; email: string; password: string },
  role: 'owner' | 'viewer',
): Promise<string> {
  const created = await server.admin({
    type: 'oh.daemon.users.create',
    displayName: person.name,
    email: person.email,
    password: person.password,
    grants: [{ workspaceId: teamWorkspaceId, role }],
  });
  expect(created.ok, created.error).toBe(true);
  return created.userId ?? '';
}

async function openAdministrationPanel(): Promise<void> {
  const strip = page.locator('[data-tool-window="server-admin"]').first();
  if ((await strip.getAttribute('aria-selected')) !== 'true') await strip.click();
  await expect(page.getByTestId('server-admin-panel')).toBeVisible();
}

async function openPage(section: 'members' | 'access'): Promise<void> {
  await workspaceGroup().getByTestId(`server-admin-panel-${section}`).click();
  await expect(page.getByTestId(`administration-page-${section}`)).toBeVisible();
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  server = await startTeamServer({ port: SERVER_PORT, label: 'workspace-members', publicLinks: true });
  const listed = (await server.callTool('rules_list', {})) as { workspaceId: string };
  teamWorkspaceId = listed.workspaceId;
  johnId = await createPerson(JOHN, 'owner');
  janeId = await createPerson(JANE, 'viewer');
});

test.afterAll(async () => {
  await session?.context.close();
  if (!server) return;
  await server.stop();
  if (test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test('W1 — on the team’s workspace the Workspace group lists its three pages, and Members lists who the server holds with the reader’s own line marked', async () => {
  session = await openWorkbench(EXTENSION_PATH);
  page = session.page;
  await signInToServer(session, server.lanAddress, JOHN);
  await closeSettings(session);
  await switchToServerWorkspace(session);
  await openAdministrationPanel();

  await expect(workspaceGroup()).toBeVisible({ timeout: 10_000 });
  for (const [section, name] of WORKSPACE_PAGES) {
    await expect(workspaceGroup().getByTestId(`server-admin-panel-${section}`)).toHaveText(name);
  }
  await expect(workspaceGroup().getByTestId('desktop-app-badge')).toHaveCount(0);

  await openPage('members');
  await expect(memberRow(johnId)).toContainText(JOHN.name, { timeout: 10_000 });
  await expect(memberRow(johnId)).toContainText(JOHN.email);
  await expect(roleWord(johnId)).toHaveText('Owner');
  await expect(memberRow(johnId).getByText('You', { exact: true })).toBeVisible();
  await expect(membersList().getByText('You', { exact: true })).toHaveCount(1);
  await expect(memberRow(janeId)).toContainText(JANE.name);
  await expect(roleBox(janeId)).toContainText('Viewer');
});

test('W2 — an owner removes a person and adds them back: each waits for Save, and each list after it is the server’s own', async () => {
  await expect(saveOf('members')).toHaveText('Saved');
  await expect(saveOf('members')).toBeDisabled();
  await memberRow(janeId).hover();
  await page.getByTestId(`workspace-members-remove-${janeId}`).click();
  // Nothing is written yet: her line stays, marked, with the way to take the removal back.
  await expect(draftOf(janeId)).toHaveAttribute('data-draft', 'removed');
  await expect(memberRow(janeId).getByTestId('oh-setting-unsaved-dot')).toBeVisible();
  await expect(page.getByTestId(`workspace-members-undo-${janeId}`)).toBeVisible();
  await expect(confirmOfTheOpenAsk()).toHaveCount(0);
  await expect(saveOf('members')).toHaveText('Save');

  await saveOf('members').click();
  await expect(memberRow(janeId)).toHaveCount(0, { timeout: 10_000 });
  await expect(memberRow(johnId)).toBeVisible();
  await expect(saveOf('members')).toHaveText('Saved');
  await theSaveSaid();

  await page.getByTestId('workspace-members-add-open').click();
  const dialog = page.getByRole('dialog').filter({ visible: true });
  await dialog.getByTestId('workspace-members-add-person').click();
  await page.locator('.ant-select-item-option').filter({ hasText: JANE.name }).click();
  await dialog.getByTestId('workspace-members-add-role-viewer').click();
  await dialog.getByTestId('workspace-members-add-confirm').click();

  // The dialog leaves her line in the list as the page's draft.
  await expect(dialog).toHaveCount(0);
  await expect(memberRow(janeId)).toContainText(JANE.name);
  await expect(draftOf(janeId)).toHaveAttribute('data-draft', 'added');
  await expect(roleBox(janeId)).toContainText('Viewer');
  await expect(saveOf('members')).toHaveText('Save');

  await saveOf('members').click();
  await expect(draftOf(janeId)).toHaveAttribute('data-draft', 'kept', { timeout: 10_000 });
  await expect(roleBox(janeId)).toContainText('Viewer');
  await expect(memberRow(janeId).getByTestId('oh-setting-unsaved-dot')).toHaveCount(0);
  await expect(saveOf('members')).toHaveText('Saved');
  await theSaveSaid();
});

test('W3 — Access: made Public and shared, the link is on the server’s own address and the server answers it; then it is taken down', async () => {
  await openPage('access');
  await expect(page.locator('[data-testid^="workspace-access-choice-"]')).toHaveCount(3);
  await expect(page.getByTestId('workspace-access-choice-private')).toBeChecked();
  await expect(linkCard()).toContainText('No link');

  // The choice waits for Save: the radio follows the press, and the link's card stays on the stored choice.
  await page.getByTestId('workspace-access-choice-public').click();
  await expect(page.getByTestId('workspace-access-choice-public')).toBeChecked();
  await expect(page.getByTestId('administration-page-access').getByTestId('oh-setting-unsaved-dot')).toHaveCount(1);
  await expect(saveOf('access')).toHaveText('Save');
  await expect(linkCard()).toContainText('No link');

  await saveOf('access').click();
  await expect(linkCard()).toContainText('Not shared yet', { timeout: 10_000 });
  await expect(page.getByTestId('workspace-access-choice-public')).toBeChecked();
  await expect(page.getByTestId('administration-page-access').getByTestId('oh-setting-unsaved-dot')).toHaveCount(0);
  await expect(saveOf('access')).toHaveText('Saved');
  await theSaveSaid();
  await linkCard().getByTestId('public-share-open-review').click();
  const share = page.getByTestId('public-share-confirm');
  await expect(share).toBeEnabled({ timeout: 10_000 });
  await share.click();

  const address = `http://${server.lanAddress}/public/${teamWorkspaceId}`;
  await expect(linkCard().getByTestId('public-share-url')).toHaveText(address, { timeout: 10_000 });
  await expect(linkCard()).toContainText('Shared');
  // The copy itself, which the server answers with or without a web bundle to draw its page.
  const copy = await fetch(`${address}/snapshot.json`);
  expect(copy.status).toBe(200);
  expect(((await copy.json()) as { workspace: { id: string } }).workspace.id).toBe(teamWorkspaceId);

  await linkCard().getByTestId('public-share-stop').click();
  await confirmOfTheOpenAsk().getByRole('button', { name: 'Stop sharing' }).click();
  await expect(linkCard()).toContainText('Not shared yet', { timeout: 10_000 });
  await expect(linkCard().getByTestId('public-share-url')).toHaveCount(0);
  expect((await fetch(`${address}/snapshot.json`)).status).toBe(404);
});

test('W4 — made a viewer at the server: the list is read still with nothing that changes it, and Access says the fact with no link', async () => {
  const granted = await server.admin({
    type: 'oh.daemon.users.grant',
    userId: johnId,
    workspaceId: teamWorkspaceId,
    role: 'viewer',
  });
  expect(granted.ok, granted.error).toBe(true);

  await expect(page.getByTestId('workspace-access-fact')).toContainText('Public', { timeout: 10_000 });
  await expect(page.getByTestId('workspace-access-choices')).toHaveCount(0);
  await expect(linkCard()).toHaveCount(0);

  await openPage('members');
  await expect(roleWord(johnId)).toHaveText('Viewer', { timeout: 10_000 });
  await expect(memberRow(johnId).getByText('You', { exact: true })).toBeVisible();
  await expect(page.getByTestId('administration-page-members')).toContainText(
    'Only a workspace owner can change members.',
  );
  await expect(page.getByTestId('workspace-members-add-open')).toHaveCount(0);
  await expect(removals()).toHaveCount(0);
  await expect(page.locator('[data-testid^="workspace-members-role-"]:not([data-testid*="word"])')).toHaveCount(0);
});
