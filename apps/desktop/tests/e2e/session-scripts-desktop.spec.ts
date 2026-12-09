/**
 * Session scripts on the desktop host — the WebSocket hooks driven
 * through the REAL spine: the built app's shared workbench UI, the
 * node WebSocket transport, the desktop's sandboxed script runtime,
 * and the playground's `/net/ws-probe` (its greeting mirrors the
 * handshake's request-target; it echoes every text frame). The
 * seeded collection carries a Before connect slot of its own, so the
 * chain composes the collection's level ahead of each request's.
 *
 *   S1  Before connect at the dial, ancestors first: the greeting's
 *       request-target carries the collection's param AND the
 *       request's; the timeline shows the script mark naming both
 *       levels; the Scripts view's console holds the hook's log.
 *   S2  Before send rewrites the compose text (the echo proves what
 *       left); On message counts frames in `oh.session` and replies
 *       through `oh.send` — the reply is captured as an ↑ frame and
 *       echoed back, without re-entering Before send; the strip's
 *       Scripts tag counts the runs.
 *   S3  A Before send drop keeps the compose text off the wire and the
 *       Send reports the dropping level; After close runs once at
 *       settle and its assertions land in the Tests view.
 *   S4  Once this device holds the collection, the request's Scripts
 *       tab carries the grant's chip in place of the script mode's and
 *       its dial goes without its hooks, which its strip says while it
 *       is still connected and once it has ended; the box's press
 *       trusts the collection and the next dial runs them.
 *   S5  A trust given while the held session is still connected turns
 *       its strip's tag to "Started before trust" at once, in the
 *       neutral tone; ended it says "Sent before trust", and the next
 *       dial runs the hooks.
 *
 * Requires `pnpm turbo build --filter=@openheaders/desktop` first; the
 * playground boots as Playwright's webServer.
 *
 * `OH_E2E_HOLD=1` keeps the window open after S3 on the held request,
 * its box open and the collection still held, for a look;
 * `OH_E2E_HOLD=live` keeps it open on that request's session while it
 * is still connected, its strip's box open.
 *
 * Seeding: the app boots once to mint its default workspace, quits,
 * its storage gains the collection + the requests (built and
 * schema-validated by `fixtures/session-scripts-desktop-seed.ts`
 * under the extension package's tsx), and the app relaunches on them.
 */

import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { type ElectronApplication, expect, type Locator, test } from '@playwright/test';
import { launchDesktopApp } from './fixtures/launch-app';

const APP_ROOT = path.resolve(__dirname, '../..');
const REPO_ROOT = path.resolve(__dirname, '../../../..');
// Port etiquette: off every prior suite's ports.
const DAEMON_PORT = 21537;
const WS_PROBE_PORT = 3000;
const HOLD = process.env.OH_E2E_HOLD === '1';
const HOLD_LIVE = process.env.OH_E2E_HOLD === 'live';

let electronApp: ElectronApplication;
let workbench: Page;
let userData: string;
let workspaceId: string;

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

// ── Workbench DOM helpers (the shared UI's selectors; visible-scoped —
//    background tabs stay mounted) ───────────────────────────────────

async function showRequestsView(): Promise<void> {
  const viewTab = workbench.locator('[data-tool-window="api-requests"]').first();
  if ((await viewTab.getAttribute('aria-selected')) !== 'true') {
    await viewTab.click();
  }
  const sectionHeader = workbench
    .getByRole('button', { name: /REQUESTS/ })
    .filter({ visible: true })
    .first();
  await sectionHeader.waitFor({ state: 'visible', timeout: 10_000 });
  if ((await sectionHeader.getAttribute('aria-expanded')) !== 'true') {
    await sectionHeader.click();
  }
}

async function collapseDocsPanel(): Promise<void> {
  const docsTab = workbench.locator('[data-tool-window="docs"]').first();
  if ((await docsTab.getAttribute('aria-selected')) === 'true') {
    await docsTab.click();
  }
}

async function expandCollection(): Promise<void> {
  const collection = workbench.locator('[data-item-id="req-col-e2esccol"]');
  await collection.waitFor({ state: 'visible', timeout: 10_000 });
  await collection.click();
}

