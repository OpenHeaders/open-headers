/**
 * A Workflow Status row and the runs nobody pressed, on the desktop host
 * — driven through the REAL spine: the built app's Workflow Status panel
 * and workflow header, its own scheduler, and the built `oh` CLI against
 * the same app.
 *
 * The workflow is Token — `login`, then `token` — on a 30 s interval,
 * the shortest a schedule takes, over a rig this spec hosts: a login
 * that always answers and a token the spec can hold, so a run hangs at
 * its second step for as long as a leg needs.
 *
 *   W1  A run by hand passes, and the workflow has its row in Workflow
 *       Status, at rest. A row is a cache row: none exists before a run
 *       passed or failed.
 *   W2  An agent's run goes: the header leads to the row, which comes to
 *       the front lit and says the run with its word; the row's Stop
 *       cuts it, and `oh` says stopped and exits 1.
 *   W3  A scheduled fire goes: the row says so; stopped, it says where
 *       and that it runs again, and the header's words are gone.
 *   W4  The fire was armed again: the next one goes, and once it passes
 *       the row says nothing of the stop.
 *   W5  The caller's own interrupt: `oh run`, interrupted, exits 130;
 *       the run is cut on the host and nothing is written.
 *   W6  An agent's client cancels its call through the stdio bridge: the
 *       run is cut the same way, and the cancelled call is answered
 *       nothing.
 *   W7  A person pauses the workflow's schedule with the row's Pause: the
 *       row reads PAUSED and when, its button Resume, the header counts
 *       it, and the workflow says so in its own header, on its
 *       Environments card and in the sidebar; an agent's run still runs,
 *       the row promises no next run, and no fire comes.
 *   W8  Resumed from the schedule's list in the workflow's header, every
 *       surface says nothing of a pause, and the fire comes.
 *   W8b `oh workflow pause` and `oh workflow resume` write the same
 *       pause: `oh workflow list` says paused, the row reads PAUSED with
 *       Resume and promises no next run, and resumed it promises one
 *       again; a second pause and a second resume change nothing and say
 *       so.
 *   W8c `oh workflow stop` cuts a run a person started in the app: the
 *       page says stopped, History holds it by its trigger, and a second
 *       stop finds no run going; an agent's run it cuts is told it was
 *       stopped, in the one sentence a person's Stop gets.
 *   W9  The workflow is set to run on a server and its workspace has
 *       none: the next fire waits — the row's pill reads WAITING, the
 *       header counts it, the line and the workflow's Environments card
 *       say why — and nothing is written, no run added to History.
 *   W10 The pick taken back, the waiting fire runs at its next check and
 *       the row says nothing of the wait.
 *
 * W3 and W4 each wait for the scheduler's own fire, which comes no
 * sooner than 30 s after the row's last write or the last fire: the two
 * quiet stretches are the alarm floor, not a slow step. W7 sits through
 * a whole floor to see that nothing fires, and W8, W9 and W10 each wait
 * for one.
 *
 * Requires `pnpm turbo build --filter=@openheaders/desktop
 * --filter=@openheaders/cli` first. It dials no playground.
 *
 * Seeding: the app boots once to mint its default workspace, quits, its
 * storage gains the collection, the requests, the workflow and its live
 * variable (built and schema-validated by
 * `fixtures/workflow-status-desktop-seed.ts` under the extension
 * package's tsx), and the app relaunches on them.
 */

import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import type { Page } from '@playwright/test';
import { type ElectronApplication, expect, type Locator, test } from '@playwright/test';
import { WorkbenchPage } from '../../../extension/tests/e2e/pages/workbench-page';
import { launchDesktopApp } from './fixtures/launch-app';

