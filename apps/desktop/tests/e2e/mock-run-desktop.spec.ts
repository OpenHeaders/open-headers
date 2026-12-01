/**
 * A mock run from its tab on the desktop host — the built app's own
 * window, where the main process holds the door:
 *
 *   D1  a new mock with one route, moved to this spec's port and saved,
 *       starts: the header shows the address that answers, the row and
 *       the tab turn to the running mark, the row's end shows the port.
 *   D2  the address answers: the route's answer for a call it takes, the
 *       runner's own 404 — naming the call — for one no route takes.
 *   D3  the Log tab: its count follows the calls with no press, a row a
 *       call with the newest first, a call no route took marked apart;
 *       a call opens beside the list with both halves and their bodies,
 *       and "Open the route" lands on the Routes tab.
 *   D4  Stop: the address leaves the header, the marks go quiet, nothing
 *       listens on the port, and the Log keeps its rows under a line
 *       that says the mock is stopped.
 *
 * Nothing is seeded: the mock is made by the sidebar's own `+`. Requires
 * `pnpm turbo build --filter=@openheaders/desktop`.
 */

import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type ElectronApplication, expect, type Locator, type Page, test } from '@playwright/test';
import { WorkbenchPage } from '../../../extension/tests/e2e/pages/workbench-page';
import { launchDesktopApp } from './fixtures/launch-app';

const APP_ROOT = path.resolve(__dirname, '../..');
// Port etiquette: fresh ports off every prior suite (ledger through 22837).
const DAEMON_PORT = 22937;
const MOCK_PORT = 22938;
const ADDRESS = `http://127.0.0.1:${MOCK_PORT}`;

let electronApp: ElectronApplication;
let page: Page;
let mockNodeId: string;

const editor = (): Locator => page.getByTestId('mock-editor');
const row = (): Locator => page.locator(`[data-item-id="${mockNodeId}"]`);
const tab = (): Locator => page.locator(`[data-tab-id="${mockNodeId}"]`);

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async () => {
  test.setTimeout(90_000);
  const userData = await mkdtemp(path.join(tmpdir(), 'oh-mock-run-desktop-e2e-'));
  await mkdir(path.join(userData, 'data'), { recursive: true });
  await writeFile(
    path.join(userData, 'data', 'settings.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: { 'oh.settings.user': { 'backend.bindPort': DAEMON_PORT } },
      secrets: {},
    }),
  );

  electronApp = await launchDesktopApp(APP_ROOT, userData);
  page = await electronApp.firstWindow();
  await expect
    .poll(
      async () => {
        try {
          const res = await page.evaluate(async () => {
            const bridge = (window as unknown as { oh: { invoke(m: Record<string, unknown>): Promise<unknown> } }).oh;
            return (await bridge.invoke({ type: 'getActiveWorkspaceId' })) as { activeWorkspaceId: string | null };
          });
          return typeof res.activeWorkspaceId === 'string';
        } catch {
          return false;
        }
      },
      { timeout: 60_000 },
    )
    .toBe(true);

  const workbench = new WorkbenchPage(page);
  const notifications = page.locator('[role="tab"][data-tool-window="notifications"]').first();
  if ((await notifications.getAttribute('aria-selected')) === 'true') await notifications.click();
  await workbench.showRequestsSection();
});

test.afterAll(async () => {
  await electronApp?.close().catch(() => undefined);
});

test('D1 — a new mock with one route starts: the address, the marks and the port show', async () => {
  await page.getByTestId('sidebar-create-mock').filter({ visible: true }).first().click();
  await expect(editor()).toBeVisible();
  const rows = page.locator('[data-item-id^="mock-"]');
  await expect(rows).toHaveCount(1);
  mockNodeId = (await rows.getAttribute('data-item-id')) ?? '';

  await editor().getByTestId('mock-add-route').click();
  await editor().getByTestId('mock-tab-settings').click();
  const port = editor().getByTestId('mock-settings').getByRole('spinbutton');
  await port.fill(String(MOCK_PORT));
  await port.press('Tab');
  await editor().locator('button').filter({ hasText: 'Save' }).click();
  await expect(editor().locator('button').filter({ hasText: 'Saved' })).toBeVisible();

  await expect(editor().getByTestId('mock-editor-address')).toHaveCount(0);
  await editor().getByTestId('mock-start').click();

  await expect(editor().getByTestId('mock-run-refusal')).toHaveCount(0);
  await expect(editor().getByTestId('mock-stop')).toBeVisible();
  await expect(editor().getByTestId('mock-editor-address')).toContainText(ADDRESS);
  await expect(row().locator('[data-running="true"]')).toHaveCount(1);
  await expect(row().getByTestId('mock-row-port')).toHaveText(`:${MOCK_PORT}`);
  await expect(tab().locator('[data-running="true"]')).toHaveCount(1);
});

