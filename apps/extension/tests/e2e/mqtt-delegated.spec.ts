/**
 * Delegated MQTT session — the Execution Place epic's extension gate,
 * the reporter's case as a permanent leg: an `mqtt://` dial (raw TCP,
 * which no browser page can open) RUNS from the extension once a place
 * that can dial it is connected. On the daemon-join harness (the
 * grpc-forwarded idiom): real Chromium with the built extension, a
 * spawned headless daemon joined as the workspace's server, and the
 * playground's REAL aedes broker on its TCP listener (the Playwright
 * webServer boots the playground).
 *
 *   D1  the chip beside Connect names the server place ("Runs on
 *       <place>", the delegated row) and Connect is ENABLED on the tcp
 *       scheme — the honesty gate that named the scheme as a limit
 *       is gone once a leg exists; the popover words the resolved-here
 *       / socket-there contract.
 *   D2  opt-in OFF → the delegated open renders the host-aware refusal
 *       notice inside the timeline, naming the setting.
 *   D3  opt-in ON → the session walk over the delegated socket: the
 *       server's CONNACK (3.1.1, Connection Accepted), the pre-seeded
 *       retained message on subscribe, Send echoing through the probe's
 *       reply topic; the Before connect script ran IN THE CONTEXT (the
 *       page realm) — the CONNECT the server dialled carries the
 *       scripted client id; Disconnect settles clean and the timeline
 *       header attributes the run to the answering host ("Sent from").
 *   D4  a workflow run in this page takes its whole run to the same
 *       place — the one connected place that can dial its `listen`: the
 *       runner, the window and the captures stay here, the server dials
 *       the broker and sends the reboot, and the device's answer to this
 *       run's reboot is the match.
 *   D5  daemon gone → the chip falls back to the honest companion
 *       state ("Needs the desktop app") and Connect disables with the
 *       tcp-scheme copy — never a silent downgrade to ws.
 *
 * Requires builds: extension `dist/chrome` and
 * `pnpm turbo build --filter=@openheaders/daemon`.
 *
 * Seeding: the daemon boots once to mint its default workspace (MCP
 * write, the daemon-join recipe), then its storage.json gains the
 * collection + the MQTT request (built and schema-validated by
 * `fixtures/mqtt-delegated-seed.ts` under tsx) and the daemon reboots
 * on them. The extension joins consume-only and the entities replicate
 * down the WS pipe — the production shape.
 */

import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import * as os from 'node:os';
import path from 'node:path';
import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { trustWorkspacesJoined } from './fixtures/arrival-trust';
import { seedEncryptedBackendRegistry } from './fixtures/backend-seed';
import { launchExtensionContext } from './fixtures/launch-extension';
import { WorkbenchPage } from './pages/workbench-page';

const REPO_ROOT = path.resolve(__dirname, '../../../..');
const EXT_ROOT = path.resolve(__dirname, '../..');
const EXTENSION_PATH = path.resolve(__dirname, '../../dist/chrome');
const DAEMON_MAIN = path.join(REPO_ROOT, 'apps/daemon/dist/main.js');
const electronBinary = createRequire(path.join(REPO_ROOT, 'packages/oracle-host-node/package.json'))(
  'electron',
) as string;

// Off every other suite's ports (daemon 8137/18137/18238/18438; the
// manual live-pass rig rides 3130/3131 — 3131 IS the playground's MQTT
// TCP listener this suite dials).
const DAEMON_PORT = 18838;
const MQTT_PORT = Number(process.env.OH_PLAYGROUND_MQTT_PORT ?? 3131);
const MCP_URL = `http://127.0.0.1:${DAEMON_PORT}/mcp`;
// The record's label is the place's name (the place law: the user's
// own label first) — what the chip and the picker read.
const BACKEND_LABEL = 'mqtt e2e daemon';
const CONNECT_TCP_SCHEME_COPY = 'mqtt:// and mqtts:// open a raw TCP socket the browser cannot';

const INITIALIZE_PARAMS = {
  protocolVersion: '2025-06-18',
  capabilities: {},
  clientInfo: { name: 'openheaders-mqtt-delegated-e2e', version: '0.0.0' },
};

