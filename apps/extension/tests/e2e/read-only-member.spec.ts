/**
 * A member who may only read a team's workspace, in the workbench.
 *
 * A tab's draft is the person's own: they may change it, and only Save
 * needs the server's word. Who may not update gets no Save and one line
 * under the editor's header; made an owner while the tab is open, they
 * get Save and the line goes — the draft kept all along.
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
// Off every other spec's port so suites never collide.
const SERVER_PORT = 18638;

const JOHN = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };
const RULE_NAME = 'Team header rule';
const READ_ONLY_LINE = 'You can only read this workspace. Changes here are not saved.';
// Every rule type, as the tab strip's "+" names it.
const RULE_TYPES = [
  'Modify Headers',
  'Modify API Request Body',
  'Modify API Response',
  'Modify Query Params',
  'Inject Script/Stylesheet',
  'Modify WebSocket Messages',
  'Modify Server-Sent Events',
  'Block Requests',
  'Redirect Requests',
  'Delay Requests',
  'Answer Auth Challenge',
];

let server: TeamServer;
let session: WorkbenchSession | undefined;
let page: Page;
let teamWorkspaceId: string;
let ruleUid: string;
let johnId: string;

const editorHeader = (): Locator => page.locator('.rules-editor-header').filter({ visible: true });
// The accessible name is "save Save" — the icon's own label, then the button's.
const saveButton = (): Locator => editorHeader().getByRole('button', { name: /Save$/ });
const readOnlyLine = (): Locator => page.getByRole('alert').filter({ hasText: READ_ONLY_LINE, visible: true });
const ruleTab = (): Locator => page.getByRole('tab').filter({ hasText: RULE_NAME });
const headerValue = (): Locator => page.locator('[data-placeholder="Header Value"]').filter({ visible: true });
const newRuleTab = (): Locator => page.locator('[data-tab-id^="rule-create-"]');

/** Open the tab strip's "+" on one of its families; returns the family's own list. */
async function openCreateFamily(family: RegExp): Promise<Locator> {
  await page.locator('.rules-tab-action-create').filter({ visible: true }).click();
  await page.getByRole('menuitem', { name: family }).hover();
  const kinds = page.locator('.ant-dropdown-menu-submenu-popup').filter({ visible: true });
  await expect(kinds.getByRole('menuitem').first()).toBeVisible();
  return kinds;
}

/** The header value the server holds for the team's rule. */
async function valueAtTheServer(): Promise<string> {
  const { rule } = (await server.callTool('rules_get', { uid: ruleUid })) as {
    rule: { action: { requestHeaders: Array<{ value: string }> } };
  };
  return rule.action.requestHeaders[0].value;
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  server = await startTeamServer({ port: SERVER_PORT, label: 'read-only' });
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
  const listed = (await server.callTool('rules_list', {})) as { workspaceId: string; rules: Array<{ uid: string }> };
  teamWorkspaceId = listed.workspaceId;
  ruleUid = listed.rules[0].uid;

  const [created] = await server.adminOverWire([
    {
      type: 'oh.daemon.users.create',
      displayName: JOHN.name,
      email: JOHN.email,
      password: JOHN.password,
      grants: [{ workspaceId: teamWorkspaceId, role: 'viewer' }],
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

test("a member who may only read opens the team's rule: no Save, and the line under the header", async () => {
  session = await openWorkbench(EXTENSION_PATH);
  page = session.page;
  await signInToServer(session, server.lanAddress, JOHN);
  await closeSettings(session);
  await switchToServerWorkspace(session);

  const rulesSection = page.getByRole('button', { name: /RULES/ }).filter({ visible: true }).first();
  if ((await rulesSection.getAttribute('aria-expanded')) !== 'true') await rulesSection.click();
  await page.locator('[data-item-id^="col-"]').filter({ hasText: 'My Rules' }).click();
  await page.locator(`[data-item-id="rule-${ruleUid}"]`).click();

  await expect(readOnlyLine()).toHaveCount(1);
  await expect(headerValue()).toHaveText('one');
  await expect(saveButton()).toHaveCount(0);
});

test("a change stays the draft's own: the tab keeps its dot and the save shortcut writes nothing", async () => {
  await headerValue().click();
  await page.keyboard.press('End');
  await page.keyboard.insertText('-two');
  await expect(headerValue()).toHaveText('one-two');
  await expect(ruleTab().locator('.rules-tab-unsaved')).toHaveCount(1);

  await page.keyboard.press('ControlOrMeta+s');

  await expect(ruleTab().locator('.rules-tab-unsaved')).toHaveCount(1);
  expect(await valueAtTheServer()).toBe('one');
});

test('closing the changed tab asks whether to close, and names no Save', async () => {
  await ruleTab().locator('.rules-tab-close').click();

  const prompt = page.getByRole('dialog').filter({ hasText: 'Close this tab?' });
  await expect(prompt).toContainText(`${RULE_NAME} has changes that are not saved.`);
  await expect(prompt.getByRole('button', { name: 'Close tab', exact: true })).toBeVisible();
  await expect(prompt.getByRole('button', { name: /Save/ })).toHaveCount(0);

  await prompt.getByRole('button', { name: 'Cancel', exact: true }).click();

  await expect(prompt).toHaveCount(0);
  await expect(headerValue()).toHaveText('one-two');
});

test('made an owner while the tab is open: Save, no line, and the kept draft saves', async () => {
  // The shortcut pressed two legs ago has had its time: the server still holds what it held.
  expect(await valueAtTheServer()).toBe('one');

  const [granted] = await server.adminOverWire([
    { type: 'oh.daemon.users.grant', userId: johnId, workspaceId: teamWorkspaceId, role: 'owner' },
  ]);
  expect(granted.payload).toEqual({ ok: true, updated: true });

  await expect(saveButton()).toBeVisible({ timeout: 10_000 });
  await expect(readOnlyLine()).toHaveCount(0);
  await expect(headerValue()).toHaveText('one-two');
  await expect(ruleTab().locator('.rules-tab-unsaved')).toHaveCount(1);

  await headerValue().click();
  await page.keyboard.press('ControlOrMeta+s');

  await expect(ruleTab().locator('.rules-tab-unsaved')).toHaveCount(0);
  await expect.poll(valueAtTheServer, { timeout: 10_000 }).toBe('one-two');
});

test("an owner's blank new rule closes with no prompt, whatever its type", async () => {
  for (const type of RULE_TYPES) {
    const types = await openCreateFamily(/Create Rule/);
    await expect(types.getByRole('menuitem')).toHaveCount(RULE_TYPES.length);
    await types.getByRole('menuitem').filter({ hasText: type }).click();
    await expect(newRuleTab(), type).toHaveCount(1);
    await expect(saveButton(), type).toBeVisible();

    await newRuleTab().locator('.rules-tab-close').click();

    // A prompt would hold the tab open.
    await expect(newRuleTab(), type).toHaveCount(0);
  }
});