test('D2 — the address answers: the route for a call it takes, the 404 for a call nothing takes', async () => {
  const taken = await fetch(`${ADDRESS}/`);
  expect(taken.status).toBe(200);

  const missed = await fetch(`${ADDRESS}/nothing`);
  expect(missed.status).toBe(404);
  expect(await missed.json()).toEqual({ error: 'No route matched', method: 'GET', path: '/nothing' });
});

test('D3 — the Log tab counts the calls, lists them newest first, and opens one beside the list', async () => {
  // The count follows the two calls of D2 with no press: the engine told the window of them.
  const label = editor().getByTestId('mock-tab-log');
  await expect(label.getByTestId('oh-section-count')).toHaveText('2');

  const posted = await fetch(`${ADDRESS}/nothing?page=2`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Buy milk' }),
  });
  expect(posted.status).toBe(404);
  await expect(label.getByTestId('oh-section-count')).toHaveText('3');

  await label.click();
  const log = editor().getByTestId('mock-log');
  await expect(log.locator('[data-testid^="mock-log-row-"]')).toHaveCount(3);
  await expect(log.locator('[data-testid^="mock-log-row-"]').first()).toHaveAttribute('data-testid', 'mock-log-row-3');
  await expect(log.getByTestId('mock-log-row-1')).toContainText('Unnamed');
  await expect(log.getByTestId('mock-log-row-1')).not.toHaveAttribute('data-missed', 'true');
  await expect(log.getByTestId('mock-log-row-2')).toContainText('No route matched');
  await expect(log.getByTestId('mock-log-row-2')).toHaveAttribute('data-missed', 'true');
  await expect(log.getByTestId('mock-log-foot')).toHaveText('The latest 500 calls, kept until the mock starts again.');

  await log.getByTestId('mock-log-row-3').click();
  const pane = log.getByTestId('mock-call-pane');
  await expect(pane.getByTestId('mock-call-answer')).toHaveText('No route matched');
  await expect(pane.getByTestId('mock-call')).toContainText('page');
  await expect(pane.getByTestId('mock-call')).toContainText(`127.0.0.1:${MOCK_PORT}`);
  await expect(pane.getByTestId('mock-call-message-viewer')).toContainText('title');
  await expect(pane.getByTestId('mock-reply-message-viewer')).toContainText('error');
  await expect(pane.getByTestId('mock-call-open-route')).toHaveCount(0);

  await log.getByTestId('mock-log-row-1').click();
  await expect(pane.getByTestId('mock-call-answer')).toHaveText('Unnamed');
  await pane.getByTestId('mock-call-open-route').click();
  await expect(editor().getByTestId('mock-routes')).toBeVisible();
});

test('D4 — Stop: the address leaves, the marks go quiet, nothing listens, the Log keeps its rows', async () => {
  await editor().getByTestId('mock-stop').click();

  await expect(editor().getByTestId('mock-start')).toBeVisible();
  await expect(editor().getByTestId('mock-editor-address')).toHaveCount(0);
  await expect(row().locator('[data-running="true"]')).toHaveCount(0);
  await expect(row().getByTestId('mock-row-port')).toHaveCount(0);
  await expect(tab().locator('[data-running="true"]')).toHaveCount(0);
  await expect(fetch(`${ADDRESS}/`)).rejects.toThrow();

  await editor().getByTestId('mock-tab-log').click();
  await expect(editor().getByTestId('mock-log-stopped')).toHaveText(
    'The mock is stopped. These are the calls of its last run.',
  );
  await expect(editor().locator('[data-testid^="mock-log-row-"]')).toHaveCount(3);
});
