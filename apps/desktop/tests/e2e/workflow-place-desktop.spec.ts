/**
 * A workflow's place on the desktop app joined to a server — "Run
 * workflow on" proven across two real hosts: the built app joins a
 * spawned headless server as a client (the `daemon-desktop-client`
 * idiom: one backend record through the window's storage bridge), the
 * server's workspace syncs down with its requests and workflows, and a
 * run the app starts — a press, an agent's call — opens every step's
 * connection at the server while the runner, the window and the captures
 * stay in the app. The server goes by a name of its own, so what it
 * answered is told from this computer.
 *
 *   J1  A workflow of calls: the server picked by a click on the place
 *       button is kept on this device at once; the run passes and its
 *       call says the server sent it.
 *   J2  A workflow that listens: with the server picked the listen and
 *       the call each say the server sent them, the wait no host.
 *   C1  `oh run workflow` against the app follows the pick: its lines for
 *       the listen and the call end "sent from" the server.
 *   C2  The JSON report's rows carry the server on those two steps alone.
 *
 * Every call goes to the playground's one origin: J1, J2, C1 and C2 are
 * the four that call. A leg added here that calls counts against the
 * five a host starts to an origin inside a minute.
 *
 * Requires `pnpm turbo build --filter=@openheaders/desktop
 * --filter=@openheaders/cli --filter=@openheaders/daemon` first; the
 * playground boots as Playwright's webServer.
 *
 * Seeding: the server boots once to mint its workspace (a marker MCP
 * write), then its storage gains the collection, the requests and the
 * workflows of the delegated MQTT spec (its seed, under the extension
 * package's tsx) and the server reboots on them; the app's join
 * replicates them down.
 */

import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type ElectronApplication, expect, type Locator, type Page, test } from '@playwright/test';
import { WorkbenchPage } from '../../../extension/tests/e2e/pages/workbench-page';
import { launchDesktopApp } from './fixtures/launch-app';

const APP_ROOT = path.resolve(__dirname, '../..');
const REPO_ROOT = path.resolve(APP_ROOT, '../..');
const CLI_BIN = path.resolve(APP_ROOT, '../cli/dist/cli.js');
const DAEMON_MAIN = path.join(REPO_ROOT, 'apps/daemon/dist/main.js');
const SERVER_SEED = path.join(REPO_ROOT, 'apps/extension/tests/e2e/fixtures/mqtt-delegated-seed.ts');
const electronBinary = createRequire(path.join(REPO_ROOT, 'packages/oracle-host-node/package.json'))(
  'electron',
) as string;

// Port etiquette: fresh ports off every prior suite (ledger through 22938).
const SERVER_PORT = 23037;
const APP_PORT = 23038;
const SERVER_MCP_URL = `http://127.0.0.1:${SERVER_PORT}/mcp`;
const APP_URL = `http://127.0.0.1:${APP_PORT}`;
// The playground webServer: the device api, and the probe broker's TCP listener.
const DEVICES_ORIGIN = 'http://127.0.0.1:3000';
const MQTT_PROBE_PORT = 3131;
// The place button reads the record's label; what the server stamps on a step it answered is its own name.
const BACKEND_LABEL = 'workflow place e2e server';
const SERVER_NAME = 'Rig Server';
const SENT_FROM = `Sent from ${SERVER_NAME}`;

const INITIALIZE_PARAMS = {
  protocolVersion: '2025-06-18',
  capabilities: {},
  clientInfo: { name: 'openheaders-workflow-place-desktop-e2e', version: '0.0.0' },
};

let server: ChildProcess | undefined;
let serverExited: Promise<number | null> | undefined;
let serverDataDir: string;
let serverToken: string;
let workspaceId: string;
let electronApp: ElectronApplication;
let workbench: Page;
let appToken: string;
let configHome: string;
const serverLog: string[] = [];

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

/** This device's picks, as kept under the workspace: a uid → a place. */
function keptPlaces(): Promise<unknown> {
  return workbench.evaluate(async (key) => {
    const storage = (
      window as unknown as { oh: { storage: { get(read: { key: string }): Promise<{ value: unknown }> } } }
    ).oh.storage;
    return (await storage.get({ key })).value;
  }, `oh.ws.${workspaceId}.executionPlaces`);
}

