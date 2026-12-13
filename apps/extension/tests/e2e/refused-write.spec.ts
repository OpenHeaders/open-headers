/**
 * A change the server does not accept, in the workbench.
 *
 * John Doe owns the team's workspace. With the server's row off he
 * renames a rule: the rename is this device's alone. Made a reader at the
 * server meanwhile, he connects again — the rename is undone, the page
 * says one change was not accepted, and Show opens Activity on that
 * change, kept on this device with its Open, Copy and Discard. A reader
 * is offered no Apply again.
 *
 * Before it, the same rename made while connected reaches the server.
 *
 * Requires the extension's `dist/chrome` and the server's build
 * (`pnpm turbo build --filter=@openheaders/daemon`).
 */

import path from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  closeSettings,
  openBackendSettings,
  openWorkbench,
  signInToServer,
  switchToServerWorkspace,
  syncedRow,
  type WorkbenchSession,
} from './fixtures/server-sign-in';
import { startTeamServer, type TeamServer } from './fixtures/team-server';

const EXTENSION_PATH = path.resolve(__dirname, '../../dist/chrome');
// Port etiquette: off every other suite's server port.
const SERVER_PORT = 24237;
const JOHN = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };
const RULE_NAME = 'Team header rule';
const NAME_SENT = 'Sent while connected';
const NAME_HELD = 'Held while off';
const COLLECTION_NAME = 'My Rules';
const NOT_ACCEPTED = '1 change not accepted';
const READ_ONLY = 'You can only read this workspace.';

let server: TeamServer;
let session: WorkbenchSession | undefined;
let page: Page;
let teamWorkspaceId: string;
let ruleUid: string;
let johnId: string;

const sidebarRule = (): Locator => page.locator(`[data-item-id="rule-${ruleUid}"]`);
const renameField = (): Locator => page.locator('.rules-sidebar-rename-input');
const toldToast = (): Locator => page.locator('.ant-notification-notice').filter({ hasText: NOT_ACCEPTED });
const toldShow = (): Locator => page.getByTestId(`not-accepted-told-${teamWorkspaceId}-show`);
const keptRows = (): Locator => page.getByTestId('not-accepted-row');

function workbenchSession(): WorkbenchSession {
  if (!session) throw new Error('the workbench is not open');
  return session;
}

/** The name the server holds for the team's rule. */
async function nameAtTheServer(): Promise<string> {
  const { rule } = (await server.callTool('rules_get', { uid: ruleUid })) as { rule: { name: string } };
  return rule.name;
}

/** Rename the team's rule from its sidebar row. */
async function renameRule(name: string): Promise<void> {
  await sidebarRule().click();
  await page.keyboard.press('F2');
  await renameField().fill(name);
  await page.keyboard.press('Enter');
  await expect(renameField()).toHaveCount(0);
  await expect(sidebarRule()).toContainText(name);
}

/** Connect / Disconnect on the server row's ⋯ menu, in Settings' Sync page. */
async function setServerRowConnected(on: boolean): Promise<void> {
  const open = workbenchSession();
  await openBackendSettings(open);
  const row = syncedRow(open, `http://${server.lanAddress}`);
  await row.getByTestId('synced-row-menu').click();
  await page.getByRole('menuitem', { name: on ? 'Connect' : 'Disconnect', exact: true }).click();
  await expect(row.getByText(on ? 'Connected' : 'Off', { exact: true })).toBeVisible({ timeout: 10_000 });
  await closeSettings(open);
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  server = await startTeamServer({ port: SERVER_PORT, label: 'refused-write' });
  await server.callTool('rules_create', {
    rule: {
      name: RULE_NAME,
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
  const listed = (await server.callTool('rules_list', {})) as {
    workspaceId: string;
    rules: Array<{ uid: string; name: string }>;
  };
  teamWorkspaceId = listed.workspaceId;
  ruleUid = listed.rules.find((rule) => rule.name === RULE_NAME)?.uid ?? '';

  const [created] = await server.adminOverWire([
    {
      type: 'oh.daemon.users.create',
      displayName: JOHN.name,
      email: JOHN.email,
      password: JOHN.password,
      grants: [{ workspaceId: teamWorkspaceId, role: 'owner' }],
    },
  ]);
  const payload = created.payload as { ok: boolean; error?: string; userId?: string };
  expect(payload.ok, payload.error).toBe(true);
  johnId = payload.userId ?? '';
});

test.afterAll(async () => {
  await session?.context.close();
  if (!server) return;
  await server.stop();
  if (test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test("an owner connected to the server renames the team's rule, and the server holds the new name", async () => {
  session = await openWorkbench(EXTENSION_PATH);
  page = session.page;
  await signInToServer(session, server.lanAddress, JOHN);
  await closeSettings(session);
  await switchToServerWorkspace(session);

  const rulesSection = page.getByRole('button', { name: /RULES/ }).filter({ visible: true }).first();
  if ((await rulesSection.getAttribute('aria-expanded')) !== 'true') await rulesSection.click();
  await page.locator('[data-item-id^="col-"]').filter({ hasText: COLLECTION_NAME }).click();

  await renameRule(NAME_SENT);
  await expect.poll(nameAtTheServer, { timeout: 10_000 }).toBe(NAME_SENT);
});

test("with the server's row off, a rename stays on this device", async () => {
  await setServerRowConnected(false);

  await renameRule(NAME_HELD);
  expect(await nameAtTheServer()).toBe(NAME_SENT);
});

test('made a reader meanwhile and connected again: the rename is undone, the page says so, and Show opens the change kept in Not accepted', async () => {
  const [granted] = await server.adminOverWire([
    { type: 'oh.daemon.users.grant', userId: johnId, workspaceId: teamWorkspaceId, role: 'viewer' },
  ]);
  expect(granted.payload).toEqual({ ok: true, updated: true });

  await setServerRowConnected(true);
  // A hovered toast never expires, and the one over Show must be this one.
  await page.mouse.move(0, 0);

  await expect(toldToast()).toBeVisible({ timeout: 10_000 });
  await expect(sidebarRule()).toContainText(NAME_SENT);
  expect(await nameAtTheServer()).toBe(NAME_SENT);

  await toldShow().click();
  await expect(toldToast()).toHaveCount(0);
  await expect(page.getByTestId('activity-source-not-accepted-count')).toHaveText('1');
  await expect(page.getByTestId('not-accepted-head')).toContainText(READ_ONLY);
  await expect(keptRows()).toHaveCount(1);
  await expect(keptRows()).toContainText(NAME_HELD);
  await expect(keptRows().getByTestId('not-accepted-chip')).toHaveText('Edited');
  await expect(keptRows().getByTestId('not-accepted-open')).toBeVisible();
  await expect(keptRows().getByTestId('not-accepted-copy')).toBeVisible();
  await expect(keptRows().getByTestId('not-accepted-discard')).toBeVisible();
  await expect(keptRows().getByTestId('not-accepted-apply-again')).toHaveCount(0);
});
