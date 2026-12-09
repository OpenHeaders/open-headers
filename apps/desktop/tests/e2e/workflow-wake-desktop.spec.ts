/**
 * A scheduled run that waits for its place, and its wake at a reconnect —
 * on the desktop app joined to a server, through the REAL spine: the
 * built app's own scheduler, its client's own redial, a spawned headless
 * server this spec stops and starts.
 *
 * The workflow is Token — `login`, then `token` — on a 30 s interval, the
 * shortest a schedule takes, over a rig this spec hosts and counts: what
 * reaches it is every call either host made.
 *
 *   K1  The server picked by a click on the place button: a run by hand
 *       passes through it, and the workflow has its row in Workflow
 *       Status, at rest.
 *   K2  The server stopped: the next fire waits — the row's pill reads
 *       WAITING, the header counts it, the line says it waits for the
 *       server, not connected — nothing reaches the rig and no run is
 *       added to History.
 *   K3  The server back: the waiting run goes at the reconnect, long
 *       before the row's own next check — one scheduled run in History,
 *       its two calls at the rig, its step sent from the server, and the
 *       row says nothing of the wait.
 *
 * K2 waits for the scheduler's own fire, which comes no sooner than 30 s
 * after the row's last write: the quiet stretch is the alarm floor, not a
 * slow step. A waiting row is checked again 30 s after its first wait
 * (the status spec's W10); K3 brings the server back seconds into the
 * wait, so a run that comes before that check is the reconnect's.
 *
 * The join makes the server's workspace the app's active one, and the
 * app's scheduler covers its active workspace alone. While the server is
 * up it fires the same schedule itself and its value reaches the app's
 * row; K2 stops it before its own first fire, 30 s after its boot.
 *
 * The app starts four calls to the rig's one origin inside a minute —
 * K1's two and the wake's two — of the five a host may.
 *
 * Requires `pnpm turbo build --filter=@openheaders/desktop
 * --filter=@openheaders/daemon` first. It dials no playground.
 *
 * Seeding: the server boots once to mint its workspace (a marker MCP
 * write), then its storage gains the collection, the requests, the
 * workflow and its live variable of the status spec
 * (`fixtures/workflow-status-desktop-seed.ts`, under the extension
 * package's tsx) and the server reboots on them; the app's join
 * replicates them down.
 */

import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type ElectronApplication, expect, type Locator, type Page, test } from '@playwright/test';
import { WorkbenchPage } from '../../../extension/tests/e2e/pages/workbench-page';
import { launchDesktopApp } from './fixtures/launch-app';

const APP_ROOT = path.resolve(__dirname, '../..');
const REPO_ROOT = path.resolve(APP_ROOT, '../..');
const DAEMON_MAIN = path.join(REPO_ROOT, 'apps/daemon/dist/main.js');
const SERVER_SEED = path.join(__dirname, 'fixtures/workflow-status-desktop-seed.ts');
const electronBinary = createRequire(path.join(REPO_ROOT, 'packages/oracle-host-node/package.json'))(
  'electron',
) as string;

// Port etiquette: fresh ports off every prior suite (ledger through 23038).
const SERVER_PORT = 23137;
const APP_PORT = 23138;
const SERVER_MCP_URL = `http://127.0.0.1:${SERVER_PORT}/mcp`;
const APP_MCP_URL = `http://127.0.0.1:${APP_PORT}/mcp`;
const WORKFLOW_UID = 'e2ewswf1';
// The place button reads the record's label; what the server stamps on a step it answered is its own name.
const BACKEND_LABEL = 'workflow wake e2e server';
const SERVER_NAME = 'Rig Server';
// A scheduled fire comes no sooner than 30 s after the row's last write: the wait for one, with room.
const FIRE_WAIT_MS = 45_000;
// A waiting row's own next check comes 30 s after its first wait; the app's client redials a lost
// server every 6 s at most. A run this soon after the wait began is the reconnect's.
const WAKE_WITHIN_MS = 20_000;

const INITIALIZE_PARAMS = {
  protocolVersion: '2025-06-18',
  capabilities: {},
  clientInfo: { name: 'openheaders-workflow-wake-desktop-e2e', version: '0.0.0' },
};

let server: ChildProcess | undefined;
let serverExited: Promise<number | null> | undefined;
let serverDataDir: string;
let serverToken: string;
let workspaceId: string;
let electronApp: ElectronApplication;
let workbench: Page;
let rig: CountingRig;
const serverLog: string[] = [];

// ── The rig: a login and a token that always answer, every call counted ──

interface CountingRig {
  origin: string;
  /** The path of every call that reached the rig, in order. */
  calls: string[];
  close(): Promise<void>;
}