interface CliRun {
  code: number;
  stdout: string;
  stderr: string;
}

/** One `oh` invocation against the app — env-resolved connection (the CI path). */
function oh(args: string[]): Promise<CliRun> {
  const env: Record<string, string> = {
    ...(process.env as Record<string, string>),
    OH_DAEMON_URL: APP_URL,
    OH_TOKEN: appToken,
    XDG_CONFIG_HOME: configHome,
  };
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [CLI_BIN, ...args], { env });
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
    child.on('close', (code) => resolve({ code: code ?? -1, stdout, stderr }));
  });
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

function runRow(stepId: string): Locator {
  return workbench.getByTestId(`wf-run-row-${stepId}`).filter({ visible: true }).first();
}

function placePicker(): Locator {
  return workbench.getByTestId('execution-place-popover').filter({ visible: true });
}

/**
 * Pick the server in the open picker. A pick is kept after a read of the
 * device's slot, so the option turns a moment after the press.
 */
async function pickServer(): Promise<void> {
  const option = placePicker().locator('[data-testid="execution-place-option"][data-role="workspace-server"]');
  await option.click();
  await expect(option).toBeChecked();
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

/** Open a workflow nothing is picked for, pick the server on its place button and close the picker. */
async function openAndPickServer(uid: string): Promise<void> {
  await workbench.locator(`[data-item-id="workflow-${uid}"]`).click();
  await visible('wf-view').waitFor({ state: 'visible' });
  const button = visible('execution-place-chip');
  // Nothing picked: the app opens every step's connection itself, the server beside it.
  await expect(button).toHaveAttribute('aria-label', 'Runs locally: in the desktop app');
  await button.click();
  await expect(placePicker()).toContainText('Run workflow on');
  await pickServer();
  await expect(button).toHaveAttribute('aria-label', `Runs remotely: on ${BACKEND_LABEL}`);
  await button.click();
  await expect(placePicker()).toHaveCount(0);
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async () => {
  test.setTimeout(180_000);

  // The server: named by its config file, an operator token pre-seeded.
  serverDataDir = await mkdtemp(path.join(tmpdir(), 'oh-workflow-place-desktop-e2e-server-'));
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
            id: 'workflow-place-desktop-e2e-token',
            tokenHash: createHash('sha256').update(serverToken).digest('hex'),
            label: 'workflow place desktop e2e',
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
      name: 'Workflow place desktop marker rule',
      type: 'header',
      enabled: false,
      published: false,
      conditions: [{ type: 'url-filter', values: ['https://api.openheaders.io/*'] }],
      action: {
        requestHeaders: [{ operation: 'override', headerName: 'X-Workflow-Place-Desktop', value: 'marker' }],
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
    env: {
      ...process.env,
      OH_E2E_DEVICES_ORIGIN: DEVICES_ORIGIN,
      OH_E2E_MQTT_PORT: String(MQTT_PROBE_PORT),
      OH_E2E_WORKSPACE_ID: workspaceId,
    },
    encoding: 'utf-8',
  });
  expect(seeded.status, seeded.stderr).toBe(0);
  const storagePath = path.join(serverDataDir, 'storage.json');
  const envelope = JSON.parse(await readFile(storagePath, 'utf-8')) as { values: Record<string, unknown> };
  Object.assign(envelope.values, JSON.parse(seeded.stdout) as Record<string, unknown>);
  await writeFile(storagePath, JSON.stringify(envelope));
  spawnServer();
  await waitServerHealthy();

  // The app, its agent door open for `oh run`.
  const userData = await mkdtemp(path.join(tmpdir(), 'oh-workflow-place-desktop-e2e-'));
  configHome = await mkdtemp(path.join(tmpdir(), 'oh-workflow-place-desktop-e2e-config-'));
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
          'backend.bindPort': APP_PORT,
        },
      },
      secrets: {},
    }),
  );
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
  const minted = await invoke<{ ok: boolean; secret?: string }>({
    type: 'oh.daemon.tokens.mint',
    label: 'workflow-place-e2e',
  });
  expect(minted.ok).toBe(true);
  appToken = minted.secret ?? '';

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
          id: '01980000-0000-7000-8000-0000000f10ce',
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
        const listed = await callTool(`${APP_URL}/mcp`, appToken, 'workspaces_list', {});
        return (listed.workspaces as Array<{ id: string }>).map((workspace) => workspace.id);
      },
      { timeout: 15_000 },
    )
    .toContain(workspaceId);

  // The window on the server's workspace — the per-tab binding, read at the page's boot.
  await workbench.evaluate((id) => {
    window.location.hash = `/ws/${id}`;
  }, workspaceId);
  await workbench.reload();
  await new WorkbenchPage(workbench).collapseRightSidebar();
  await showWorkflowsView();
  await workbench.locator('[data-item-id="workflow-e2emqwf1"]').waitFor({ state: 'visible', timeout: 15_000 });
});