let daemon: ChildProcess | undefined;
let daemonExited: Promise<number | null> | undefined;
let dataDir: string;
let token: string;
let workspaceId: string;
let extensionContext: BrowserContext | undefined;
let extensionId: string;
let workbench: WorkbenchPage;
let page: Page;
const daemonLog: string[] = [];

async function rpc(method: string, params: Record<string, unknown>): Promise<Record<string, unknown>> {
  const response = await fetch(MCP_URL, {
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

async function callTool(name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const json = await rpc('tools/call', { name, arguments: args });
  const result = json.result as { isError?: boolean; content: Array<{ text: string }> };
  expect(result.isError, result.content[0]?.text).toBeFalsy();
  return JSON.parse(result.content[0]?.text ?? '{}') as Record<string, unknown>;
}

function spawnDaemon(): void {
  daemon = spawn(
    electronBinary,
    [
      DAEMON_MAIN,
      '--data-dir',
      dataDir,
      '--bind-address',
      '127.0.0.1',
      '--egress-allow-own-machine',
      '--bind-port',
      String(DAEMON_PORT),
    ],
    { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } },
  );
  for (const stream of [daemon.stdout, daemon.stderr]) {
    stream?.on('data', (chunk: Buffer) => daemonLog.push(chunk.toString()));
  }
  const child = daemon;
  daemonExited = new Promise((resolve) => child.once('exit', (code) => resolve(code)));
}

async function waitDaemonHealthy(): Promise<void> {
  await expect
    .poll(
      async () => {
        try {
          return (await fetch(`http://127.0.0.1:${DAEMON_PORT}/healthz`)).status;
        } catch {
          return 0;
        }
      },
      { timeout: 20_000 },
    )
    .toBe(200);
}

async function stopDaemon(): Promise<void> {
  if (daemon && daemon.exitCode === null) {
    daemon.kill('SIGTERM');
    await daemonExited;
  }
  daemon = undefined;
}

/** Merge `patch` into storage.json's `values` (daemon must be stopped). */
async function patchStorageValues(patch: Record<string, unknown>): Promise<void> {
  const storagePath = path.join(dataDir, 'storage.json');
  const envelope = JSON.parse(await readFile(storagePath, 'utf-8')) as { values: Record<string, unknown> };
  Object.assign(envelope.values, patch);
  await writeFile(storagePath, JSON.stringify(envelope));
}

async function setPeerExecute(enabled: boolean): Promise<void> {
  const storagePath = path.join(dataDir, 'storage.json');
  const envelope = JSON.parse(await readFile(storagePath, 'utf-8')) as { values: Record<string, unknown> };
  const settings = (envelope.values['oh.settings.user'] as Record<string, unknown>) ?? {};
  settings['backend.allowLocalPeerExecute'] = enabled;
  envelope.values['oh.settings.user'] = settings;
  await writeFile(storagePath, JSON.stringify(envelope));
}

// ── MQTT editor locators (visible-scoped — background tabs stay mounted) ──

function connectButton() {
  return page.getByTestId('mqtt-connect-button').filter({ visible: true }).first();
}

/** The URL bar — a TemplateInput (contentEditable): assert its text,
 *  not an input value. */
function urlInput() {
  return page.getByTestId('mqtt-url-input').filter({ visible: true }).first();
}

function placeChip() {
  return page.getByTestId('execution-place-chip').filter({ visible: true }).first();
}

function sendButton() {
  return page.getByTestId('mqtt-send-message').filter({ visible: true }).first();
}

function liveBadge() {
  return page.getByTestId('mqtt-session-live-badge').filter({ visible: true }).first();
}

function endTag() {
  return page.getByTestId('mqtt-session-end-tag').filter({ visible: true }).first();
}

function timelineMessageRows() {
  return page.getByTestId('mqtt-timeline-message-row').filter({ visible: true });
}

function sessionPane() {
  return page.getByTestId('mqtt-session-pane').filter({ visible: true }).first();
}

async function openMqttRequest(uid: string): Promise<void> {
  const row = page.locator(`[data-item-id="mqtt-request-${uid}"]`);
  if (!(await row.isVisible().catch(() => false))) {
    const collection = page.locator('[data-item-id="req-col-e2emqc01"]');
    await collection.waitFor({ state: 'visible', timeout: 5_000 });
    await collection.click();
  }
  await row.waitFor({ state: 'visible', timeout: 5_000 });
  await row.click();
  await urlInput().waitFor({ state: 'visible', timeout: 5_000 });
}

/** The chip reads the live wire: the server leg exists only while the
 *  joined record's sync slot is green, so a boot or a restart settles
 *  on the delegated row after the reconnect. */
async function waitChipRunsOnServer(): Promise<void> {
  await expect
    .poll(async () => placeChip().getAttribute('aria-label'), { timeout: 20_000 })
    .toBe(`Runs remotely: on ${BACKEND_LABEL}`);
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  // Offline admin bootstrap — the daemon-join recipe.
  dataDir = await mkdtemp(path.join(os.tmpdir(), 'oh-mqtt-delegated-e2e-'));
  token = `oh_${randomBytes(32).toString('base64url')}`;
  const tokenHash = createHash('sha256').update(token).digest('hex');
  await writeFile(
    path.join(dataDir, 'storage.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: {
        // The loopback tier's opt-in seeded OFF (its default is ON —
        // pairing is the consent), the D2 refusal leg. Flipped ON
        // between legs via storage edit + daemon restart (the setting
        // is re-read per frame).
        'oh.settings.user': { 'mcp.enabled': true, 'mcp.allowWrite': true, 'backend.allowLocalPeerExecute': false },
        'oh.daemonAuthTokens': [
          {
            id: 'mqtt-delegated-e2e-token',
            tokenHash,
            label: 'mqtt delegated e2e',
            createdAt: Date.now(),
            lastUsedAt: null,
            revokedAt: null,
          },
        ],
      },
      secrets: {},
    }),
  );
});

