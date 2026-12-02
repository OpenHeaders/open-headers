/**
 * A Workflow Status row whose scheduled fires wait for the workflow's
 * place, in the extension: real Chromium with the built extension, no
 * daemon and no desktop app, the service worker's own scheduler on its
 * alarms.
 *
 * The workflow is Token — one call — on a 30 s interval, the shortest a
 * schedule takes, over a rig this spec hosts: a token that always
 * answers and counts its calls, so a fire that sent nothing is told from
 * one that ran.
 *
 *   S1  Nobody presses Run: the service worker's catch-up at its wake
 *       runs a workflow a live variable reads and nothing has run yet.
 *       It passes, and the workflow has its row in Workflow Status, at
 *       rest. A row is a cache row: none exists before a run passed or
 *       failed.
 *   S2  The workflow is set to run on the desktop app and none is
 *       connected: the next fire waits — the row's pill reads WAITING,
 *       the header counts it, the line and the workflow's Environments
 *       card say why — and nothing is sent, nothing written.
 *   S3  The pick taken back, the waiting fire runs at its next check and
 *       the row says nothing of the wait.
 *   S4  The row's Pause holds the schedule: the row reads PAUSED and
 *       when, the header counts it, the workflow's own header and its
 *       Environments card say so; Resume takes all of it back.
 *
 * S2 and S3 each wait for the scheduler's own fire, which comes no
 * sooner than 30 s after the row's last write or the last fire: the two
 * quiet stretches are the alarm floor, not a slow step.
 *
 * Requires the extension `dist/chrome` build. It dials no playground.
 *
 * Seeding: the extension boots once to mint its default workspace, its
 * `chrome.storage` gains the collection, the request, the workflow and
 * its live variable (built and schema-validated by
 * `fixtures/workflow-status-extension-seed.ts` under tsx) from a
 * workbench PAGE evaluate, and the browser relaunches on the same
 * profile.
 */

import { spawnSync } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');
const REPO_ROOT = path.resolve(__dirname, '../../../..');
const SEED_SCRIPT = path.join(__dirname, 'fixtures/workflow-status-extension-seed.ts');
const WORKFLOW_UID = 'e2ewzwf1';
// A scheduled fire comes no sooner than 30 s after the row's last write: the wait for one, with room.
const FIRE_WAIT_MS = 45_000;

let profileDir: string;
let context: BrowserContext;
let page: Page;
let workbench: WorkbenchPage;
let workspaceId: string;
let rig: TokenRig;

// ── The rig: a token that always answers, and how many it has issued ──

interface TokenRig {
  origin: string;
  issued(): number;
  close(): Promise<void>;
}

