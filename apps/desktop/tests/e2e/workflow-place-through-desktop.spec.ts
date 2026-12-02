/**
 * A workflow's place in the browser extension beside the desktop app —
 * "Run workflow on › Desktop app" proven across two real apps: the built
 * desktop app on its own port and Chromium with the built extension
 * joined to it. A run the extension starts opens every step's connection
 * at the desktop app while the runner, the window and the captures stay
 * in the browser.
 *
 * The extension knows the desktop app by its port alone: a record that
 * dials this computer on the app's own port is the desktop app, any other
 * address a server. So this spec's app takes the real port, and where
 * something holds it — a desktop app already open on this computer — the
 * spec skips itself and says so.
 *
 *   T1  A workflow of calls: nothing picked runs in the browser; the
 *       desktop app picked by a click on the place button is kept on this
 *       device at once, the run passes and its call says the app sent it.
 *   T2  A workflow that listens over raw TCP, which no browser opens: with
 *       nothing picked its one place is the desktop app; the listen and
 *       the call each say the app sent them, the wait no host.
 *
 * Every call goes to the playground's one origin: T1 and T2 are the two
 * that call. A leg added here that calls counts against the five a host
 * starts to an origin inside a minute.
 *
 * Requires `pnpm turbo build --filter=@openheaders/desktop` and the
 * extension's `dist/chrome`; the playground boots as Playwright's
 * webServer.
 *
 * Seeding: the app boots once to mint its default workspace, quits, its
 * storage gains the collection, the requests and the workflows of the
 * delegated MQTT spec (its seed, under the extension package's tsx), and
 * the app relaunches on them; the extension's join replicates them down.
 */

import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import net from 'node:net';
import { hostname, tmpdir } from 'node:os';
import path from 'node:path';
import { type BrowserContext, type ElectronApplication, expect, type Locator, type Page, test } from '@playwright/test';
import { launchExtensionContext } from '../../../extension/tests/e2e/fixtures/launch-extension';
import { WorkbenchPage } from '../../../extension/tests/e2e/pages/workbench-page';
import { createExtensionSeedHarness } from './agent-traffic-harness';
import { launchDesktopApp } from './fixtures/launch-app';

const APP_ROOT = path.resolve(__dirname, '../..');
const REPO_ROOT = path.resolve(APP_ROOT, '../..');
const EXTENSION_PATH = path.resolve(APP_ROOT, '../extension/dist/chrome');
const APP_SEED = path.join(REPO_ROOT, 'apps/extension/tests/e2e/fixtures/mqtt-delegated-seed.ts');

// The desktop app's own port — the one address the extension reads as "Desktop app".
const APP_PORT = 8137;
// The playground webServer: the device api, and the probe broker's TCP listener.
const DEVICES_ORIGIN = 'http://127.0.0.1:3000';
const MQTT_PROBE_PORT = 3131;
// What the app stamps on a step it answered is its own name: this computer's, on a fresh profile.
const SENT_FROM = `Sent from ${hostname().replace(/\.local$/, '')}`;
const RUNS_IN_APP = 'Runs locally: in the desktop app';
const PORT_HELD = `port ${APP_PORT}, the desktop app's own, is held on this computer — close the desktop app to run this spec`;

let electronApp: ElectronApplication | undefined;
let desktop: Page;
let extensionContext: BrowserContext | undefined;
let page: Page;
let workbench: WorkbenchPage;
let workspaceId: string;

/** Whether something on this computer already listens on the port. */
function portHeld(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(true));
    probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(false)));
  });
}

async function launchApp(userData: string): Promise<void> {
  electronApp = await launchDesktopApp(APP_ROOT, userData);
  desktop = await electronApp.firstWindow();
  await expect
    .poll(
      async () => {
        try {
          const res = await invokeDesktop<{ activeWorkspaceId: string | null }>({ type: 'getActiveWorkspaceId' });
          return typeof res.activeWorkspaceId === 'string';
        } catch {
          return false;
        }
      },
      { timeout: 45_000 },
    )
    .toBe(true);
}

async function invokeDesktop<T>(message: Record<string, unknown>): Promise<T> {
  return (await desktop.evaluate(async (msg) => {
    const bridge = (window as unknown as { oh: { invoke(m: Record<string, unknown>): Promise<unknown> } }).oh;
    return await bridge.invoke(msg);
  }, message)) as T;
}

// ── Workbench DOM helpers (the shared UI's selectors; visible-scoped —
//    background tabs stay mounted) ───────────────────────────────────

function visible(testId: string): Locator {
  return page.getByTestId(testId).filter({ visible: true }).first();
}

function runRow(stepId: string): Locator {
  return page.getByTestId(`wf-run-row-${stepId}`).filter({ visible: true }).first();
}

function placePicker(): Locator {
  return page.getByTestId('execution-place-popover').filter({ visible: true });
}

/** This device's picks, as kept under the workspace: a uid → a place. */
function keptPlaces(): Promise<unknown> {
  return page.evaluate(
    async (key) => (await chrome.storage.local.get(key))[key],
    `oh.ws.${workspaceId}.executionPlaces`,
  );
}

