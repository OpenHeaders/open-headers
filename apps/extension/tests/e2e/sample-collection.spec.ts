/**
 * The sample request collection — one press on an empty workspace, then
 * the first five minutes a user has with it, against the playground's
 * notes sample (`server/notes-sample.ts`), the server the collection
 * dials as written: real Chromium with the built extension, no daemon.
 *
 *   S1  The press on the empty section's link: the twelve requests land in
 *       the drawn order, the notice names the pieces, Sign in opens.
 *   S1b Each of the five kinds of request opens its editor at the side
 *       tree's size: its tab labels, its grid's cells and its body's
 *       code in the tree's text, a grid row a 24px line.
 *   S2  The vault's `API_KEY` set in the Vault row, and nothing sent yet:
 *       the server's count of calls is the same after the browser is
 *       closed and opened again — a worker wake, when a saved workflow
 *       with a live variable would be sent.
 *   S3  Run on the workflow: the step is green, the server issued one
 *       token — so the vault reference was resolved before the send — and
 *       the live variable is live.
 *   S4  List notes sends that token and reads the notes.
 *
 * The server counts every call it gets and nothing resets the count, so
 * each leg reads it before and after its own gesture.
 *
 * Requires the extension `dist/chrome` build; the playground boots as
 * Playwright's webServer.
 *
 * Seeding: only the onboarding gate, from a popup PAGE evaluate. Every
 * entity is the press's own write.
 */

import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';
import { TreeRows } from './pages/tree-rows';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');
// The playground's notes sample: its count of calls, and the one key it takes.
const SAMPLE_CALLS_URL = 'http://127.0.0.1:3000/notes-sample/calls';
const SAMPLE_API_KEY = 'oh-notes-sample-api-key';

const WORKFLOW_NAME = 'Keep the token fresh';
const REQUEST_ROWS = ['request-', 'graphql-request-', 'grpc-request-', 'websocket-request-', 'mqtt-request-']
  .map((prefix) => `[data-item-id^="${prefix}"]`)
  .join(', ');

let profileDir: string;
let context: BrowserContext;
let extensionId: string;
let page: Page;
let workbench: WorkbenchPage;

interface SampleCalls {
  token: number;
  notes: number;
}

async function sampleCalls(): Promise<SampleCalls> {
  const response = await fetch(SAMPLE_CALLS_URL, { cache: 'no-store' });
  return (await response.json()) as SampleCalls;
}

async function launch(): Promise<void> {
  context = await launchExtensionContext(profileDir, extensionPath);
  const sw = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  extensionId = sw.url().split('/')[2]!;
}

/** Open the workbench and wait for its workspace: a fresh profile's arrives after the first paint. */
async function openWorkbench(): Promise<void> {
  page = await context.newPage();
  workbench = await WorkbenchPage.open(page, extensionId);
  await expect(page.getByRole('button', { name: /is editing workspace/ })).toBeVisible({ timeout: 20_000 });
  await workbench.collapseRightSidebar();
}

async function storageGet<T>(key: string): Promise<T | undefined> {
  return page.evaluate(
    (k: string) => new Promise<T | undefined>((resolve) => chrome.storage.local.get(k, (items) => resolve(items[k]))),
    key,
  );
}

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

async function workflowUid(): Promise<string> {
  const listed = await workbench.rpc<{ workflows: Array<{ uid: string; name: string }> }>('listLiveWorkflows');
  const workflow = listed.workflows.find((candidate) => candidate.name === WORKFLOW_NAME);
  expect(workflow, 'the press saved the workflow').toBeDefined();
  return workflow!.uid;
}

async function accessTokenIsLive(): Promise<boolean> {
  const listed = await workbench.rpc<{ variables: Array<{ name: string; published?: boolean }> }>('listLiveVariables');
  return listed.variables.find((variable) => variable.name === 'accessToken')?.published === true;
}

/** The drawn text size of the first match. */
function drawnTextSize(target: Locator): Promise<string> {
  return target.first().evaluate((el) => getComputedStyle(el).fontSize);
}

function runRow(stepId: string): Locator {
  return page.getByTestId(`wf-run-row-${stepId}`).filter({ visible: true }).first();
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async () => {
  test.setTimeout(60_000);
  profileDir = await mkdtemp(path.join(tmpdir(), 'oh-sample-collection-e2e-'));
  await launch();

  // Onboarding gate — popup PAGE evaluate (the seeding law).
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.evaluate(
    () => new Promise<void>((resolve) => chrome.storage.local.set({ onboardingCompleted: true }, () => resolve())),
  );
  await popup.close();

  await openWorkbench();
  await workbench.showRequestsSection();
});

test.afterAll(async () => {
  await context?.close();
});

