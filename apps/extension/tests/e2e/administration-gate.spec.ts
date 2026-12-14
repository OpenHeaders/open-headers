/**
 * Administration on the browser host (the Permissions plan, slice 11's
 * one home) — the extension has no server-admin plane, so the panel on
 * the rail lists every row of the organization, says once on that
 * section's heading that the desktop app runs them, and each leads
 * there; a workspace's own pages open for real:
 *
 *   A1  the rail holds the Administration window, and its panel is the
 *       nav itself — the Organization section with every domain the
 *       desktop app runs and one "Desktop app" mark on its heading —
 *       never one teaser over the whole panel; the section folds;
 *   A2  a row shows its page in the ONE Administration tab: the domain's
 *       name with the "Desktop app" mark;
 *   A3  the page lists what the desktop app's administration holds and
 *       carries the desktop teaser's own action;
 *   A4  another row changes the page of the same tab;
 *   A5  signed in to a server and on its workspace, the Workspace
 *       section leads the Organization one, and Roles and permissions
 *       opens as a real page.
 *
 * Runs against the built `dist/chrome`; the user builds it.
 */

import path from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import {
  closeSettings,
  openWorkbench,
  signInToServer,
  switchToServerWorkspace,
  type WorkbenchSession,
} from './fixtures/server-sign-in';
import { startTeamServer, type TeamServer } from './fixtures/team-server';

const EXTENSION_PATH = path.resolve(__dirname, '../../dist/chrome');
const SERVER_PORT = 24244;
const SERVER_DOMAINS = ['users', 'devices', 'git', 'audit'];
const JOHN = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };

let server: TeamServer | undefined;
let session: WorkbenchSession;
let page: Page;

async function openAdministrationPanel(): Promise<void> {
  const strip = page.locator('[data-tool-window="server-admin"]').first();
  if ((await strip.getAttribute('aria-selected')) !== 'true') await strip.click();
  await expect(page.getByTestId('server-admin-panel')).toBeVisible();
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  session = await openWorkbench(EXTENSION_PATH);
  page = session.page;
});

test.afterAll(async () => {
  await session?.context.close();
  await server?.stop();
});

test('A1 — the rail’s Administration panel lists every row of the organization under one mark, and no teaser covers it', async () => {
  await openAdministrationPanel();
  const panel = page.getByTestId('server-admin-panel');
  await expect(panel.locator('[data-testid="desktop-teaser"]')).toHaveCount(0);
  const group = page.getByTestId('server-admin-panel-group-organization');
  const heading = page.getByTestId('server-admin-panel-group-heading-organization');
  await expect(heading).toContainText('Organization');
  await expect(heading.getByTestId('desktop-app-badge')).toHaveText('Desktop app');
  await expect(panel.getByTestId('desktop-app-badge')).toHaveCount(1);
  for (const domain of SERVER_DOMAINS) {
    await expect(group.getByTestId(`server-admin-panel-${domain}`)).toBeVisible();
  }
  await expect(page.getByTestId('server-admin-panel-server')).toHaveCount(0);
  // The section folds at its heading as every other panel's does, and opens again.
  await heading.click();
  await expect(page.getByTestId('server-admin-panel-users')).toHaveCount(0);
  await heading.click();
  await expect(page.getByTestId('server-admin-panel-users')).toBeVisible();
  // A workspace of the device's own has no server to speak for it: no Workspace group.
  await expect(page.getByTestId('server-admin-panel-group-workspace')).toHaveCount(0);
});

test('A2 — a row shows its page in the one Administration tab, titled by the domain with the desktop-app mark', async () => {
  await page.getByTestId('server-admin-panel-users').click();
  await expect(page.locator('[data-tab-id="server-admin"]')).toHaveCount(1);
  await expect(page.locator('[data-tab-id="server-admin"]')).toContainText('Administration');
  await expect(page.getByTestId('server-admin-panel-users')).toHaveAttribute('aria-current', 'true');
  const gate = page.getByTestId('administration-desktop-gate');
  await expect(page.getByTestId('administration-desktop-gate-title')).toHaveText('Users');
  await expect(gate.getByTestId('desktop-app-badge')).toHaveText('Desktop app');
});

test('A3 — the page lists what the desktop app holds and carries the teaser’s action', async () => {
  const gate = page.getByTestId('administration-desktop-gate');
  await expect(gate).toContainText("What you'll unlock");
  const lines = gate.getByTestId('administration-desktop-gate-unlocks').locator('li');
  await expect(lines).toHaveCount(4);
  await expect(lines.nth(0)).toContainText('Users');
  await expect(lines.nth(1)).toContainText('Paired devices');
  await expect(lines.nth(2)).toContainText('Git');
  await expect(lines.nth(3)).toContainText('Audit');
  await expect(gate.locator('[data-testid="desktop-teaser-cta"], [data-testid="desktop-teaser-launch"]')).toBeVisible();
  // No domain page and no "you may not administer" notice: there is nothing to probe here.
  await expect(page.getByTestId('server-admin-tab')).toHaveCount(0);
});

test('A4 — another row changes the page of the same tab', async () => {
  await page.getByTestId('server-admin-panel-audit').click();
  await expect(page.getByTestId('administration-desktop-gate-title')).toHaveText('Audit');
  await expect(page.getByTestId('server-admin-panel-audit')).toHaveAttribute('aria-current', 'true');
  await expect(page.getByTestId('server-admin-panel-users')).not.toHaveAttribute('aria-current', 'true');
  await expect(page.locator('[data-tab-id^="server-admin"]')).toHaveCount(1);
});

test('A5 — on a server’s workspace the Workspace section leads, and Roles and permissions opens for real', async () => {
  server = await startTeamServer({ port: SERVER_PORT, label: 'administration-gate' });
  const listed = (await server.callTool('rules_list', {})) as { workspaceId: string };
  const created = await server.admin({
    type: 'oh.daemon.users.create',
    displayName: JOHN.name,
    email: JOHN.email,
    password: JOHN.password,
    grants: [{ workspaceId: listed.workspaceId, role: 'viewer' }],
  });
  expect(created.ok, created.error).toBe(true);

  await signInToServer(session, server.lanAddress, JOHN);
  await closeSettings(session);
  await switchToServerWorkspace(session);
  await openAdministrationPanel();

  const workspaceGroup = page.getByTestId('server-admin-panel-group-workspace');
  await expect(workspaceGroup).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('server-admin-panel-group-heading-workspace')).toContainText('Workspace');
  const order = await page
    .locator('section[data-testid^="server-admin-panel-group-"]')
    .evaluateAll((groups) => groups.map((group) => group.getAttribute('data-testid')));
  expect(order).toEqual(['server-admin-panel-group-workspace', 'server-admin-panel-group-organization']);

  const roles = workspaceGroup.getByTestId('server-admin-panel-roles');
  await expect(roles).toHaveText('Roles and permissions');
  await expect(workspaceGroup.getByTestId('desktop-app-badge')).toHaveCount(0);
  await roles.click();
  const rolesPage = page.getByTestId('administration-page-roles');
  await expect(rolesPage).toBeVisible();
  await expect(rolesPage.getByTestId('roles-own-role')).toContainText('Viewer');
  await expect(page.locator('[data-tab-id^="server-admin"]')).toHaveCount(1);
  // The organization's rows stay the desktop app's for a viewer of the workspace too.
  await expect(
    page.getByTestId('server-admin-panel-group-heading-organization').getByTestId('desktop-app-badge'),
  ).toBeVisible();
});