/** The "Sent from" tag on a step's Last run card, the step opened by its node on the graph and its panel to that tab. */
async function lastRunTagOf(stepId: string): Promise<Locator> {
  await visible('wf-graph-fit').click();
  await visible(`wf-graph-node-${stepId}`).click();
  const tab = visible('wf-step-tab-last-run');
  await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  return page.getByTestId('wf-step-last-run').filter({ visible: true }).getByTestId('oh-response-executed-on');
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async () => {
  test.setTimeout(180_000);
  const held = await portHeld(APP_PORT);
  // The list reporter prints no reason for a skip: said here, and kept on the test for the report.
  if (held) console.log(`skipped: ${PORT_HELD}`);
  test.skip(held, PORT_HELD);

  const userData = await mkdtemp(path.join(tmpdir(), 'oh-workflow-place-through-desktop-e2e-'));
  await mkdir(path.join(userData, 'data'), { recursive: true });
  const storagePath = path.join(userData, 'data', 'settings.json');
  await writeFile(storagePath, JSON.stringify({ schemaVersion: 1, values: {}, secrets: {} }));

  // Phase 1: boot once to mint the default workspace and learn its id.
  await launchApp(userData);
  const res = await invokeDesktop<{ activeWorkspaceId: string | null }>({ type: 'getActiveWorkspaceId' });
  expect(res.activeWorkspaceId).toBeTruthy();
  workspaceId = res.activeWorkspaceId as string;
  await electronApp?.close();

  const seeded = spawnSync('pnpm', ['--filter', '@openheaders/extension', 'exec', 'tsx', APP_SEED], {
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
  const envelope = JSON.parse(await readFile(storagePath, 'utf-8')) as { values: Record<string, unknown> };
  Object.assign(envelope.values, JSON.parse(seeded.stdout) as Record<string, unknown>);
  await writeFile(storagePath, JSON.stringify(envelope));

  // Phase 2: relaunch on the seeded slots, and mint the extension's token.
  await launchApp(userData);
  const minted = await invokeDesktop<{ ok: boolean; secret?: string }>({
    type: 'oh.daemon.tokens.mint',
    label: 'workflow-place-through-desktop-e2e',
  });
  expect(minted.ok).toBe(true);
  const token = minted.secret ?? '';

  // The extension, joined to the app on its own port: the record the place button reads as "Desktop app".
  extensionContext = await launchExtensionContext('', EXTENSION_PATH);
  const bootWorker = extensionContext.serviceWorkers()[0] ?? (await extensionContext.waitForEvent('serviceworker'));
  const extensionId = bootWorker.url().split('/')[2];
  const harness = createExtensionSeedHarness({
    context: () => extensionContext,
    extensionId: () => extensionId,
    token: () => token,
    daemonPort: APP_PORT,
    recordId: 'workflow-place-through-desktop-e2e',
    recordLabel: 'workflow place e2e desktop app',
    logTag: 'workflow-place-through-desktop setup',
  });
  const keepAlive = await harness.extensionPage();
  await harness.seedBackendRetrying({ enabled: true });
  await expect
    .poll(
      async () =>
        keepAlive.evaluate(
          async (key) => JSON.stringify((await chrome.storage.local.get(key))[key] ?? ''),
          `oh.ws.${workspaceId}.liveWorkflows`,
        ),
      {
        timeout: 20_000,
        message: 'the app workspace never replicated — the extension did not join the desktop app',
      },
    )
    .toContain('e2emqwf1');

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
  await workbench.showWorkflowsView();
  await workbench.collapseRightSidebar();
  await page.locator('[data-item-id="workflow-e2emqwf1"]').waitFor({ state: 'visible', timeout: 15_000 });
});

test.afterAll(async () => {
  await extensionContext?.close();
  await electronApp?.close();
});

test('T1 — a workflow of calls: the desktop app picked by a click is kept on this device at once, the run passes and its call says the app sent it', async () => {
  await page.locator('[data-item-id="workflow-e2emqwf2"]').click();
  await visible('wf-view').waitFor({ state: 'visible' });
  const button = visible('execution-place-chip');
  // Nothing picked: a workflow of calls runs in the browser, the desktop app beside it.
  await expect(button).toHaveAttribute('aria-label', 'Runs locally: in this browser extension');
  await button.click();
  await expect(placePicker()).toContainText('Run workflow on');
  // A pick is kept after a read of the device's slot, so the option turns a moment after the press.
  const option = placePicker().locator('[data-testid="execution-place-option"][data-role="desktop-app"]');
  await option.click();
  await expect(option).toBeChecked();

  await expect(button).toHaveAttribute('aria-label', RUNS_IN_APP);
  await expect(placePicker()).toContainText('hands it to the desktop app on this computer');
  await expect.poll(keptPlaces).toEqual({ e2emqwf2: 'desktop-app' });
  await button.click();
  await expect(placePicker()).toHaveCount(0);

  await visible('wf-run').click();
  await expect(visible('wf-view')).toHaveAttribute('data-run-verdict', 'passed', { timeout: 10_000 });
  await expect(runRow('reboot')).toContainText('202');
  await expect(await lastRunTagOf('reboot')).toHaveText(SENT_FROM);
});

test('T2 — a workflow that listens over raw TCP: its one place is the desktop app; the listen and the call each say the app sent them, the wait no host', async () => {
  await page.locator('[data-item-id="workflow-e2emqwf1"]').click();
  await visible('wf-view').waitFor({ state: 'visible' });
  // Nothing picked: no browser opens the listen's socket, and the desktop app is the one connected place that does.
  await expect(visible('execution-place-chip')).toHaveAttribute('aria-label', RUNS_IN_APP);
  await expect.poll(keptPlaces).toEqual({ e2emqwf2: 'desktop-app' });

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
