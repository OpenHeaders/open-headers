/**
 * The sample request collection on the desktop host — one press on an
 * empty workspace of the built app:
 *
 *   D1  every piece lands: the notice names the spec, the mock, the
 *       workflow, the live variable and the sample `API_KEY`, the twelve
 *       requests stand in the drawn order, Sign in opens with no
 *       reference left unresolved. The rows that send the token say
 *       "no value yet" — HTTP, GraphQL and gRPC alike — and the token
 *       wears that mark in its field; the two rows that read a step's
 *       capture say it too, and none says "unresolved".
 *   D2  Sign in lands on the mock the sample came with: the chip says it
 *       is not running, a send nothing answers says so with Start, and
 *       once started the same send is answered with the token.
 *   D3  Run on the workflow fills the token from the mock: only the two
 *       rows that read a step's capture still say "no value yet", the
 *       token reads resolved, and List notes reads the two notes the
 *       mock's list starts with.
 *
 * The press is twenty-three writes, each made the moment the one before
 * it is answered and each reading what the window knows of the ones
 * before: a request takes its place after its parent's last child, the
 * workflow's save looks the workflow up. So the leg holds only while a
 * write's answer reaches the window after the broadcast of that write —
 * an answer that came first gave two siblings one place and left the
 * workflow unsaved ("with gaps").
 *
 * Nothing is seeded; what is sent is answered by the sample's own mock,
 * on the port the app gave it. Requires
 * `pnpm turbo build --filter=@openheaders/desktop`.
 */

import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type ElectronApplication, expect, type Locator, type Page, test } from '@playwright/test';
import { TreeRows } from '../../../extension/tests/e2e/pages/tree-rows';
import { WorkbenchPage } from '../../../extension/tests/e2e/pages/workbench-page';
import { launchDesktopApp } from './fixtures/launch-app';

const APP_ROOT = path.resolve(__dirname, '../..');
// Port etiquette: fresh port off every prior suite (ledger through 22737).
const DAEMON_PORT = 22837;

const WORKFLOW_NAME = 'Keep the token fresh';
const REQUEST_ROWS = ['request-', 'graphql-request-', 'grpc-request-', 'websocket-request-', 'mqtt-request-']
  .map((prefix) => `[data-item-id^="${prefix}"]`)
  .join(', ');

let electronApp: ElectronApplication;
let page: Page;
let workbench: WorkbenchPage;

async function rowIds(prefix: string, count: number): Promise<string[]> {
  const found = page.locator(`[data-item-id^="${prefix}"]`);
  await expect(found).toHaveCount(count);
  return found.evaluateAll((els) => els.map((el) => el.getAttribute('data-item-id') ?? ''));
}

/** Expand the collection, then its three folders: a request has no row until its container is open. */
async function expandSample(): Promise<void> {
  const rows = new TreeRows(page);
  for (const id of await rowIds('req-col-', 1)) await rows.expandIfCollapsed(id);
  for (const id of await rowIds('req-folder-', 3)) await rows.expandIfCollapsed(id);
}

/** The row of the HTTP request of this name. */
function requestRow(name: string): Locator {
  return page.locator('[data-item-id^="request-"]').filter({ has: page.getByText(name, { exact: true }) });
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async () => {
  test.setTimeout(90_000);
  const userData = await mkdtemp(path.join(tmpdir(), 'oh-sample-collection-desktop-e2e-'));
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

  workbench = new WorkbenchPage(page);
  const notifications = page.locator('[role="tab"][data-tool-window="notifications"]').first();
  if ((await notifications.getAttribute('aria-selected')) === 'true') await notifications.click();
  await workbench.showRequestsSection();
});

test.afterAll(async () => {
  await electronApp?.close().catch(() => undefined);
});