test.afterAll(async () => {
  await extensionContext?.close();
  await stopDaemon();
  if (test.info().status !== test.info().expectedStatus) {
    console.log(`daemon log:\n${daemonLog.join('')}`);
  }
});

// ── Boot + seed ─────────────────────────────────────────────────────

test('the daemon mints its workspace and reboots on the seeded MQTT entities', async () => {
  spawnDaemon();
  await waitDaemonHealthy();

  await rpc('initialize', INITIALIZE_PARAMS);
  await callTool('rules_create', {
    rule: {
      name: 'MQTT e2e marker rule',
      type: 'header',
      enabled: false,
      published: false,
      conditions: [{ type: 'url-filter', values: ['https://api.openheaders.io/*'] }],
      action: {
        requestHeaders: [{ operation: 'override', headerName: 'X-Mqtt-E2E', value: 'marker' }],
        responseHeaders: [],
      },
    },
  });
  const workspaces = await callTool('workspaces_list', {});
  const first = (workspaces.workspaces as Array<{ id: string; name: string }>)[0];
  expect(first).toBeTruthy();
  workspaceId = first.id;

  await stopDaemon();
  const seeded = spawnSync('pnpm', ['exec', 'tsx', path.join(__dirname, 'fixtures/mqtt-delegated-seed.ts')], {
    cwd: EXT_ROOT,
    env: { ...process.env, OH_E2E_MQTT_PORT: String(MQTT_PORT), OH_E2E_WORKSPACE_ID: workspaceId },
    encoding: 'utf-8',
  });
  expect(seeded.status, seeded.stderr).toBe(0);
  await patchStorageValues(JSON.parse(seeded.stdout) as Record<string, unknown>);
  spawnDaemon();
  await waitDaemonHealthy();
});