async function startTokenRig(): Promise<TokenRig> {
  let issued = 0;
  const server = http.createServer((req, res) => {
    if (req.url !== '/token') {
      res.writeHead(404).end();
      return;
    }
    issued += 1;
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ token: `t-${issued}` }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    origin: `http://127.0.0.1:${port}`,
    issued: () => issued,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

async function launch(): Promise<void> {
  context = await launchExtensionContext(profileDir, extensionPath);
  const sw = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const extensionId = sw.url().split('/')[2]!;
  page = await context.newPage();
  workbench = await WorkbenchPage.open(page, extensionId);
}

async function storageGet<T>(key: string): Promise<T | undefined> {
  return page.evaluate(
    (k: string) => new Promise<T | undefined>((resolve) => chrome.storage.local.get(k, (items) => resolve(items[k]))),
    key,
  );
}

function storageSet(items: Record<string, unknown>): Promise<void> {
  return page.evaluate(
    (values: Record<string, unknown>) => new Promise<void>((resolve) => chrome.storage.local.set(values, resolve)),
    items,
  );
}

/** When the workflow's cache row was last written by a run that passed. */
async function rowExtractedAt(): Promise<number | undefined> {
  const answer = await workbench.rpc<{ runs: Array<{ extractedAt?: number }> }>('getLiveCacheForWorkflow', {
    workflowUid: WORKFLOW_UID,
    workspaceId,
  });
  return answer.runs[0]?.extractedAt;
}

/**
 * Where the workflow runs on this device, as its "Run workflow on" button
 * keeps a pick: the workspace's slot in the extension's storage. `null`
 * takes the pick back.
 */
function pickPlace(place: 'desktop-app' | null): Promise<void> {
  return storageSet({
    [`oh.ws.${workspaceId}.executionPlaces`]: place === null ? {} : { [WORKFLOW_UID]: place },
  });
}

function visible(testId: string): Locator {
  return page.getByTestId(testId).filter({ visible: true }).first();
}

/** The Workflow Status window's tab on its dock strip. */
function statusTab(): Locator {
  return page.locator('[data-tool-window="workflow-status"][role="tab"]').first();
}

/** The workflow's row in Workflow Status — it has run in one environment, so it has one. */
function statusRow(): Locator {
  return page.locator(`[data-testid="wf-status-row"][data-workflow-uid="${WORKFLOW_UID}"]`);
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(20_000);

test.beforeAll(async () => {
  test.setTimeout(90_000);
  rig = await startTokenRig();
  profileDir = await mkdtemp(path.join(tmpdir(), 'oh-workflow-status-extension-e2e-'));

  // Boot once to mint the default workspace and learn its id.
  await launch();
  const active = await workbench.rpc<{ workspace: { id: string } | null }>('getActiveWorkspace');
  expect(active.workspace).toBeTruthy();
  workspaceId = active.workspace!.id;
  // The registry persists asynchronously; closing before it lands would
  // let the relaunch mint a fresh default workspace under a new id.
  await expect
    .poll(
      async () => {
        const registry = await storageGet<Array<{ id: string }>>('oh.workspaces');
        return registry?.some((workspace) => workspace.id === workspaceId) ?? false;
      },
      { timeout: 20_000 },
    )
    .toBe(true);

  const seeded = spawnSync('pnpm', ['--filter', '@openheaders/extension', 'exec', 'tsx', SEED_SCRIPT], {
    cwd: REPO_ROOT,
    env: { ...process.env, OH_E2E_RIG_ORIGIN: rig.origin, OH_E2E_WORKSPACE_ID: workspaceId },
    encoding: 'utf-8',
  });
  expect(seeded.status, seeded.stderr).toBe(0);
  await storageSet({ ...(JSON.parse(seeded.stdout) as Record<string, unknown>), onboardingCompleted: true });
  await context.close();

  // Relaunch on the seeded slots: the service worker rebuilds its stores from them.
  await launch();
  await workbench.showWorkflowsView();
  await workbench.collapseRightSidebar();
  await page.locator(`[data-item-id="workflow-${WORKFLOW_UID}"]`).waitFor({ state: 'visible', timeout: 15_000 });
});

test.afterAll(async () => {
  await context?.close();
  await rig?.close();
});

test('S1 — the worker runs the workflow nothing has run yet at its wake, and the workflow has its row in Workflow Status, at rest', async () => {
  await expect.poll(rowExtractedAt, { timeout: 10_000 }).toBeDefined();
  expect(rig.issued()).toBe(1);
  await page.locator(`[data-item-id="workflow-${WORKFLOW_UID}"]`).click();
  await expect(visible('wf-view')).toHaveAttribute('data-run-verdict', 'passed');

  await statusTab().click();
  await expect(statusTab()).toHaveAttribute('aria-selected', 'true');
  await expect(statusRow()).toHaveCount(1);
  await expect(statusRow()).toContainText('Token');
  await expect(statusRow()).toContainText('HEALTHY');
  await expect(statusRow().getByTestId('wf-status-waiting')).toHaveCount(0);
});

test('S2 — set to run on the desktop app with none connected: the next fire waits, the row says WAITING and why, nothing is sent', async () => {
  test.setTimeout(FIRE_WAIT_MS + 20_000);
  const written = await rowExtractedAt();
  expect(written).toBeDefined();
  const sent = rig.issued();
  await pickPlace('desktop-app');

  // The quiet stretch: the schedule's next fire, 30 s after the row's last write — it finds the place away.
  const pill = statusRow().getByTestId('wf-status-waiting');
  await expect(pill).toHaveText('WAITING', { timeout: FIRE_WAIT_MS });
  await expect(statusRow()).not.toContainText('HEALTHY');
  await expect(page.getByTestId('wf-status-summary-waiting')).toHaveText('1 waiting');
  const sentence = /^Waiting \d+s for the desktop app · not connected$/;
  await expect(statusRow().getByTestId('wf-status-wait-line')).toHaveText(sentence);

  // A wait is no run: nothing left this device, no failure on the row, the value as it was.
  expect(rig.issued()).toBe(sent);
  await expect(statusRow()).not.toContainText('failures');
  expect(await rowExtractedAt()).toBe(written);

  // The workflow's own panel says the row's sentence, on its Environments card.
  await visible('wf-panel-tab-overview').click();
  await expect(visible('wf-env-wait')).toHaveText(sentence);
});

test('S3 — the pick taken back: the waiting fire runs at its next check, and the row says nothing of the wait', async () => {
  test.setTimeout(FIRE_WAIT_MS + 20_000);
  const written = (await rowExtractedAt()) ?? 0;
  const sent = rig.issued();
  await pickPlace(null);

  // The quiet stretch: a waiting fire is checked again at the alarm floor, 30 s after the last.
  await expect.poll(rowExtractedAt, { timeout: FIRE_WAIT_MS }).toBeGreaterThan(written);
  expect(rig.issued()).toBe(sent + 1);
  await expect(statusRow().getByTestId('wf-status-waiting')).toHaveCount(0);
  await expect(statusRow().getByTestId('wf-status-wait-line')).toHaveCount(0);
  await expect(page.getByTestId('wf-status-summary-waiting')).toHaveCount(0);
  await expect(statusRow()).toContainText('HEALTHY');
});

test('S4 — the row’s Pause holds the schedule: the row, the count, the header and the card say paused; Resume takes it back', async () => {
  const rowPause = statusRow().getByTestId('wf-status-pause');
  await expect(rowPause).toHaveText('Pause');
  await rowPause.click();

  await expect(statusRow().getByTestId('wf-status-paused')).toHaveText('PAUSED');
  await expect(statusRow()).not.toContainText('HEALTHY');
  await expect(statusRow().getByTestId('wf-status-paused-line')).toHaveText(/^paused · /);
  await expect(statusRow()).not.toContainText('runs again');
  await expect(rowPause).toHaveText('Resume');
  await expect(page.getByTestId('wf-status-summary-paused')).toHaveText('1 paused');
  await expect(visible('wf-header-paused')).toHaveText('Paused');
  await expect(visible('wf-env-paused')).toHaveText(/^paused · /);

  await rowPause.click();
  await expect(statusRow().getByTestId('wf-status-paused')).toHaveCount(0);
  await expect(statusRow()).toContainText('HEALTHY');
  await expect(rowPause).toHaveText('Pause');
  await expect(page.getByTestId('wf-status-summary-paused')).toHaveCount(0);
  await expect(visible('wf-header-paused')).toHaveCount(0);
});