async function startCountingRig(): Promise<CountingRig> {
  const calls: string[] = [];
  const listener = http.createServer((req, res) => {
    calls.push(req.url ?? '');
    if (req.url !== '/login' && req.url !== '/token') {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(req.url === '/login' ? { session: 's-1' } : { token: `t-${calls.length}` }));
  });
  await new Promise<void>((resolve) => listener.listen(0, '127.0.0.1', resolve));
  const { port } = listener.address() as AddressInfo;
  return {
    origin: `http://127.0.0.1:${port}`,
    calls,
    close: () =>
      new Promise<void>((resolve) => {
        listener.closeAllConnections();
        listener.close(() => resolve());
      }),
  };
}

// ── The server ──────────────────────────────────────────────────────

function spawnServer(): void {
  server = spawn(
    electronBinary,
    [
      DAEMON_MAIN,
      '--config',
      path.join(serverDataDir, 'daemon.json'),
      '--data-dir',
      serverDataDir,
      '--bind-address',
      '127.0.0.1',
      '--egress-allow-own-machine',
      '--bind-port',
      String(SERVER_PORT),
    ],
    { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } },
  );
  for (const stream of [server.stdout, server.stderr]) {
    stream?.on('data', (chunk: Buffer) => serverLog.push(chunk.toString()));
  }
  const child = server;
  serverExited = new Promise((resolve) => child.once('exit', (code) => resolve(code)));
}

async function waitServerHealthy(): Promise<void> {
  await expect
    .poll(
      async () => {
        try {
          return (await fetch(`http://127.0.0.1:${SERVER_PORT}/healthz`)).status;
        } catch {
          return 0;
        }
      },
      { timeout: 20_000 },
    )
    .toBe(200);
}

async function stopServer(): Promise<void> {
  if (server && server.exitCode === null) {
    server.kill('SIGTERM');
    await serverExited;
  }
  server = undefined;
}

async function mcp(url: string, token: string, method: string, params: Record<string, unknown>) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  expect(response.status).toBe(200);
  return (await response.json()) as Record<string, unknown>;
}

async function callTool(
  url: string,
  token: string,
  name: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const json = await mcp(url, token, 'tools/call', { name, arguments: args });
  const result = json.result as { isError?: boolean; content: Array<{ text: string }> };
  expect(result.isError, result.content[0]?.text).toBeFalsy();
  return JSON.parse(result.content[0]?.text ?? '{}') as Record<string, unknown>;
}

// ── The app ─────────────────────────────────────────────────────────

async function invoke<T>(message: Record<string, unknown>): Promise<T> {
  return (await workbench.evaluate(async (msg) => {
    const bridge = (window as unknown as { oh: { invoke(m: Record<string, unknown>): Promise<unknown> } }).oh;
    return await bridge.invoke(msg);
  }, message)) as T;
}

async function activeWorkspaceId(): Promise<string | null> {
  try {
    return (await invoke<{ activeWorkspaceId: string | null }>({ type: 'getActiveWorkspaceId' })).activeWorkspaceId;
  } catch {
    return null;
  }
}

interface CacheRow {
  extractedAt?: number;
  placeWait?: { since: number };
}