test('the extension joins and the MQTT entities replicate down', async () => {
  test.setTimeout(60_000);
  extensionContext = await launchExtensionContext('', EXTENSION_PATH);
  const bootWorker = extensionContext.serviceWorkers()[0] ?? (await extensionContext.waitForEvent('serviceworker'));
  extensionId = bootWorker.url().split('/')[2];

  await bootWorker.evaluate(
    async () =>
      new Promise<void>((resolve) => {
        chrome.storage.local.set({ onboardingCompleted: true }, () => resolve());
      }),
  );

  // Keep a client page attached so the MV3 SW never idles out mid-test.
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);

  const seedBackend = async (): Promise<void> => {
    const worker = extensionContext?.serviceWorkers().at(-1) ?? (await extensionContext?.waitForEvent('serviceworker'));
    if (!worker) throw new Error('no extension service worker');
    await seedEncryptedBackendRegistry(worker, {
      backendUrl: `ws://127.0.0.1:${DAEMON_PORT}`,
      authToken: token,
      recordId: 'mqtt-e2e-backend',
      recordLabel: BACKEND_LABEL,
    });
  };
  let seedError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await seedBackend();
      seedError = undefined;
      break;
    } catch (err) {
      seedError = err;
      await popup.waitForTimeout(1000);
    }
  }
  expect(seedError, String(seedError)).toBeUndefined();

  const replicatedState = async (): Promise<{ hasRule: boolean; hasMqtt: boolean }> => {
    const worker = extensionContext?.serviceWorkers().at(-1);
    if (!worker) return { hasRule: false, hasMqtt: false };
    return worker.evaluate(
      async (wsId: string) =>
        new Promise<{ hasRule: boolean; hasMqtt: boolean }>((resolve) => {
          chrome.storage.local.get(null, (items) => {
            resolve({
              hasRule: JSON.stringify(items[`oh.ws.${wsId}.rules`] ?? '').includes('MQTT e2e marker rule'),
              hasMqtt: JSON.stringify(items[`oh.ws.${wsId}.mqttRequests`] ?? '').includes('e2emqtt1'),
            });
          });
        }),
      workspaceId,
    );
  };

  await expect
    .poll(async () => (await replicatedState()).hasRule, {
      timeout: 20_000,
      message: 'the daemon workspace never replicated — the extension did not join the WS backend',
    })
    .toBe(true);
  await expect
    .poll(async () => (await replicatedState()).hasMqtt, {
      timeout: 5_000,
      message: 'mqttRequests slot missing from replication',
    })
    .toBe(true);

  // The daemon's workspace arrived on this device: it runs no script hook here until it is trusted.
  await trustWorkspacesJoined(popup, [workspaceId]);
});

test('the workbench opens on the joined workspace', async () => {
  if (!extensionContext) throw new Error('extension context missing');
  page = await extensionContext.newPage();
  await page.goto(`chrome-extension://${extensionId}/workbench.html#/ws/${workspaceId}`);
  await page.waitForFunction(
    () => {
      const root = document.getElementById('root');
      return root !== null && root.children.length > 0;
    },
    { timeout: 5_000 },
  );
  workbench = new WorkbenchPage(page);
  await workbench.showRequestsView();
  await workbench.collapseRightSidebar();
  await page.locator('[data-item-id="req-col-e2emqc01"]').waitFor({ state: 'visible', timeout: 5_000 });
});

// ── D1: the tcp dial is runnable — the chip names the server ────────

test('D1 — the chip names the server place and Connect is enabled on the tcp scheme', async () => {
  await openMqttRequest('e2emqtt1');
  await expect(urlInput()).toHaveText(`mqtt://127.0.0.1:${MQTT_PORT}`);
  await waitChipRunsOnServer();
  await expect(placeChip()).toHaveAttribute('data-place', 'workspace-server');
  await expect(placeChip()).toHaveAttribute('data-state', 'ready');
  await expect(connectButton()).toBeEnabled();

  await placeChip().click();
  const popover = page.getByTestId('execution-place-popover').filter({ visible: true });
  await expect(popover).toContainText(
    `Runs on ${BACKEND_LABEL}. The request is filled in here first, variables and secrets included`,
  );
  await expect(popover).toContainText(`then sent to ${BACKEND_LABEL}, which opens the connection.`);
  await page.keyboard.press('Escape');
  await page.mouse.move(0, 0);
});

// ── D2: opt-in refusal ──────────────────────────────────────────────

test('D2 — opt-in OFF: the delegated open renders the host-aware refusal notice in the timeline', async () => {
  await connectButton().click();
  const notice = page.getByTestId('peer-execute-disabled-notice').filter({ visible: true }).first();
  await notice.waitFor({ state: 'visible', timeout: 5_000 });
  await expect(notice).toContainText(/turned off/);
  // The refused open settles the session — the pane is idle again.
  await expect(connectButton()).toHaveText(/Connect/, { timeout: 5_000 });
});

// ── D3: the delegated session walk ──────────────────────────────────