test('S1 — the press on the empty section lands the twelve requests in order and opens Sign in', async () => {
  await page.getByTestId('sidebar-add-sample-collection').click();
  await expect(page.locator('.ant-message-notice-title').last()).toContainText(
    `Added "Notes sample" with its Protobuf spec, the workflow "${WORKFLOW_NAME}" and the live variable accessToken`,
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
});

test('S1b — each kind of request opens its editor at the side tree size', async () => {
  const treeText = await drawnTextSize(page.locator(REQUEST_ROWS));

  // One request a kind: HTTP, GraphQL, gRPC, WebSocket, MQTT, in the tree's order.
  for (const name of ['Create a note', 'A note is created', 'GetNote', 'Note events', 'Note events by topic']) {
    await page.locator(REQUEST_ROWS).filter({ hasText: name }).first().click();
    await expect(page.locator('.rules-tab.active')).toContainText(name);
    const docsTab = page.getByRole('tab', { name: /^Docs/ }).filter({ visible: true });
    await expect.poll(() => drawnTextSize(docsTab)).toBe(treeText);
  }

  // The grid of the HTTP request: its cells in the tree's text, a row a 24px line over its rule.
  await page.locator(REQUEST_ROWS).filter({ hasText: 'Create a note' }).first().click();
  await expect(page.locator('.rules-tab.active')).toContainText('Create a note');
  await workbench.openEditorTab(/Headers/);
  const gridRow = page.locator('.editable-grid-row').filter({ visible: true }).first();
  await expect.poll(async () => Math.round((await gridRow.boundingBox())?.height ?? 0)).toBe(25);
  expect(await drawnTextSize(gridRow.locator('.oh-template-input-editable'))).toBe(treeText);

  // Its body's code, at the code editor's own default.
  await workbench.openEditorTab(/Body/);
  const codeLine = page.locator('.monaco-editor .view-line').filter({ visible: true });
  await expect.poll(() => drawnTextSize(codeLine)).toBe(treeText);
});

test('S2 — the API key is set in the Vault row, and nothing is sent across a worker wake', async () => {
  const before = await sampleCalls();

  const variablesTab = page.locator('[data-tool-window="variables"][role="tab"]').first();
  if ((await variablesTab.getAttribute('aria-selected')) !== 'true') await variablesTab.click();
  await page.locator('[data-item-id="vault-row"]').first().click();
  const nameInput = page.getByPlaceholder('Add secret…').filter({ visible: true }).first();
  // The placeholder row's sortable wrapper carries aria-disabled, which
  // the driver reads as a disabled input — focus and type instead.
  await nameInput.evaluate((el) => (el as HTMLInputElement).focus());
  await page.keyboard.type('API_KEY');
  await page.getByPlaceholder('Value').filter({ visible: true }).first().fill(SAMPLE_API_KEY);
  await page.getByRole('button', { name: /Save$/ }).filter({ visible: true }).first().click();
  await page
    .getByRole('button', { name: /Saved$/ })
    .filter({ visible: true })
    .first()
    .waitFor({ state: 'visible' });

  // The press's writes reach the profile asynchronously; closing before
  // they land would relaunch on a workspace without the workflow.
  const active = await workbench.rpc<{ workspace: { id: string } | null }>('getActiveWorkspace');
  const workspaceId = active.workspace!.id;
  await expect
    .poll(async () => {
      const saved = await storageGet<Array<{ name: string }>>(`oh.ws.${workspaceId}.liveWorkflows`);
      return saved?.some((workflow) => workflow.name === WORKFLOW_NAME) ?? false;
    })
    .toBe(true);
  await context.close();

  await launch();
  await openWorkbench();
  await workbench.showWorkflowsView();
  await page.locator(`[data-item-id="workflow-${await workflowUid()}"]`).click();
  await expect(page.getByTestId('wf-run-empty').filter({ visible: true }).first()).toBeVisible();
  expect(await sampleCalls()).toEqual(before);
  expect(await accessTokenIsLive()).toBe(false);
});

test('S3 — Run signs in with the vault key: the step is green and the live variable is live', async () => {
  const before = await sampleCalls();

  await page.getByTestId('wf-run').filter({ visible: true }).first().click();
  await expect(page.getByTestId('wf-view').filter({ visible: true }).first()).toHaveAttribute(
    'data-run-verdict',
    'passed',
    { timeout: 10_000 },
  );
  await expect(runRow('signIn')).toContainText('200');
  expect(await sampleCalls()).toEqual({ token: before.token + 1, notes: before.notes });
  await expect.poll(accessTokenIsLive).toBe(true);
});

test('S4 — List notes sends the token the workflow captured and reads the notes', async () => {
  const before = await sampleCalls();

  await workbench.showRequestsView();
  await expandSample();
  await page.locator('[data-item-id^="request-"]').filter({ hasText: 'List notes' }).click();
  await workbench.send();
  expect(await workbench.responseStatusText()).toContain('200');
  expect(await workbench.responseEcho<Array<{ id: string }>>()).toEqual([
    expect.objectContaining({ id: 'note_1' }),
    expect.objectContaining({ id: 'note_2' }),
  ]);
  expect(await sampleCalls()).toEqual({ token: before.token, notes: before.notes + 1 });
});