/** The workflow's cache row on the app, as its Workflow Status row reads it. */
async function cacheRow(): Promise<CacheRow | undefined> {
  const answer = await invoke<{ runs: CacheRow[] }>({
    type: 'getLiveCacheForWorkflow',
    workflowUid: WORKFLOW_UID,
    workspaceId,
  });
  return answer.runs[0];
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

function placePicker(): Locator {
  return workbench.getByTestId('execution-place-popover').filter({ visible: true });
}

/** The Workflow Status window's tab on its dock strip. */
function statusTab(): Locator {
  return workbench.locator('[data-tool-window="workflow-status"][role="tab"]').first();
}

function statusRow(): Locator {
  return workbench.locator(`[data-testid="wf-status-row"][data-workflow-uid="${WORKFLOW_UID}"]`);
}

function historyRows(): Locator {
  return workbench.locator('[data-testid^="wf-history-row-"]').filter({ visible: true });
}

/** How many runs the workflow's History lists. */
function historyRuns(): Promise<number> {
  return historyRows().count();
}

/** The "Sent from" tag on a step's Last run card, the step opened by its node on the graph and its panel to that tab. */
async function lastRunTagOf(stepId: string): Promise<Locator> {
  await visible('wf-graph-fit').click();
  await visible(`wf-graph-node-${stepId}`).click();
  const tab = visible('wf-step-tab-last-run');
  await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  return workbench.getByTestId('wf-step-last-run').filter({ visible: true }).getByTestId('oh-response-executed-on');
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async () => {
  test.setTimeout(180_000);
  rig = await startCountingRig();

  // The server: named by its config file, an operator token pre-seeded.
  serverDataDir = await mkdtemp(path.join(tmpdir(), 'oh-workflow-wake-desktop-e2e-server-'));
  serverToken = `oh_${randomBytes(32).toString('base64url')}`;
  await writeFile(path.join(serverDataDir, 'daemon.json'), JSON.stringify({ serverName: SERVER_NAME }));
  await writeFile(
    path.join(serverDataDir, 'storage.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: {
        'oh.settings.user': { 'mcp.enabled': true, 'mcp.allowWrite': true },
        'oh.daemonAuthTokens': [
          {
            id: 'workflow-wake-desktop-e2e-token',
            tokenHash: createHash('sha256').update(serverToken).digest('hex'),
            label: 'workflow wake desktop e2e',
            createdAt: Date.now(),
            lastUsedAt: null,
            revokedAt: null,
          },
        ],
      },
      secrets: {},
    }),
  );

  // Boot once to mint the workspace and learn its id, then reboot on the seeded slots.
  spawnServer();
  await waitServerHealthy();
  await mcp(SERVER_MCP_URL, serverToken, 'initialize', INITIALIZE_PARAMS);
  await callTool(SERVER_MCP_URL, serverToken, 'rules_create', {
    rule: {
      name: 'Workflow wake desktop marker rule',
      type: 'header',
      enabled: false,
      published: false,
      conditions: [{ type: 'url-filter', values: ['https://api.openheaders.io/*'] }],
      action: {
        requestHeaders: [{ operation: 'override', headerName: 'X-Workflow-Wake-Desktop', value: 'marker' }],
        responseHeaders: [],
      },
    },
  });
  const workspaces = await callTool(SERVER_MCP_URL, serverToken, 'workspaces_list', {});
  const first = (workspaces.workspaces as Array<{ id: string }>)[0];
  expect(first).toBeTruthy();
  workspaceId = first.id;

  await stopServer();
  const seeded = spawnSync('pnpm', ['--filter', '@openheaders/extension', 'exec', 'tsx', SERVER_SEED], {
    cwd: REPO_ROOT,
    env: { ...process.env, OH_E2E_RIG_ORIGIN: rig.origin, OH_E2E_WORKSPACE_ID: workspaceId },
    encoding: 'utf-8',
  });
  expect(seeded.status, seeded.stderr).toBe(0);
  const storagePath = path.join(serverDataDir, 'storage.json');
  const envelope = JSON.parse(await readFile(storagePath, 'utf-8')) as { values: Record<string, unknown> };
  Object.assign(envelope.values, JSON.parse(seeded.stdout) as Record<string, unknown>);
  await writeFile(storagePath, JSON.stringify(envelope));
  spawnServer();
  await waitServerHealthy();

  // The app, its agent door open for the join's read.
  const userData = await mkdtemp(path.join(tmpdir(), 'oh-workflow-wake-desktop-e2e-'));
  await mkdir(path.join(userData, 'data'), { recursive: true });
  await writeFile(
    path.join(userData, 'data', 'settings.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: {
        'oh.settings.user': {
          'mcp.enabled': true,
          'backend.bindPort': APP_PORT,
        },
      },
      secrets: {},
    }),
  );
  electronApp = await launchDesktopApp(APP_ROOT, userData);
  workbench = await electronApp.firstWindow();
  await expect.poll(async () => typeof (await activeWorkspaceId()), { timeout: 45_000 }).toBe('string');
  const minted = await invoke<{ ok: boolean; secret?: string }>({
    type: 'oh.daemon.tokens.mint',
    label: 'workflow-wake-e2e',
  });
  expect(minted.ok).toBe(true);
  const appToken = minted.secret ?? '';

  // The join: one backend record through the window's storage bridge; the server's workspace syncs down.
  await workbench.evaluate(
    async ({ value }) => {
      const storage = (
        window as unknown as { oh: { storage: { set(write: { key: string; value: unknown }): Promise<unknown> } } }
      ).oh.storage;
      await storage.set({ key: 'oh.backends', value });
    },
    {
      value: [
        {
          id: '01980000-0000-7000-8000-0000000f10cf',
          label: BACKEND_LABEL,
          url: `ws://127.0.0.1:${SERVER_PORT}`,
          authToken: serverToken,
          autoConnect: true,
          enabled: true,
          addedAt: new Date().toISOString(),
          lastConnectedAt: null,
        },
      ],
    },
  );
  await expect
    .poll(
      async () => {
        const listed = await callTool(APP_MCP_URL, appToken, 'workspaces_list', {});
        return (listed.workspaces as Array<{ id: string }>).map((workspace) => workspace.id);
      },
      { timeout: 15_000 },
    )
    .toContain(workspaceId);
  // A first join takes the server's workspace as the app's active one: the one its scheduler covers.
  await expect.poll(activeWorkspaceId, { timeout: 10_000 }).toBe(workspaceId);

  // The window on the server's workspace — the per-tab binding, read at the page's boot.
  await workbench.evaluate((id) => {
    window.location.hash = `/ws/${id}`;
  }, workspaceId);
  await workbench.reload();
  await new WorkbenchPage(workbench).collapseRightSidebar();
  await showWorkflowsView();
  await workbench.locator(`[data-item-id="workflow-${WORKFLOW_UID}"]`).waitFor({ state: 'visible', timeout: 15_000 });
});