test('D3 — opt-in ON: the session runs over the delegated socket, scripted in the context, attributed to the host', async () => {
  test.setTimeout(60_000);
  await stopDaemon();
  await setPeerExecute(true);
  spawnDaemon();
  await waitDaemonHealthy();
  // The leg reads the live wire — wait for the reconnect.
  await waitChipRunsOnServer();

  await expect(connectButton()).toBeEnabled();
  await connectButton().click();
  await liveBadge().filter({ hasText: 'Connected' }).waitFor({ state: 'visible', timeout: 5_000 });
  await expect(connectButton()).toHaveText(/Disconnect/);

  // The server dialled the raw socket and relayed the broker's CONNACK
  // verbatim — the executor in the page realm decoded it.
  const connectedRow = page
    .getByTestId('mqtt-timeline-connected-row')
    .filter({ visible: true })
    .filter({ hasText: 'Connected' })
    .first();
  await connectedRow.waitFor({ state: 'visible', timeout: 5_000 });
  await connectedRow.click();
  const connackDetails = page.getByTestId('mqtt-timeline-connack-details').filter({ visible: true }).first();
  await connackDetails.waitFor({ state: 'visible', timeout: 5_000 });
  await expect(connackDetails).toContainText('reasonCode: 0 (Connection Accepted)');
  await connectedRow.click();
  await connackDetails.waitFor({ state: 'hidden', timeout: 5_000 });

  // The Before connect script ran here, in the context: the timeline
  // mark, and the CONNECT the server sent carried its client id.
  const mark = page.getByTestId('mqtt-timeline-script-row').filter({ visible: true }).first();
  await mark.waitFor({ state: 'visible', timeout: 5_000 });
  await expect(mark).toContainText('Before connect');
  await sessionPane().getByRole('tab', { name: 'Connection', exact: true }).click();
  await expect(page.getByTestId('mqtt-connection-tab').filter({ visible: true }).first()).toContainText(
    'context-scripted',
  );
  await sessionPane().getByRole('tab', { name: 'Timeline', exact: true }).click();

  // The pre-seeded retained message arrives on subscribe over the
  // relayed events.
  await timelineMessageRows()
    .filter({ hasText: 'retained-hello' })
    .first()
    .waitFor({ state: 'visible', timeout: 5_000 });

  // Send rides the write rider: the ↑ publish and the probe's ↓
  // republish both land.
  await expect(sendButton()).toBeEnabled();
  await sendButton().click();
  await expect
    .poll(async () => timelineMessageRows().filter({ hasText: 'echo-me-delegated' }).count(), { timeout: 5_000 })
    .toBe(2);

  await connectButton().filter({ hasText: 'Disconnect' }).click();
  await endTag().filter({ hasText: 'Disconnected' }).waitFor({ state: 'visible', timeout: 5_000 });

  // Attribution: the answering host stamped the snapshot with the
  // server's own name — unconfigured here, so the machine's name as
  // the first boot read it.
  const expectedLabel = os.hostname().replace(/\.local$/, '');
  const tag = page.getByTestId('oh-response-executed-on').filter({ visible: true }).first();
  await tag.waitFor({ state: 'visible', timeout: 5_000 });
  await expect(tag).toContainText(`Sent from ${expectedLabel}`);
});

// ── D4: a workflow's run through the place ──────────────────────────

/** The server's own name as it stamps what it sends — unconfigured here, so the machine's, as D3 reads it. */
const SENT_FROM = `Sent from ${os.hostname().replace(/\.local$/, '')}`;

/** The "Sent from" tag on a step's Last run card, the step opened by its node on the graph and its panel to that tab. */
async function lastRunTagOf(stepId: string) {
  await page.getByTestId('wf-graph-fit').filter({ visible: true }).first().click();
  await page.getByTestId(`wf-graph-node-${stepId}`).filter({ visible: true }).first().click();
  const tab = page.getByTestId('wf-step-tab-last-run').filter({ visible: true }).first();
  await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  return page.getByTestId('wf-step-last-run').filter({ visible: true }).getByTestId('oh-response-executed-on');
}