const APP_ROOT = path.resolve(__dirname, '../..');
const REPO_ROOT = path.resolve(__dirname, '../../../..');
const CLI_BIN = path.resolve(APP_ROOT, '../cli/dist/cli.js');
// Port etiquette: fresh port off every prior suite (ledger through 22737).
const DAEMON_PORT = 22837;
const DAEMON_URL = `http://127.0.0.1:${DAEMON_PORT}`;
const WORKFLOW_UID = 'e2ewswf1';
// A scheduled fire comes no sooner than 30 s after the row's last write: the wait for one, with room.
const FIRE_WAIT_MS = 45_000;

let electronApp: ElectronApplication;
let workbench: Page;
let userData: string;
let workspaceId: string;
let token: string;
let configHome: string;
let rig: TokenRig;

// ── The rig: a login that always answers, a token the spec can hold ──

interface TokenRig {
  origin: string;
  /** From now on a call for the token is not answered. */
  hold(): void;
  /** Answer every held call, and every call from now on. */
  release(): void;
  close(): Promise<void>;
}

async function startTokenRig(): Promise<TokenRig> {
  let holding = false;
  let issued = 0;
  const held = new Set<http.ServerResponse>();
  const sendJson = (res: http.ServerResponse, body: Record<string, string>): void => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  const sendToken = (res: http.ServerResponse): void => {
    issued += 1;
    sendJson(res, { token: `t-${issued}` });
  };
  const server = http.createServer((req, res) => {
    if (req.url === '/login') {
      sendJson(res, { session: 's-1' });
      return;
    }
    if (req.url === '/token') {
      if (!holding) {
        sendToken(res);
        return;
      }
      // Held until released; a caller that goes away — a stopped run — is forgotten.
      held.add(res);
      res.on('close', () => held.delete(res));
      return;
    }
    res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    origin: `http://127.0.0.1:${port}`,
    hold: () => {
      holding = true;
    },
    release: () => {
      holding = false;
      for (const res of held) sendToken(res);
      held.clear();
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

async function invoke<T>(message: Record<string, unknown>): Promise<T> {
  return (await workbench.evaluate(async (msg) => {
    const bridge = (window as unknown as { oh: { invoke(m: Record<string, unknown>): Promise<unknown> } }).oh;
    return await bridge.invoke(msg);
  }, message)) as T;
}

async function launchApp(): Promise<void> {
  electronApp = await launchDesktopApp(APP_ROOT, userData);
  workbench = await electronApp.firstWindow();
  await expect
    .poll(
      async () => {
        try {
          const res = await invoke<{ activeWorkspaceId: string | null }>({ type: 'getActiveWorkspaceId' });
          return typeof res.activeWorkspaceId === 'string';
        } catch {
          return false;
        }
      },
      { timeout: 45_000 },
    )
    .toBe(true);
}

interface CliRun {
  code: number;
  stdout: string;
  stderr: string;
}

/** One `oh` invocation — env-resolved connection (the CI path) — and its process, for a leg that signals it. */
function startOh(args: string[]): { child: ChildProcess; ended: Promise<CliRun> } {
  const env: Record<string, string> = {
    ...(process.env as Record<string, string>),
    OH_DAEMON_URL: DAEMON_URL,
    OH_TOKEN: token,
    XDG_CONFIG_HOME: configHome,
  };
  const child = spawn(process.execPath, [CLI_BIN, ...args], { env });
  const ended = new Promise<CliRun>((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf-8');
    child.stderr.setEncoding('utf-8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk;
    });
    child.on('error', reject);
    // A process a signal killed has no code: -1, never mistaken for an exit of its own.
    child.on('close', (code) => resolve({ code: code ?? -1, stdout, stderr }));
  });
  return { child, ended };
}

function oh(args: string[]): Promise<CliRun> {
  return startOh(args).ended;
}

// The binary a client's config points at: the electron executable on the built app dir.
const electronBinary = createRequire(__filename)('electron') as string;

interface BridgeSession {
  send(message: Record<string, unknown>): void;
  /** Every JSON line the bridge has written to stdout. */
  answers: Record<string, unknown>[];
  end(): void;
  exited: Promise<number | null>;
}

/** The app's stdio bridge, as an agent's client spawns it. */
function spawnBridge(): BridgeSession {
  const proc = spawn(electronBinary, [APP_ROOT, '--mcp-stdio', '--port', String(DAEMON_PORT), '--token', token]);
  const answers: Record<string, unknown>[] = [];
  createInterface({ input: proc.stdout }).on('line', (line) => {
    try {
      answers.push(JSON.parse(line) as Record<string, unknown>);
    } catch {
      // stray runtime noise on stdout is not protocol traffic
    }
  });
  return {
    send: (message) => {
      proc.stdin.write(`${JSON.stringify(message)}\n`);
    },
    answers,
    end: () => proc.stdin.end(),
    exited: new Promise((resolve) => proc.once('exit', (code) => resolve(code))),
  };
}

/** When the workflow's cache row was last written by a run that passed. */
async function rowExtractedAt(): Promise<number | undefined> {
  const answer = await invoke<{ runs: Array<{ extractedAt?: number }> }>({
    type: 'getLiveCacheForWorkflow',
    workflowUid: WORKFLOW_UID,
    workspaceId,
  });
  return answer.runs[0]?.extractedAt;
}

/**
 * Where the workflow runs on this device, as its "Run workflow on" button
 * keeps a pick: the workspace's slot, through the page's own storage door.
 * `null` takes the pick back.
 */
async function pickPlace(place: 'workspace-server' | null): Promise<void> {
  await workbench.evaluate(
    async ({ key, value }) => {
      const storage = (
        window as unknown as { oh: { storage: { set(write: { key: string; value: unknown }): Promise<unknown> } } }
      ).oh.storage;
      await storage.set({ key, value });
    },
    {
      key: `oh.ws.${workspaceId}.executionPlaces`,
      value: place === null ? {} : { [WORKFLOW_UID]: place },
    },
  );
}

/** How many runs the workflow's History lists. */
function historyRuns(): Promise<number> {
  return workbench.locator('[data-testid^="wf-history-row-"]').filter({ visible: true }).count();
}

// ── Workbench DOM helpers (the shared UI's selectors; visible-scoped —
//    background tabs stay mounted) ───────────────────────────────────

async function showWorkflowsView(): Promise<void> {
  const viewTab = workbench.locator('[data-tool-window="workflows"]').first();
  if ((await viewTab.getAttribute('aria-selected')) !== 'true') {
    await viewTab.click();
  }
  const sectionHeader = workbench
    .getByRole('button', { name: /WORKFLOWS/ })
    .filter({ visible: true })
    .first();
  await sectionHeader.waitFor({ state: 'visible', timeout: 10_000 });
  if ((await sectionHeader.getAttribute('aria-expanded')) !== 'true') {
    await sectionHeader.click();
  }
}

function visible(testId: string): Locator {
  return workbench.getByTestId(testId).filter({ visible: true }).first();
}

/** The Workflow Status window's tab on its dock strip. */
function statusTab(): Locator {
  return workbench.locator('[data-tool-window="workflow-status"][role="tab"]').first();
}

/** The workflow's row in Workflow Status — it has run in one environment, so it has one. */
function statusRow(): Locator {
  return workbench.locator(`[data-testid="wf-status-row"][data-workflow-uid="${WORKFLOW_UID}"]`);
}

function rowRunLine(): Locator {
  return statusRow().getByTestId('wf-status-run-line');
}

/** The row's light: an animation on the row itself, for the two seconds it stands. */
function rowLights(): Promise<number> {
  return statusRow().evaluate((row) => row.getAnimations().length);
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(20_000);

test.beforeAll(async () => {
  test.setTimeout(180_000);
  rig = await startTokenRig();
  userData = await mkdtemp(path.join(tmpdir(), 'oh-workflow-status-desktop-e2e-'));
  configHome = await mkdtemp(path.join(tmpdir(), 'oh-workflow-status-desktop-e2e-config-'));
  await mkdir(path.join(userData, 'data'), { recursive: true });
  await writeFile(
    path.join(userData, 'data', 'settings.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: {
        'oh.settings.user': {
          'mcp.enabled': true,
          'mcp.allowWrite': true,
          'mcp.allowExecute': true,
          'backend.bindPort': DAEMON_PORT,
        },
      },
      secrets: {},
    }),
  );

  // Phase 1: boot once to mint the default workspace and learn its id.
  await launchApp();
  const res = await invoke<{ activeWorkspaceId: string | null }>({ type: 'getActiveWorkspaceId' });
  expect(res.activeWorkspaceId).toBeTruthy();
  workspaceId = res.activeWorkspaceId as string;
  await electronApp.close();

  const seeded = spawnSync(
    'pnpm',
    [
      '--filter',
      '@openheaders/extension',
      'exec',
      'tsx',
      path.join(__dirname, 'fixtures/workflow-status-desktop-seed.ts'),
    ],
    {
      cwd: REPO_ROOT,
      env: { ...process.env, OH_E2E_RIG_ORIGIN: rig.origin, OH_E2E_WORKSPACE_ID: workspaceId },
      encoding: 'utf-8',
    },
  );
  expect(seeded.status, seeded.stderr).toBe(0);
  const storagePath = path.join(userData, 'data', 'settings.json');
  const envelope = JSON.parse(await readFile(storagePath, 'utf-8')) as { values: Record<string, unknown> };
  Object.assign(envelope.values, JSON.parse(seeded.stdout) as Record<string, unknown>);
  await writeFile(storagePath, JSON.stringify(envelope));

  // Phase 2: relaunch on the seeded slots, the right sidebar closed — Workflow Status with it —
  // open the workflows view, and mint the CLI's token.
  await launchApp();
  await new WorkbenchPage(workbench).collapseRightSidebar();
  await showWorkflowsView();
  await workbench.locator(`[data-item-id="workflow-${WORKFLOW_UID}"]`).waitFor({ state: 'visible', timeout: 15_000 });
  const minted = await invoke<{ ok: boolean; secret?: string }>({
    type: 'oh.daemon.tokens.mint',
    label: 'workflow-status-e2e',
  });
  expect(minted.ok).toBe(true);
  token = minted.secret ?? '';
});

test.afterAll(async () => {
  await electronApp?.close();
  await rig?.close();
});

test('W1 — a run by hand passes, and the workflow has its row in Workflow Status, at rest', async () => {
  await workbench.locator(`[data-item-id="workflow-${WORKFLOW_UID}"]`).click();
  await visible('wf-run-empty').waitFor({ state: 'visible' });
  await visible('wf-run').click();
  await expect(visible('wf-view')).toHaveAttribute('data-run-verdict', 'passed', { timeout: 10_000 });
  await expect(visible('wf-header-status')).toHaveText('Passed');
  await expect(visible('wf-header-stop-link')).toHaveCount(0);

  await statusTab().click();
  await expect(statusTab()).toHaveAttribute('aria-selected', 'true');
  await expect(statusRow()).toHaveCount(1);
  await expect(statusRow()).toContainText('Token');
  await expect(statusRow()).toContainText('HEALTHY');
  await expect(statusRow().getByTestId('wf-status-run')).toHaveText('Run now');
  await expect(rowRunLine()).toHaveCount(0);

  // Closed again: the header's words have a window to bring to the front.
  await statusTab().click();
  await expect(statusRow()).toBeHidden();
});

test('W2 — an agent’s run goes: the header leads to the row, lit; the row’s Stop cuts it, and oh says stopped and exits 1', async () => {
  rig.hold();
  const run = oh(['run', 'workflow', 'Token']);

  // The header's own button stops a run by hand alone: for this one it says where its Stop is.
  await expect(visible('wf-header-status')).toHaveText('Running, 1 of 2 done');
  await expect(visible('wf-run')).toBeVisible();
  await expect(statusRow()).toBeHidden();
  await visible('wf-header-stop-link').click();

  await expect(statusTab()).toHaveAttribute('aria-selected', 'true');
  await expect(statusRow()).toBeVisible();
  await expect.poll(rowLights, { timeout: 1_500 }).toBeGreaterThan(0);
  await expect(rowRunLine()).toHaveText('Running, 1 of 2 done · Agent');
  await expect(rowRunLine()).toHaveAttribute('data-run-state', 'going');
  // The light is two seconds long.
  await expect.poll(rowLights, { timeout: 4_000 }).toBe(0);

  await statusRow().getByTestId('wf-status-stop').click();
  const ended = await run;
  expect(ended.code, ended.stdout).toBe(1);
  expect(ended.stderr).toContain('oh: stopped — The run was stopped at step token. Nothing was written.');

  await expect(rowRunLine()).toHaveText('Stopped at token');
  await expect(rowRunLine()).toHaveAttribute('data-run-state', 'stopped');
  await expect(statusRow().getByTestId('wf-status-run')).toHaveText('Run now');
  // An agent's run is no schedule's fire: nothing is tried again.
  await expect(statusRow()).not.toContainText('runs again shortly');
  await expect(visible('wf-header-status')).toHaveText('Stopped at token');
  await expect(visible('wf-header-stop-link')).toHaveCount(0);
});

test('W3 — a scheduled fire goes: the row says so; stopped, it says where and that it runs again', async () => {
  test.setTimeout(FIRE_WAIT_MS + 20_000);
  // The quiet stretch: the schedule's own fire, 30 s after the row's last write.
  await expect(rowRunLine()).toHaveText('Running, 1 of 2 done · Schedule', { timeout: FIRE_WAIT_MS });
  await expect(rowRunLine()).toHaveAttribute('data-run-state', 'going');
  await expect(statusRow().getByTestId('wf-status-stop')).toHaveText('Stop');
  await expect(visible('wf-header-status')).toHaveText('Running, 1 of 2 done');

  // The window is in front already: the words light the row again.
  await visible('wf-header-stop-link').click();
  await expect.poll(rowLights, { timeout: 1_500 }).toBeGreaterThan(0);

  await statusRow().getByTestId('wf-status-stop').click();
  await expect(rowRunLine()).toHaveText('Stopped at token');
  await expect(rowRunLine()).toHaveAttribute('data-run-state', 'stopped');
  // A stopped fire wrote nothing: the row is still due.
  await expect(statusRow()).toContainText('runs again shortly');
  await expect(statusRow()).toContainText('HEALTHY');
  await expect(statusRow().getByTestId('wf-status-run')).toHaveText('Run now');
  await expect(visible('wf-header-status')).toHaveText('Stopped at token');
  await expect(visible('wf-header-stop-link')).toHaveCount(0);
});

test('W4 — the fire was armed again: the next one goes, and once it passes the row says nothing of the stop', async () => {
  test.setTimeout(FIRE_WAIT_MS + 20_000);
  // The quiet stretch: the fire tried again at the alarm floor, 30 s after the cut.
  await expect(rowRunLine()).toHaveText('Running, 1 of 2 done · Schedule', { timeout: FIRE_WAIT_MS });

  rig.release();
  await expect(rowRunLine()).toHaveCount(0);
  await expect(statusRow()).not.toContainText('runs again shortly');
  await expect(statusRow().getByTestId('wf-status-run')).toHaveText('Run now');
  await expect(visible('wf-header-status')).toHaveText('Passed');
});

test('W5 — the caller’s own interrupt: oh exits 130, the run is cut on the host and nothing is written', async () => {
  const written = await rowExtractedAt();
  expect(written).toBeDefined();
  rig.hold();
  const run = startOh(['run', 'workflow', 'Token']);
  await expect(rowRunLine()).toHaveText('Running, 1 of 2 done · Agent');

  run.child.kill('SIGINT');
  const ended = await run.ended;
  expect(ended.code, ended.stderr).toBe(130);
  expect(ended.stderr).toContain('oh: interrupted');
  expect(ended.stdout).toBe('');

  // No person pressed Stop: the caller going away is the same stop.
  await expect(rowRunLine()).toHaveText('Stopped at token');
  await expect(rowRunLine()).toHaveAttribute('data-run-state', 'stopped');
  await expect(statusRow().getByTestId('wf-status-run')).toHaveText('Run now');
  await expect(visible('wf-header-status')).toHaveText('Stopped at token');
  expect(await rowExtractedAt()).toBe(written);

  // The workflow's History holds the cut run as any stopped one, by its trigger.
  await visible('wf-panel-tab-history').click();
  const newest = workbench.locator('[data-testid^="wf-history-row-"]').filter({ visible: true }).first();
  await expect(newest).toHaveAttribute('data-run-verdict', 'stopped');
  await expect(newest).toContainText('Stopped');
  await expect(newest).toContainText('Agent');
});

test('W6 — an agent’s client cancels its call through the stdio bridge: the run is cut, the call answered nothing', async () => {
  const written = await rowExtractedAt();
  const bridge = spawnBridge();
  bridge.send({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: { name: 'workflows_run', arguments: { uid: WORKFLOW_UID } },
  });
  await expect(rowRunLine()).toHaveText('Running, 1 of 2 done · Agent', { timeout: 10_000 });

  bridge.send({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 7, reason: 'cancelled' } });
  await expect(rowRunLine()).toHaveText('Stopped at token');
  await expect(visible('wf-header-status')).toHaveText('Stopped at token');
  expect(await rowExtractedAt()).toBe(written);

  rig.release();
  bridge.end();
  expect(await bridge.exited).toBe(0);
  expect(bridge.answers).toEqual([]);
});

test('W7 — a person pauses the schedule with the row’s Pause: every surface says paused, an agent’s run still runs, and no fire comes', async () => {
  test.setTimeout(FIRE_WAIT_MS + 40_000);
  const rowPause = statusRow().getByTestId('wf-status-pause');
  await expect(rowPause).toHaveText('Pause');
  await rowPause.click();

  // The pause is said wherever the workflow's state is: its row, the count, its header, the sidebar, its card.
  await expect(statusRow().getByTestId('wf-status-paused')).toHaveText('PAUSED');
  await expect(statusRow()).not.toContainText('HEALTHY');
  await expect(statusRow().getByTestId('wf-status-paused-line')).toHaveText(/^paused · /);
  await expect(rowPause).toHaveText('Resume');
  await expect(workbench.getByTestId('wf-status-summary-paused')).toHaveText('1 paused');
  await expect(visible('wf-header-paused')).toHaveText('Paused');
  await expect(workbench.locator(`[data-item-id="workflow-${WORKFLOW_UID}"]`)).toContainText('paused');
  await visible('wf-panel-tab-overview').click();
  await expect(visible('wf-env-paused')).toHaveText(/^paused · /);
  await visible('wf-panel-tab-history').click();

  // An explicit run is no start of the schedule's: it runs, and writes the row.
  const before = (await rowExtractedAt()) ?? 0;
  const ran = await oh(['run', 'workflow', 'Token']);
  expect(ran.code, ran.stderr).toBe(0);
  await expect.poll(rowExtractedAt).toBeGreaterThan(before);
  const written = await rowExtractedAt();

  // A row just written on a 30 s interval says when it runs again — unless its schedule is paused.
  await expect(statusRow()).toContainText('last ');
  await expect(statusRow()).not.toContainText('runs again');

  // The quiet stretch: a whole alarm floor and more, in which the schedule's fire would have come.
  await workbench.waitForTimeout(FIRE_WAIT_MS);
  expect(await rowExtractedAt()).toBe(written);
  await expect(statusRow()).not.toContainText('runs again');
});

test('W8 — resumed from the schedule’s list in the header, nothing says paused and the fire comes: the schedule writes the row again', async () => {
  test.setTimeout(FIRE_WAIT_MS + 30_000);
  const written = (await rowExtractedAt()) ?? 0;

  // The list opens with the pause, and says when it was made.
  await visible('wf-header-schedule').click();
  const resume = workbench.locator('.ant-dropdown:not(.ant-dropdown-hidden)').last().getByTestId('wf-schedule-pause');
  await expect(resume).toContainText('Resume schedule');
  await expect(resume.getByTestId('wf-schedule-pause-when')).toHaveText(/^paused · /);
  await resume.click();

  // The act closes the list, and every surface that said paused says nothing of it.
  await expect(workbench.locator('.ant-dropdown:not(.ant-dropdown-hidden)')).toHaveCount(0);
  await expect(visible('wf-header-paused')).toHaveCount(0);
  await expect(statusRow().getByTestId('wf-status-paused')).toHaveCount(0);
  await expect(statusRow().getByTestId('wf-status-paused-line')).toHaveCount(0);
  await expect(statusRow().getByTestId('wf-status-pause')).toHaveText('Pause');
  await expect(workbench.getByTestId('wf-status-summary-paused')).toHaveCount(0);
  await expect(workbench.locator(`[data-item-id="workflow-${WORKFLOW_UID}"]`)).not.toContainText('paused');

  // The quiet stretch: the row was due all along, so its fire is armed at the alarm floor, 30 s after the resume.
  await expect.poll(rowExtractedAt, { timeout: FIRE_WAIT_MS }).toBeGreaterThan(written);
  const newest = workbench.locator('[data-testid^="wf-history-row-"]').filter({ visible: true }).first();
  await expect(newest).toHaveAttribute('data-run-verdict', 'passed');
  await expect(newest).toContainText('Schedule');
});

test('W8b — oh pauses and resumes the schedule: its list says paused, the row promises no next run, and resumed it promises one again', async () => {
  // A row the schedule just wrote says when it runs again.
  await expect(statusRow()).toContainText('runs again');

  const paused = await oh(['workflow', 'pause', 'Token']);
  expect(paused.code, paused.stderr).toBe(0);
  expect(paused.stdout).toContain(`workflow Token (${WORKFLOW_UID}) → schedule paused`);
  // The pause is the workflow's own field: the page reads the command's as it read the person's.
  await expect(statusRow().getByTestId('wf-status-paused')).toHaveText('PAUSED');
  await expect(statusRow().getByTestId('wf-status-pause')).toHaveText('Resume');
  await expect(statusRow()).not.toContainText('runs again');
  const listed = await oh(['workflow', 'list']);
  expect(listed.stdout).toMatch(/Token {2}2 step\(s\) {2}\(paused\)/);

  // A second pause writes nothing: the first one's time stands.
  const again = await oh(['workflow', 'pause', 'Token']);
  expect(again.code, again.stderr).toBe(0);
  expect(again.stdout).toContain('schedule already paused since');

  const resumed = await oh(['workflow', 'resume', 'Token']);
  expect(resumed.code, resumed.stderr).toBe(0);
  expect(resumed.stdout).toContain(`workflow Token (${WORKFLOW_UID}) → schedule resumed`);
  await expect(statusRow().getByTestId('wf-status-paused')).toHaveCount(0);
  await expect(statusRow().getByTestId('wf-status-pause')).toHaveText('Pause');
  await expect(statusRow()).toContainText('runs again');
  expect((await oh(['workflow', 'list'])).stdout).not.toContain('(paused)');

  const idle = await oh(['workflow', 'resume', 'Token']);
  expect(idle.code, idle.stderr).toBe(0);
  expect(idle.stdout).toContain('schedule was not paused');
});

test('W8c — oh stops a run a person started in the app: the run is cut, the page says stopped, and a second stop finds none', async () => {
  rig.hold();
  await visible('wf-run').click();
  await expect(visible('wf-header-status')).toHaveText('Running, 1 of 2 done');

  const stopped = await oh(['workflow', 'stop', 'Token']);
  expect(stopped.code, stopped.stderr).toBe(0);
  expect(stopped.stdout).toContain(`stopped 1 run(s) of workflow Token (${WORKFLOW_UID}): manual`);

  await expect(visible('wf-header-status')).toHaveText('Stopped at token');
  const newest = workbench.locator('[data-testid^="wf-history-row-"]').filter({ visible: true }).first();
  await expect(newest).toHaveAttribute('data-run-verdict', 'stopped');
  await expect(newest).toContainText('Manual');

  const none = await oh(['workflow', 'stop', 'Token']);
  expect(none.code, none.stderr).toBe(0);
  expect(none.stdout).toContain(`no run of workflow Token (${WORKFLOW_UID}) is going on the daemon host`);

  // A command's stop of an agent's run: its starter is told the one sentence, whoever stopped it.
  const run = oh(['run', 'workflow', 'Token']);
  await expect(visible('wf-header-status')).toHaveText('Running, 1 of 2 done');
  const cut = await oh(['workflow', 'stop', 'Token']);
  expect(cut.code, cut.stderr).toBe(0);
  expect(cut.stdout).toContain(`stopped 1 run(s) of workflow Token (${WORKFLOW_UID}): agent`);
  const ended = await run;
  expect(ended.code, ended.stdout).toBe(1);
  expect(ended.stderr).toContain('oh: stopped — The run was stopped at step token. Nothing was written.');
  rig.release();
});

test('W9 — set to run on a server this workspace has not: the next fire waits, the row says WAITING and why, nothing is written', async () => {
  test.setTimeout(FIRE_WAIT_MS + 20_000);
  const written = await rowExtractedAt();
  const runs = await historyRuns();
  await pickPlace('workspace-server');

  // The quiet stretch: the schedule's next fire, 30 s after the row's last write — it finds the place away.
  const pill = statusRow().getByTestId('wf-status-waiting');
  await expect(pill).toHaveText('WAITING', { timeout: FIRE_WAIT_MS });
  await expect(statusRow()).not.toContainText('HEALTHY');
  await expect(workbench.getByTestId('wf-status-summary-waiting')).toHaveText('1 waiting');
  const sentence = /^Waiting \d+s for a server · this workspace has none$/;
  await expect(statusRow().getByTestId('wf-status-wait-line')).toHaveText(sentence);

  // A wait is no run: no failure and no sentence of a refusal on the row, the value as it was, History as it was.
  await expect(statusRow()).not.toContainText('failures');
  await expect(statusRow()).not.toContainText('set to run');
  expect(await rowExtractedAt()).toBe(written);
  expect(await historyRuns()).toBe(runs);

  // The workflow's own panel says the row's sentence, on its Environments card.
  await visible('wf-panel-tab-overview').click();
  await expect(visible('wf-env-wait')).toHaveText(sentence);
});

test('W10 — the pick taken back: the waiting fire runs at its next check, and the row says nothing of the wait', async () => {
  test.setTimeout(FIRE_WAIT_MS + 20_000);
  const written = (await rowExtractedAt()) ?? 0;
  await pickPlace(null);

  // The quiet stretch: a waiting fire is checked again at the alarm floor, 30 s after the last.
  await expect.poll(rowExtractedAt, { timeout: FIRE_WAIT_MS }).toBeGreaterThan(written);
  await expect(statusRow().getByTestId('wf-status-waiting')).toHaveCount(0);
  await expect(statusRow().getByTestId('wf-status-wait-line')).toHaveCount(0);
  await expect(workbench.getByTestId('wf-status-summary-waiting')).toHaveCount(0);
  await expect(statusRow()).toContainText('HEALTHY');
});