function connectButton(): Locator {
  return workbench.getByTestId('websocket-connect-button').filter({ visible: true }).first();
}

function sendButton(): Locator {
  return workbench.getByTestId('websocket-send-message').filter({ visible: true }).first();
}

function liveBadge(): Locator {
  return workbench.getByTestId('ws-session-live-badge').filter({ visible: true }).first();
}

function closeTag(): Locator {
  return workbench.getByTestId('ws-session-close-tag').filter({ visible: true }).first();
}

function timelineMessageRows(): Locator {
  return workbench.getByTestId('ws-timeline-message-row').filter({ visible: true });
}

function scriptRows(): Locator {
  return workbench.getByTestId('ws-timeline-script-row').filter({ visible: true });
}

function scriptsTag(): Locator {
  return workbench.getByTestId('ws-session-scripts-tag').filter({ visible: true }).first();
}

/** The editor's Scripts tab: its name opens with the word, the chip's label follows it. */
function scriptsTab(): Locator {
  return workbench
    .getByRole('tab', { name: /^Scripts/ })
    .filter({ visible: true })
    .first();
}

function modeChip(): Locator {
  return workbench.getByTestId('oh-script-mode-tag').filter({ visible: true });
}

function grantChip(): Locator {
  return workbench.getByTestId('oh-arrival-trust-tag').filter({ visible: true });
}

/** The strip's tag for what a held session went without. */
function heldTag(): Locator {
  return workbench.getByTestId('oh-response-held-back').filter({ visible: true });
}

function leftOutBox(): Locator {
  return workbench.getByTestId('oh-left-out-box').filter({ visible: true });
}

async function openWebsocketRequest(uid: string): Promise<void> {
  const row = workbench.locator(`[data-item-id="websocket-request-${uid}"]`);
  if (!(await row.isVisible().catch(() => false))) await expandCollection();
  await row.waitFor({ state: 'visible', timeout: 5000 });
  await row.click();
  await connectButton().waitFor({ state: 'visible', timeout: 10_000 });
}

async function connectAndAwaitOpen(): Promise<void> {
  await expect.poll(async () => connectButton().isEnabled(), { timeout: 15_000 }).toBe(true);
  await connectButton().click();
  await liveBadge().filter({ hasText: 'Connected' }).waitFor({ state: 'visible', timeout: 20_000 });
}

async function disconnectAndAwaitClose(): Promise<void> {
  await connectButton().filter({ hasText: 'Disconnect' }).click();
  await closeTag().filter({ hasText: 'Disconnected' }).waitFor({ state: 'visible', timeout: 20_000 });
}

/** Switch the session pane to its Scripts view (present once a hook ran). */
async function showScriptsView(): Promise<void> {
  await workbench.getByTestId('ws-session-view-scripts').filter({ visible: true }).first().click();
  await workbench
    .getByTestId('ws-session-scripts-view')
    .filter({ visible: true })
    .first()
    .waitFor({ state: 'visible' });
}

async function showTimelineView(): Promise<void> {
  await workbench.getByTestId('ws-session-view-timeline').filter({ visible: true }).first().click();
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  test.setTimeout(180_000);
  userData = await mkdtemp(path.join(tmpdir(), 'oh-session-scripts-desktop-e2e-'));
  await mkdir(path.join(userData, 'data'), { recursive: true });
  await writeFile(
    path.join(userData, 'data', 'settings.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: { 'oh.settings.user': { 'backend.bindPort': DAEMON_PORT } },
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
      path.join(__dirname, 'fixtures/session-scripts-desktop-seed.ts'),
    ],
    {
      cwd: REPO_ROOT,
      env: {
        ...process.env,
        OH_E2E_WS_PROBE_PORT: String(WS_PROBE_PORT),
        OH_E2E_WORKSPACE_ID: workspaceId,
      },
      encoding: 'utf-8',
    },
  );
  expect(seeded.status, seeded.stderr).toBe(0);
  const storagePath = path.join(userData, 'data', 'settings.json');
  const envelope = JSON.parse(await readFile(storagePath, 'utf-8')) as { values: Record<string, unknown> };
  Object.assign(envelope.values, JSON.parse(seeded.stdout) as Record<string, unknown>);
  await writeFile(storagePath, JSON.stringify(envelope));

  // Phase 2: relaunch on the seeded slots and open the requests view.
  await launchApp();
  await showRequestsView();
  await collapseDocsPanel();
  await workbench.locator('[data-item-id="req-col-e2esccol"]').waitFor({ state: 'visible', timeout: 15_000 });
});