test('D4 — a workflow run in the page opens its connections through the server: the answer to this run’s reboot is the match', async () => {
  test.setTimeout(20_000);
  await workbench.showWorkflowsView();
  await page.locator('[data-item-id="workflow-e2emqwf1"]').click();
  await page.getByTestId('wf-run-empty').filter({ visible: true }).first().waitFor({ state: 'visible' });
  await page.getByTestId('wf-run').filter({ visible: true }).first().click();

  await expect(page.getByTestId('wf-view').filter({ visible: true }).first()).toHaveAttribute(
    'data-run-verdict',
    'passed',
    { timeout: 10_000 },
  );
  const row = (stepId: string) => page.getByTestId(`wf-run-row-${stepId}`).filter({ visible: true }).first();
  await expect(row('probe')).toContainText('Ready in');
  await expect(row('reboot')).toContainText('202');
  await expect(row('status')).toContainText('Matched after');

  // Each step the server answered says so on its Last run: the listen it opened, the call it sent.
  await expect(await lastRunTagOf('probe')).toHaveText(SENT_FROM);
  await expect(await lastRunTagOf('reboot')).toHaveText(SENT_FROM);
  // A Wait reads the listen's session and sends nothing of its own: its card, open to its message, says no host.
  const waitTag = await lastRunTagOf('status');
  await expect(page.getByTestId('wf-run-message').filter({ visible: true }).first()).toBeVisible();
  await expect(waitTag).toHaveCount(0);

  // Back on the request: the next leg reads its chip.
  await workbench.showRequestsView();
  await openMqttRequest('e2emqtt1');
});

// ── D4b: the place button on a workflow ─────────────────────────────

/** This device's picks, as kept under the workspace: a uid → a place. */
function keptPlaces(): Promise<unknown> {
  return page.evaluate(
    async (key) => (await chrome.storage.local.get(key))[key],
    `oh.ws.${workspaceId}.executionPlaces`,
  );
}