test.afterAll(async () => {
  await electronApp?.close();
  await stopServer();
  if (test.info().status !== test.info().expectedStatus) {
    console.log(`server log:\n${serverLog.join('')}`);
  }
});

// ── A pick by the place button, and the run that follows it ─────────

test('J1 — a workflow of calls: the server picked by a click is kept on this device at once, the run passes and its call says the server sent it', async () => {
  await openAndPickServer('e2emqwf2');
  await expect.poll(keptPlaces).toEqual({ e2emqwf2: 'workspace-server' });

  await visible('wf-run').click();
  await expect(visible('wf-view')).toHaveAttribute('data-run-verdict', 'passed', { timeout: 10_000 });
  await expect(runRow('reboot')).toContainText('202');
  await expect(await lastRunTagOf('reboot')).toHaveText(SENT_FROM);
});

test('J2 — a workflow that listens: with the server picked the listen and the call each say the server sent them, the wait no host', async () => {
  await openAndPickServer('e2emqwf1');
  await expect.poll(keptPlaces).toEqual({ e2emqwf2: 'workspace-server', e2emqwf1: 'workspace-server' });

  await visible('wf-run').click();
  await expect(visible('wf-view')).toHaveAttribute('data-run-verdict', 'passed', { timeout: 10_000 });
  await expect(runRow('probe')).toContainText('Ready in');
  await expect(runRow('reboot')).toContainText('202');
  await expect(runRow('status')).toContainText('Matched after');

  await expect(await lastRunTagOf('probe')).toHaveText(SENT_FROM);
  await expect(await lastRunTagOf('reboot')).toHaveText(SENT_FROM);
  // A Wait reads the listen's session and sends nothing of its own: its card, open to its message, says no host.
  const waitTag = await lastRunTagOf('status');
  await expect(visible('wf-run-message')).toBeVisible();
  await expect(waitTag).toHaveCount(0);
});

// ── `oh run workflow` against the app: the report says who sent a step ──

test('C1 — oh run workflow follows the pick: its lines for the listen and the call end sent from the server, the wait’s says no host', async () => {
  const run = await oh(['run', 'workflow', 'Device reboot over tcp', '--workspace', workspaceId]);
  expect(run.code, run.stderr).toBe(0);
  const line = (step: string) =>
    run.stdout.split('\n').find((each) => each.startsWith('pass') && each.includes(step)) ?? '';
  expect(line('listen probe')).toBe(`pass  listen probe · sent from ${SERVER_NAME}`);
  expect(line('reboot')).toBe(`pass  reboot · sent from ${SERVER_NAME}`);
  expect(line('expect status')).toBe('pass  expect status');
});

test('C2 — the JSON report’s rows carry the server on the listen and the call alone', async () => {
  const run = await oh(['run', 'workflow', 'Device reboot over tcp', '--workspace', workspaceId, '--json']);
  expect(run.code, run.stderr).toBe(0);
  const report = JSON.parse(run.stdout) as { items: Array<{ name: string; status: string; executedOn?: unknown }> };
  const row = (name: string) => report.items.find((item) => item.name === name);
  expect(report.items.map((item) => item.status)).toEqual(['passed', 'passed', 'passed']);
  expect(row('probe')?.executedOn).toEqual({ kind: 'backend', name: SERVER_NAME });
  expect(row('reboot')?.executedOn).toEqual({ kind: 'backend', name: SERVER_NAME });
  expect(row('status')).toBeDefined();
  expect(row('status')?.executedOn).toBeUndefined();
});