test('D1 — the press lands every piece, the twelve requests in the drawn order, and opens Sign in', async () => {
  await page.getByTestId('sidebar-add-sample-collection').click();
  await expect(page.locator('.ant-message-notice-title').last()).toContainText(
    `Added "Notes sample" with its Protobuf spec, its mock, the workflow "${WORKFLOW_NAME}", the live variable accessToken and a sample API_KEY in the vault — start the mock before you send.`,
  );
  await expect(workbench.urlInput()).toContainText('/auth/token');

  // A folder row's click opens the folder's own tab over Sign in.
  await expandSample();
  await expect(page.locator(REQUEST_ROWS)).toHaveText([
    /Sign in/,
    /List notes/,
    /Read a note/,
    /Create a note/,
    /The signed-in user and their notes/,
    /A note is created/,
    /Create a note to read back/,
    /Read the created note/,
    /GetNote/,
    /Note events/,
    /Join a room/,
    /Note events by topic/,
  ]);
  // The key Sign in sends came with the press: its row says nothing is unresolved.
  await expect(requestRow('Sign in')).not.toContainText('unresolved');

  // The token exists and no run has filled it: its rows say so, whatever their kind.
  for (const name of ['List notes', 'Read a note', 'Create a note']) {
    await expect(requestRow(name)).toContainText('no value yet');
    await expect(requestRow(name)).not.toContainText('unresolved');
  }
  await expect(page.locator('[data-item-id^="graphql-request-"]')).toContainText(['no value yet', 'no value yet']);
  await expect(page.locator('[data-item-id^="grpc-request-"]')).toContainText('no value yet');
  // A step's capture holds a value only inside a run of its workflow: its rows wait for one, and are no miss.
  for (const name of ['Create a note to read back', 'Read the created note']) {
    await expect(requestRow(name)).toContainText('no value yet');
    await expect(requestRow(name)).not.toContainText('unresolved');
  }

  // In the request: the token wears the mark, no section tab is dotted red, the footer says it.
  await requestRow('List notes').click();
  await workbench.openEditorTab(/Authorization/);
  await expect(page.locator('[data-ref="live.accessToken"]').filter({ visible: true }).first()).toHaveClass(
    /oh-template-ref-no-value/,
  );
  await expect(page.getByTestId('oh-section-unresolved').filter({ visible: true })).toHaveCount(0);
  await expect(page.getByText('No value yet', { exact: true }).filter({ visible: true })).toBeVisible();

  // A request that reads a step's capture reads the same in its own editor: the mark, no red dot, the footer's word.
  await requestRow('Create a note to read back').click();
  await workbench.openEditorTab(/Authorization/);
  await expect(page.locator('[data-ref="step.signIn.accessToken"]').filter({ visible: true }).first()).toHaveClass(
    /oh-template-ref-no-value/,
  );
  await expect(page.getByTestId('oh-section-unresolved').filter({ visible: true })).toHaveCount(0);
  await expect(page.getByText('No value yet', { exact: true }).filter({ visible: true })).toBeVisible();
});

test('D2 — Sign in lands on the mock the sample came with: Start from the pane, and the token is answered', async () => {
  const chip = page.getByTestId('mock-landing-chip').filter({ visible: true });

  await requestRow('Sign in').click();
  await expect(workbench.urlInput()).toContainText('/auth/token');
  await expect(chip).toHaveAttribute('aria-label', 'Mock · Notes sample · not running');

  // The send goes out; nothing answers on the mock's port, and the pane says why.
  await workbench.send();
  await workbench.responseErrorText();
  const note = page.getByTestId('mock-not-running-note').filter({ visible: true });
  await expect(note).toContainText('The mock "Notes sample" is not running.');

  await note.getByTestId('mock-start').click();
  await expect(chip).toHaveAttribute('data-standing', 'running');
  await expect(note).toHaveCount(0);

  await workbench.send();
  expect(await workbench.responseStatusText()).toContain('200');
  expect(await workbench.responseEcho<{ accessToken: string; expiresIn: number }>()).toEqual({
    accessToken: 'notes-sample-access-token',
    expiresIn: 3600,
  });
});

test('D3 — Run fills the token from the mock, and List notes reads the notes the mock holds', async () => {
  await workbench.showWorkflowsView();
  await page.locator('[data-item-id^="workflow-"]').filter({ hasText: WORKFLOW_NAME }).click();
  await page.getByTestId('wf-run').filter({ visible: true }).first().click();
  await expect(page.getByTestId('wf-view').filter({ visible: true }).first()).toHaveAttribute(
    'data-run-verdict',
    'passed',
    { timeout: 10_000 },
  );

  await workbench.showRequestsView();
  // The run left the token a value: the mark is gone from its rows and from the reference. The two rows that
  // read a step's capture keep it — a request sent by itself is in no run.
  await expect(page.locator(REQUEST_ROWS).filter({ hasText: 'no value yet' })).toHaveText([
    /Create a note to read back/,
    /Read the created note/,
  ]);
  await requestRow('List notes').click();
  await workbench.openEditorTab(/Authorization/);
  await expect(page.locator('[data-ref="live.accessToken"]').filter({ visible: true }).first()).toHaveClass(
    /oh-template-ref-resolved/,
  );
  await workbench.send();
  expect(await workbench.responseStatusText()).toContain('200');
  expect(await workbench.responseEcho<Array<{ id: string }>>()).toEqual([
    expect.objectContaining({ id: 'note_1' }),
    expect.objectContaining({ id: 'note_2' }),
  ]);
});