function placePicker() {
  return page.getByTestId('execution-place-popover').filter({ visible: true });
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

test('D4b — a workflow’s place button: a pick is kept on this device at once, Save as it was, and the next run passes', async () => {
  test.setTimeout(30_000);
  await workbench.showWorkflowsView();
  await page.locator('[data-item-id="workflow-e2emqwf2"]').click();
  const view = page.getByTestId('wf-view').filter({ visible: true }).first();
  await view.waitFor({ state: 'visible' });

  // Nothing picked: a workflow of calls runs in the browser, the server beside it.
  await expect(placeChip()).toHaveAttribute('aria-label', 'Runs locally: in this browser extension');
  await placeChip().click();
  await expect(placePicker()).toContainText('Run workflow on');
  await pickServer();

  await expect(placeChip()).toHaveAttribute('aria-label', `Runs remotely: on ${BACKEND_LABEL}`);
  await expect(placePicker()).toContainText('Each step is filled in here first');
  await expect(placePicker().getByTestId('execution-place-reset')).toBeVisible();
  await expect.poll(keptPlaces).toEqual({ e2emqwf2: 'workspace-server' });
  await placeChip().click();
  await expect(placePicker()).toHaveCount(0);
  // The pick is the device's, no edit of the workflow: Save has nothing to write.
  await expect(
    page
      .locator('button')
      .filter({ hasText: /^Saved$/ })
      .filter({ visible: true })
      .first(),
  ).toBeDisabled();

  await page.getByTestId('wf-run').filter({ visible: true }).first().click();
  await expect(view).toHaveAttribute('data-run-verdict', 'passed', { timeout: 10_000 });
  await expect(page.getByTestId('wf-run-row-reboot').filter({ visible: true }).first()).toContainText('202');
  await expect(await lastRunTagOf('reboot')).toHaveText(SENT_FROM);

  // Back on the request: the next leg reads its chip.
  await workbench.showRequestsView();
  await openMqttRequest('e2emqtt1');
});

// ── D4c: the place button on a request ──────────────────────────────

/** A saved request's pill in the editor's tab bar. */
function requestTab(uid: string) {
  return page.locator(`.rules-tab[data-tab-id="request-${uid}"]`);
}

test('D4c — a request’s place button: a pick is kept on this device at once, Save never lights, and the pick outlives its tab closed unsaved', async () => {
  test.setTimeout(30_000);
  const saved = () =>
    page
      .locator('button')
      .filter({ hasText: /^Saved$/ })
      .filter({ visible: true })
      .first();
  await workbench.openRequest('e2emqreb');

  // Nothing picked: an HTTP send runs in the browser, the server beside it.
  await expect(placeChip()).toHaveAttribute('aria-label', 'Runs locally: in this browser extension');
  await expect(saved()).toBeDisabled();
  await placeChip().click();
  await pickServer();

  await expect(placeChip()).toHaveAttribute('aria-label', `Runs remotely: on ${BACKEND_LABEL}`);
  await expect.poll(keptPlaces).toEqual({ e2emqwf2: 'workspace-server', e2emqreb: 'workspace-server' });
  await placeChip().click();
  await expect(placePicker()).toHaveCount(0);
  // The pick is the device's, no edit of the request: Save has nothing to write, the tab wears no unsaved dot.
  await expect(saved()).toBeDisabled();
  await expect(requestTab('e2emqreb').locator('.rules-tab-unsaved')).toHaveCount(0);

  // The tab closed with nothing saved, then opened again: the pick is there.
  await requestTab('e2emqreb').hover();
  await requestTab('e2emqreb').locator('.rules-tab-close').click();
  await expect(requestTab('e2emqreb')).toHaveCount(0);
  await workbench.openRequest('e2emqreb');
  await expect(placeChip()).toHaveAttribute('aria-label', `Runs remotely: on ${BACKEND_LABEL}`);
  await expect(saved()).toBeDisabled();

  // The Settings tab's Runs on row is the same pick's second door: it reads it, and its reset clears it at once.
  await workbench.openEditorTab(/^Settings/);
  await expect(page.getByTestId('oh-execution-place-select').filter({ visible: true }).first()).toContainText('Server');
  await page.getByRole('button', { name: 'Reset Runs on to default' }).filter({ visible: true }).click();
  await expect(placeChip()).toHaveAttribute('aria-label', 'Runs locally: in this browser extension');
  await expect.poll(keptPlaces).toEqual({ e2emqwf2: 'workspace-server' });
  await expect(saved()).toBeDisabled();

  // Back on the MQTT request: the next leg reads its chip.
  await openMqttRequest('e2emqtt1');
});

// ── D5: no place left ───────────────────────────────────────────────

test('D5 — daemon gone: the chip falls back to the companion state and Connect disables with the tcp copy', async () => {
  await stopDaemon();
  await expect
    .poll(async () => placeChip().getAttribute('aria-label'), { timeout: 20_000 })
    .toBe('Cannot run here: needs the desktop app or a server');
  await expect(placeChip()).toHaveAttribute('data-state', 'needs-companion');
  await expect(connectButton()).toBeDisabled();
  // The hover card — the place-required hint, in the tooltip's stead —
  // carries the copy over the button that opens the place picker.
  await page.mouse.move(0, 0);
  await connectButton().hover();
  const hint = page.getByTestId('execution-place-hint').filter({ visible: true });
  await expect(hint).toContainText(CONNECT_TCP_SCHEME_COPY);
  await expect(hint.getByTestId('execution-place-hint-choose')).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(hint).toHaveCount(0);
});

// ── D6: a workflow whose picked place is gone ───────────────────────

test('D6 — daemon gone: a workflow set to the server holds Run off under the hint, never sent from here; Reset is kept at once', async () => {
  test.setTimeout(40_000);
  await workbench.showWorkflowsView();
  await page.locator('[data-item-id="workflow-e2emqwf2"]').click();
  const run = page.getByTestId('wf-run').filter({ visible: true }).first();

  await expect.poll(async () => placeChip().getAttribute('data-state'), { timeout: 20_000 }).toBe('unsupported');
  await expect(run).toBeDisabled();
  await page.mouse.move(0, 0);
  await run.hover();
  const hint = page.getByTestId('execution-place-hint').filter({ visible: true });
  await expect(hint).toContainText('This workflow is set to run on the server.');

  await hint.getByTestId('execution-place-hint-choose').click();
  await placePicker().getByTestId('execution-place-reset').click();

  await expect(placeChip()).toHaveAttribute('aria-label', 'Runs locally: in this browser extension');
  await expect(run).toBeEnabled();
  await expect.poll(keptPlaces).toEqual({});
});