test.afterAll(async () => {
  await electronApp?.close();
});

// ── S1: Before connect, ancestors first ─────────────────────────────

test('S1 — Before connect runs at the dial, collection first: both params reach the probe, the mark names both levels', async () => {
  await openWebsocketRequest('e2escws1');
  // The Scripts tab draws the request's four slots flat with the
  // "Runs after" line naming the collection ahead of Before connect.
  // Nothing here is held, so its label carries the script mode's chip.
  await scriptsTab().click();
  await expect(modeChip()).toHaveCount(1);
  await expect(grantChip()).toHaveCount(0);
  const rail = workbench.getByTestId('oh-script-rail').filter({ visible: true }).first();
  await expect(rail).toContainText('Before connect');
  await expect(rail).toContainText('After close');
  await expect(rail).not.toContainText('Before request');
  await expect(workbench.getByTestId('oh-scripts-runs-after').filter({ visible: true }).first()).toContainText(
    'Scripted Sessions',
  );

  await connectAndAwaitOpen();
  // The greeting mirrors the request-target: the collection's param
  // then the request's, in chain order.
  await timelineMessageRows()
    .filter({ hasText: '"url":"/net/ws-probe?from=collection&tag=from-request"' })
    .first()
    .waitFor({ state: 'visible', timeout: 15_000 });
  const mark = scriptRows().first();
  await mark.waitFor({ state: 'visible', timeout: 10_000 });
  await expect(mark).toContainText('Before connect');
  await expect(mark).toContainText('Scripted Sessions');
  await expect(mark).toContainText('Request');
  await expect(scriptsTag()).toHaveText('Scripts · 1');

  // The Scripts view carries the hook's console line, live — the
  // request level's log carries its level prefix (two levels ran) and
  // the dial as the collection's level left it: the chain composes
  // outer → inner, each level seeing the previous one's product.
  await showScriptsView();
  await expect(workbench.getByTestId('ws-script-console-block').filter({ visible: true }).first()).toContainText(
    '[Request] dialing ws://127.0.0.1:3000/net/ws-probe?from=collection',
  );
  await showTimelineView();
  await disconnectAndAwaitClose();
});

// ── S2: Before send and On message ──────────────────────────────────

test('S2 — Before send rewrites the compose, On message counts in oh.session and replies through oh.send', async () => {
  await openWebsocketRequest('e2escws2');
  await connectAndAwaitOpen();
  await expect(sendButton()).toBeEnabled();
  await sendButton().click();
  // The rewritten text left and the probe echoed it; the On message
  // hook's reply went out as its own ↑ frame and was echoed too.
  await timelineMessageRows()
    .filter({ hasText: 'echo:ping-rewritten' })
    .first()
    .waitFor({ state: 'visible', timeout: 15_000 });
  await timelineMessageRows()
    .filter({ hasText: 'echo:reply-2' })
    .first()
    .waitFor({ state: 'visible', timeout: 15_000 });
  // ↑ ping-rewritten, ↓ greeting (1), ↓ echo (2) → reply-2, ↓ echo of it.
  await expect.poll(async () => timelineMessageRows().count(), { timeout: 15_000 }).toBe(5);
  // The collection's Before connect, one Before send, three On message
  // runs (the greeting, the echo, the reply's echo).
  await expect(scriptsTag()).toHaveText('Scripts · 5');
  await disconnectAndAwaitClose();
  await expect(scriptsTag()).toHaveText('Scripts · 5');
});

// ── S3: a Before send drop and After close ──────────────────────────