test.afterAll(async () => {
  await electronApp?.close();
  await stopServer();
  await rig?.close();
  if (test.info().status !== test.info().expectedStatus) {
    console.log(`server log:\n${serverLog.join('')}`);
  }
});

test('K1 — the server picked by a click: a run by hand passes through it, and the workflow has its row, at rest', async () => {
  await workbench.locator(`[data-item-id="workflow-${WORKFLOW_UID}"]`).click();
  await visible('wf-view').waitFor({ state: 'visible' });
  const button = visible('execution-place-chip');
  await button.click();
  await expect(placePicker()).toContainText('Run workflow on');
  // A pick is kept after a read of the device's slot, so the option turns a moment after the press.
  const option = placePicker().locator('[data-testid="execution-place-option"][data-role="workspace-server"]');
  await option.click();
  await expect(option).toBeChecked();
  await expect(button).toHaveAttribute('aria-label', `Runs remotely: on ${BACKEND_LABEL}`);
  await button.click();
  await expect(placePicker()).toHaveCount(0);

  await visible('wf-run').click();
  await expect(visible('wf-view')).toHaveAttribute('data-run-verdict', 'passed', { timeout: 10_000 });
  expect(rig.calls).toEqual(['/login', '/token']);

  await statusTab().click();
  await expect(statusTab()).toHaveAttribute('aria-selected', 'true');
  await expect(statusRow()).toHaveCount(1);
  await expect(statusRow()).toContainText('HEALTHY');
  await visible('wf-panel-tab-history').click();
  await expect.poll(historyRuns).toBe(1);
});

test('K2 — the server stopped: the next fire waits — WAITING, for the server, not connected — nothing reaches the rig, no run is added', async () => {
  test.setTimeout(FIRE_WAIT_MS + 20_000);
  const written = (await cacheRow())?.extractedAt;
  expect(written).toBeDefined();
  await stopServer();
  const calls = rig.calls.length;

  // The quiet stretch: the schedule's next fire, 30 s after the row's last write — it finds the server away.
  const pill = statusRow().getByTestId('wf-status-waiting');
  await expect(pill).toHaveText('WAITING', { timeout: FIRE_WAIT_MS });
  await expect(statusRow()).not.toContainText('HEALTHY');
  await expect(workbench.getByTestId('wf-status-summary-waiting')).toHaveText('1 waiting');
  await expect(statusRow().getByTestId('wf-status-wait-line')).toHaveText(
    /^Waiting \d+s for the server · not connected$/,
  );

  // A wait is no run: nothing was sent from either host, no failure on the row, the value and History as they were.
  expect(rig.calls.length).toBe(calls);
  await expect(statusRow()).not.toContainText('failures');
  expect((await cacheRow())?.extractedAt).toBe(written);
  expect(await historyRuns()).toBe(1);
});

test('K3 — the server back: the waiting run goes at the reconnect, long before the row’s own next check, and the row says nothing of the wait', async () => {
  const since = (await cacheRow())?.placeWait?.since;
  expect(since).toBeDefined();
  const calls = rig.calls.length;
  spawnServer();
  await waitServerHealthy();

  // The mark is lifted by the fire that finds the server back: the app's client redials, its slot turns
  // connected, and the waiting row fires then — not at its own check, 30 s after the wait began.
  await expect.poll(async () => (await cacheRow())?.placeWait, { timeout: 15_000 }).toBeUndefined();
  expect(Date.now() - (since ?? 0)).toBeLessThan(WAKE_WITHIN_MS);

  await expect.poll(historyRuns).toBe(2);
  const newest = historyRows().first();
  await expect(newest).toHaveAttribute('data-run-verdict', 'passed');
  await expect(newest).toContainText('Schedule');
  // One run, its two calls — the server, just back, fires nothing of its own for 30 s.
  expect(rig.calls.slice(calls)).toEqual(['/login', '/token']);

  await expect(statusRow().getByTestId('wf-status-waiting')).toHaveCount(0);
  await expect(statusRow().getByTestId('wf-status-wait-line')).toHaveCount(0);
  await expect(workbench.getByTestId('wf-status-summary-waiting')).toHaveCount(0);
  await expect(statusRow()).toContainText('HEALTHY');
  await expect(await lastRunTagOf('token')).toHaveText(`Sent from ${SERVER_NAME}`);
});