test('S3 — a Before send drop keeps the message off the wire; After close asserts on the end record', async () => {
  await openWebsocketRequest('e2escws3');
  await connectAndAwaitOpen();
  await timelineMessageRows()
    .filter({ hasText: '"probe":"ws-probe"' })
    .first()
    .waitFor({ state: 'visible', timeout: 15_000 });
  await sendButton().click();
  // The drop: a script mark names the level, no ↑ frame lands.
  await scriptRows()
    .filter({ hasText: 'Before send dropped the message — Request' })
    .first()
    .waitFor({ state: 'visible', timeout: 10_000 });
  await expect(timelineMessageRows()).toHaveCount(1);

  await disconnectAndAwaitClose();
  await scriptRows().filter({ hasText: 'After close' }).first().waitFor({ state: 'visible', timeout: 10_000 });
  await showScriptsView();
  const tests = workbench.getByTestId('ws-script-test-row').filter({ visible: true });
  await expect(tests).toHaveCount(2);
  await expect(tests.nth(0)).toContainText('closed cleanly');
  await expect(tests.nth(0)).toContainText('PASS');
  await expect(tests.nth(1)).toContainText('nothing was sent');
  await expect(tests.nth(1)).toContainText('PASS');
});

// ── S4: a collection this device holds ──────────────────────────────

test('hold the window open on a held session request, its box open', async () => {
  test.skip(!HOLD, 'set OH_E2E_HOLD=1 to keep the window open on a held session request');
  test.setTimeout(0);
  await invoke({ type: 'oh.arrivalTrust.holdCollection', workspaceId, uid: 'e2esccol' });
  await openWebsocketRequest('e2escws1');
  await grantChip().click();
  await expect(workbench.getByTestId('oh-arrival-trust-box').filter({ visible: true })).toHaveCount(1);
  console.log('[session-scripts-desktop] holding the window open — stop the runner to close it');
  await new Promise(() => {});
});

test('hold the window open on a held session that is still connected, its strip’s box open', async () => {
  test.skip(!HOLD_LIVE, 'set OH_E2E_HOLD=live to keep the window open on a connected held session');
  test.setTimeout(0);
  await invoke({ type: 'oh.arrivalTrust.holdCollection', workspaceId, uid: 'e2esccol' });
  await openWebsocketRequest('e2escws1');
  await connectAndAwaitOpen();
  await heldTag().dispatchEvent('mouseover');
  await expect(leftOutBox()).toHaveCount(1);
  console.log('[session-scripts-desktop] holding the window open on a connected session — stop the runner to close it');
  await new Promise(() => {});
});

test('S4 — a session request of a held collection carries the grant’s chip: its dial goes without its hooks until the box’s press trusts the collection', async () => {
  // Held through the window's own channel, as a door that brings a collection in holds it.
  expect(
    await invoke<{ success: boolean }>({ type: 'oh.arrivalTrust.holdCollection', workspaceId, uid: 'e2esccol' }),
  ).toEqual({ success: true });

  await openWebsocketRequest('e2escws1');
  await expect(grantChip()).toHaveCount(1);
  await expect(modeChip()).toHaveCount(0);

  await connectAndAwaitOpen();
  // No level's Before connect ran: the request-target is the saved address alone.
  await timelineMessageRows()
    .filter({ hasText: '"url":"/net/ws-probe"' })
    .first()
    .waitFor({ state: 'visible', timeout: 15_000 });
  await expect(scriptRows()).toHaveCount(0);

  // While it is still connected its strip says what it went without, off the frame that opened it, and
  // its box says to start it again: a trust reaches a session where it connects. The box opens under the
  // pointer, whose arrival is dispatched: a window started hidden settles no hover.
  // The collection's Before connect and the request's own: the hooks of this dial, not the collection's six.
  await expect(liveBadge()).toContainText('Connected');
  await expect(heldTag()).toHaveText('Not trusted · 2 scripts not run');
  await heldTag().dispatchEvent('mouseover');
  await expect(leftOutBox().getByTestId('oh-left-out-script')).toHaveCount(2);
  await expect(workbench.getByText(/^This request is running without its scripts/)).toBeVisible();
  await expect(leftOutBox()).toContainText('Trust it, then start it again.');
  await heldTag().dispatchEvent('mouseout');
  await expect(leftOutBox()).toHaveCount(0);
  await disconnectAndAwaitClose();

  // The ended session says the same, in an ended send's words, and offers the collection the request lives in.
  await expect(heldTag()).toHaveText('Not trusted · 2 scripts not run');
  await heldTag().dispatchEvent('mouseover');
  const leftOut = leftOutBox();
  await expect(leftOut.getByTestId('oh-left-out-script')).toHaveCount(2);
  await expect(leftOut.getByTestId('oh-left-out-script').first()).toContainText(
    'Before connect · Collection ‘Scripted Sessions’',
  );
  await expect(leftOut.getByTestId('oh-left-out-script').last()).toContainText('Before connect · Request');
  await expect(leftOut).toContainText('Trust it, then try again.');
  await expect(leftOut.getByTestId('oh-arrival-trust-grant')).toHaveText('Trust this collection');
  await heldTag().dispatchEvent('mouseout');
  await expect(leftOut).toHaveCount(0);

  await grantChip().click();
  const box = workbench.getByTestId('oh-arrival-trust-box').filter({ visible: true });
  // The collection's own Before connect and the five its three requests carry.
  await expect(box.getByTestId('oh-arrival-trust-scripts')).toHaveText(
    '6 scripts in this collection, its folders and its requests',
  );
  await expect(box.getByTestId('oh-arrival-trust-grant')).toHaveText('Trust this collection');
  await box.getByTestId('oh-arrival-trust-grant').click();
  await expect(modeChip()).toHaveCount(1);
  await expect(grantChip()).toHaveCount(0);

  await connectAndAwaitOpen();
  await timelineMessageRows()
    .filter({ hasText: '"url":"/net/ws-probe?from=collection&tag=from-request"' })
    .first()
    .waitFor({ state: 'visible', timeout: 15_000 });
  await expect(scriptRows().first()).toContainText('Before connect');
  await disconnectAndAwaitClose();
});

// ── S5: a trust given while the held session is still connected ─────

test('S5 — a trust given while a held session is still connected turns its strip’s tag to "Started before trust" at once; ended it says "Sent before trust", and the next dial runs the hooks', async () => {
  expect(
    await invoke<{ success: boolean }>({ type: 'oh.arrivalTrust.holdCollection', workspaceId, uid: 'e2esccol' }),
  ).toEqual({ success: true });
  await expect(grantChip()).toHaveCount(1);

  await connectAndAwaitOpen();
  await expect(heldTag()).toHaveText('Not trusted · 2 scripts not run');
  await expect(heldTag()).toHaveClass(/ant-tag-warning/);
  await heldTag().dispatchEvent('mouseover');
  const leftOut = leftOutBox();
  await leftOut.getByTestId('oh-arrival-trust-grant').click();
  await expect(leftOut.getByTestId('oh-left-out-trusted')).toHaveText('Trusted now: start it again.');

  // Still connected and still without its hooks: the tag and the title say when it started, in the neutral
  // tone, and the sentence stays the present's.
  await expect(liveBadge()).toContainText('Connected');
  await expect(heldTag()).toHaveText('Started before trust · 2 scripts not run');
  await expect(heldTag()).not.toHaveClass(/ant-tag-warning/);
  await expect(workbench.locator('.oh-info-popover-title').filter({ visible: true })).toHaveText(
    'Started before it was trusted',
  );
  await expect(workbench.getByText(/^This request is running without its scripts/)).toBeVisible();
  await expect(scriptRows()).toHaveCount(0);
  await heldTag().dispatchEvent('mouseout');
  await expect(leftOut).toHaveCount(0);

  await disconnectAndAwaitClose();
  await expect(heldTag()).toHaveText('Sent before trust · 2 scripts not run');

  await connectAndAwaitOpen();
  await timelineMessageRows()
    .filter({ hasText: '"url":"/net/ws-probe?from=collection&tag=from-request"' })
    .first()
    .waitFor({ state: 'visible', timeout: 15_000 });
  await expect(heldTag()).toHaveCount(0);
  await disconnectAndAwaitClose();
});
