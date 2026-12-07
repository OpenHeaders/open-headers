/**
 * Session scripts on the desktop host — the gRPC hooks driven through
 * the REAL spine: the built app's shared workbench UI, the node HTTP/2
 * transport, the desktop's sandboxed script runtime, and the
 * playground's h2c gRPC probe on 3130 (it mirrors the call's
 * `authorization` metadata back as `x-echo-authorization`). The
 * seeded collection carries a Before invoke slot of its own that sets
 * that metadata, so the chain composes the collection's level ahead
 * of each request's (the requests seed no metadata rows).
 *
 *   S1  Before invoke once before the wire, ancestors first: the
 *       collection's metadata rewrite reaches the wire (the probe's
 *       echo in the Metadata tab), the request's level logs the call
 *       it saw with the level prefix; On message reads the decoded
 *       reply; After response asserts land in the unary pane's Scripts
 *       tab; the strip's Scripts tag counts the three runs.
 *   S2  A server stream: On message runs on the ↑ request frame and
 *       every ↓ book, `oh.session` counts across them, the marks
 *       interleave the timeline at their capture positions and the
 *       stream pane's Scripts tab lists the console lines.
 *   S3  A bidi call: the rider's send has no hook, On message counts
 *       the echo, Stop mid-stream settles After response with the stop
 *       recorded — its assertions read PASS.
 *   S4  Once this device holds the collection, the request's Scripts
 *       tab carries the grant's chip in place of the script mode's,
 *       and the script mode's again once it is trusted; a held call's
 *       strip says what it went without, a streaming one's while it
 *       is still running too.
 *
 * Requires `pnpm turbo build --filter=@openheaders/desktop` first; the
 * playground boots as Playwright's webServer.
 *
 * Seeding: the app boots once to mint its default workspace, quits,
 * its storage gains the spec + the collection + the requests (built
 * and schema-validated by `fixtures/session-scripts-grpc-desktop-seed.ts`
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
const DAEMON_PORT = 21737;
// The playground webServer's h2c gRPC probe.
const GRPC_PORT = 3130;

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
  const collection = workbench.locator('[data-item-id="req-col-e2esgcol"]');
  await collection.waitFor({ state: 'visible', timeout: 10_000 });
  await collection.click();
}

function invokeButton(): Locator {
  return workbench.getByTestId('grpc-invoke-button').filter({ visible: true }).first();
}

function statusTag(): Locator {
  return workbench.getByTestId('grpc-status-tag').filter({ visible: true }).first();
}

function responsePane(): Locator {
  return workbench.getByTestId('grpc-response-pane').filter({ visible: true }).first();
}

function streamPane(): Locator {
  return workbench.getByTestId('grpc-stream-pane').filter({ visible: true }).first();
}

function timelineMessageRows(): Locator {
  return workbench.getByTestId('grpc-timeline-message-row').filter({ visible: true });
}

function scriptRows(): Locator {
  return workbench.getByTestId('grpc-timeline-script-row').filter({ visible: true });
}

function scriptsTag(): Locator {
  return workbench.getByTestId('grpc-session-scripts-tag').filter({ visible: true }).first();
}

/** Switch the visible result pane to one of its tabs. */
async function showResultTab(name: RegExp): Promise<void> {
  await workbench.locator('.rules-response-tabs').filter({ visible: true }).getByRole('tab', { name }).first().click();
}

async function openGrpcRequest(uid: string): Promise<void> {
  const row = workbench.locator(`[data-item-id="grpc-request-${uid}"]`);
  if (!(await row.isVisible().catch(() => false))) await expandCollection();
  await row.waitFor({ state: 'visible', timeout: 5000 });
  await row.click();
  await invokeButton().waitFor({ state: 'visible', timeout: 10_000 });
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  test.setTimeout(180_000);
  userData = await mkdtemp(path.join(tmpdir(), 'oh-session-scripts-grpc-desktop-e2e-'));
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
      path.join(__dirname, 'fixtures/session-scripts-grpc-desktop-seed.ts'),
    ],
    {
      cwd: REPO_ROOT,
      env: {
        ...process.env,
        OH_E2E_GRPC_PORT: String(GRPC_PORT),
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
  await workbench.locator('[data-item-id="req-col-e2esgcol"]').waitFor({ state: 'visible', timeout: 15_000 });
});

test.afterAll(async () => {
  await electronApp?.close();
});

// ── S1: unary — Before invoke, On message, After response ───────────

test('S1 — Before invoke runs before the wire, collection first: the echoed metadata, the console with the level prefix, the assertions in the Scripts tab', async () => {
  await openGrpcRequest('e2esgr01');
  // The Scripts tab draws the request's three gRPC slots flat with the
  // "Runs after" line naming the collection ahead of Before invoke. Its
  // name opens with the word; the script mode's chip follows it.
  await workbench
    .getByRole('tab', { name: /^Scripts/ })
    .filter({ visible: true })
    .first()
    .click();
  await expect(workbench.getByTestId('oh-script-mode-tag').filter({ visible: true })).toHaveCount(1);
  const rail = workbench.getByTestId('oh-script-rail').filter({ visible: true }).first();
  await expect(rail).toContainText('Before invoke');
  await expect(rail).toContainText('After response');
  await expect(rail).not.toContainText('Before connect');
  await expect(workbench.getByTestId('oh-scripts-runs-after').filter({ visible: true }).first()).toContainText(
    'Scripted Books',
  );

  await expect.poll(async () => invokeButton().isEnabled(), { timeout: 15_000 }).toBe(true);
  await invokeButton().click();
  await statusTag().filter({ hasText: '0 OK' }).waitFor({ state: 'visible', timeout: 20_000 });
  await expect(responsePane()).toContainText('The Open Headers Field Guide');
  // Before invoke (two levels), one On message, After response.
  await expect(scriptsTag()).toHaveText('Scripts · 3');

  // The collection's level set the authorization metadata — the probe
  // mirrored it back, so the wire carried the rewrite.
  await showResultTab(/Metadata/);
  await expect(responsePane()).toContainText('scripted-by-collection');

  // The Scripts tab: the request level's log carries its level prefix
  // (two levels ran) and the call as composed — the collection's row
  // already counted; the decoded reply's title; the two PASS rows.
  await showResultTab(/Scripts/);
  const consoleBlocks = workbench.getByTestId('grpc-script-console-block').filter({ visible: true });
  await expect(consoleBlocks.first()).toContainText('[Request] invoking GetBook unary 1');
  await expect(consoleBlocks.nth(1)).toContainText('decoded down The Open Headers Field Guide');
  const tests = workbench.getByTestId('grpc-script-test-row').filter({ visible: true });
  await expect(tests).toHaveCount(2);
  await expect(tests.nth(0)).toContainText('status is OK');
  await expect(tests.nth(0)).toContainText('PASS');
  await expect(tests.nth(1)).toContainText('one reply');
  await expect(tests.nth(1)).toContainText('PASS');
});

// ── S2: server stream — On message both directions ──────────────────

test('S2 — a server stream runs On message on the ↑ request and every ↓ book; the marks interleave the timeline', async () => {
  await openGrpcRequest('e2esgr02');
  await expect.poll(async () => invokeButton().isEnabled(), { timeout: 15_000 }).toBe(true);
  await invokeButton().click();
  await streamPane().waitFor({ state: 'visible', timeout: 15_000 });
  await expect.poll(async () => timelineMessageRows().count(), { timeout: 20_000 }).toBe(4);
  await statusTag().filter({ hasText: '0 OK' }).waitFor({ state: 'visible', timeout: 15_000 });
  // Before invoke (the collection's level), four On message, After response.
  await expect(scriptsTag()).toHaveText('Scripts · 6');
  await expect(scriptRows()).toHaveCount(6);
  await expect(scriptRows().first()).toContainText('After response');
  await expect(scriptRows().last()).toContainText('Before invoke');
  await expect(scriptRows().last()).toContainText('Scripted Books');

  await showResultTab(/Scripts/);
  const consoleBlocks = workbench.getByTestId('grpc-script-console-block').filter({ visible: true });
  await expect(consoleBlocks).toHaveCount(4);
  await expect(consoleBlocks.first()).toContainText('up 1');
  await expect(consoleBlocks.last()).toContainText('down 4 books/watch-3');
  const tests = workbench.getByTestId('grpc-script-test-row').filter({ visible: true });
  await expect(tests).toHaveCount(1);
  await expect(tests.first()).toContainText('four frames');
  await expect(tests.first()).toContainText('PASS');
});

// ── S3: bidi — no hook on the rider, After response on Stop ─────────

test('S3 — a bidi send has no hook, On message counts the echo, Stop settles After response with the stop recorded', async () => {
  await openGrpcRequest('e2esgr03');
  await expect.poll(async () => invokeButton().isEnabled(), { timeout: 15_000 }).toBe(true);
  await invokeButton().click();
  await workbench
    .getByTestId('grpc-timeline-sent-row')
    .filter({ visible: true })
    .first()
    .waitFor({ state: 'visible', timeout: 5000 });
  const sendButton = workbench.getByTestId('grpc-stream-send').filter({ visible: true }).first();
  await sendButton.click();
  // The ↑ frame and the probe's echo ↓ both land — and both ran On
  // message (live marks, the strip counting them).
  await expect.poll(async () => timelineMessageRows().count(), { timeout: 15_000 }).toBe(2);
  await expect(scriptsTag()).toHaveText('Scripts · 3');

  // Invoke has morphed into Stop — the call settles with the stop
  // recorded and After response runs on it.
  await invokeButton().click();
  await expect(statusTag()).toContainText('1 CANCELLED', { timeout: 15_000 });
  await expect(scriptsTag()).toHaveText('Scripts · 4');
  await showResultTab(/Scripts/);
  const tests = workbench.getByTestId('grpc-script-test-row').filter({ visible: true });
  await expect(tests).toHaveCount(2);
  await expect(tests.nth(0)).toContainText('stopped by the user');
  await expect(tests.nth(0)).toContainText('PASS');
  await expect(tests.nth(1)).toContainText('echo arrived');
  await expect(tests.nth(1)).toContainText('PASS');
});

// ── S4: a collection this device holds ──────────────────────────────

test('S4 — once this device holds the collection, the request’s Scripts tab carries the grant’s chip, and the script mode’s again once it is trusted', async () => {
  const chip = (testId: string): Locator => workbench.getByTestId(testId).filter({ visible: true });
  // Held and trusted through the window's own channel, as a door and the box's press do.
  expect(
    await invoke<{ success: boolean }>({ type: 'oh.arrivalTrust.holdCollection', workspaceId, uid: 'e2esgcol' }),
  ).toEqual({ success: true });
  await openGrpcRequest('e2esgr01');
  await expect(chip('oh-arrival-trust-tag')).toHaveCount(1);
  await expect(chip('oh-script-mode-tag')).toHaveCount(0);

  // A held call goes without its hooks; its strip says so and offers the collection the request lives in.
  // Its box opens under the pointer, whose arrival is dispatched: a window started hidden settles no hover.
  await expect.poll(async () => invokeButton().isEnabled(), { timeout: 15_000 }).toBe(true);
  await invokeButton().click();
  await statusTag().filter({ hasText: '0 OK' }).waitFor({ state: 'visible', timeout: 20_000 });
  const heldTag = chip('oh-response-held-back');
  // The collection's Before invoke and the request's three hooks.
  await expect(heldTag).toHaveText('Not trusted · 4 scripts not run');
  await expect(scriptsTag()).toHaveCount(0);
  await heldTag.dispatchEvent('mouseover');
  const leftOut = chip('oh-left-out-box');
  await expect(leftOut.getByTestId('oh-left-out-script')).toHaveCount(4);
  await expect(leftOut.getByTestId('oh-left-out-script').first()).toContainText(
    'Before invoke · Collection ‘Scripted Books’',
  );
  await expect(leftOut.getByTestId('oh-arrival-trust-grant')).toHaveText('Trust this collection');
  await expect(leftOut).toContainText('Trust it, then try again.');
  await heldTag.dispatchEvent('mouseout');
  await expect(leftOut).toHaveCount(0);

  // A held streaming call says the same while it is still running, off its sent frame, and its box says
  // to start it again: a trust reaches a call where it is invoked.
  await openGrpcRequest('e2esgr03');
  await expect.poll(async () => invokeButton().isEnabled(), { timeout: 15_000 }).toBe(true);
  await invokeButton().click();
  await workbench
    .getByTestId('grpc-timeline-sent-row')
    .filter({ visible: true })
    .first()
    .waitFor({ state: 'visible', timeout: 5000 });
  await expect(chip('grpc-streaming-badge')).toHaveCount(1);
  // The collection's Before invoke and the request's two hooks.
  await expect(heldTag).toHaveText('Not trusted · 3 scripts not run');
  await heldTag.dispatchEvent('mouseover');
  await expect(leftOut.getByTestId('oh-left-out-script')).toHaveCount(3);
  await expect(workbench.getByText(/^This request is running without its scripts/)).toBeVisible();
  await expect(leftOut).toContainText('Trust it, then start it again.');
  await heldTag.dispatchEvent('mouseout');
  await expect(leftOut).toHaveCount(0);
  // Invoke has morphed into Stop: the ended call keeps its tag, in an ended send's words.
  await invokeButton().click();
  await expect(statusTag()).toContainText('1 CANCELLED', { timeout: 15_000 });
  await expect(heldTag).toHaveText('Not trusted · 3 scripts not run');
  await heldTag.dispatchEvent('mouseover');
  await expect(leftOut).toContainText('Trust it, then try again.');
  await heldTag.dispatchEvent('mouseout');
  await expect(leftOut).toHaveCount(0);

  expect(
    await invoke<{ success: boolean }>({ type: 'oh.arrivalTrust.trustCollection', workspaceId, uid: 'e2esgcol' }),
  ).toEqual({ success: true });
  await expect(chip('oh-script-mode-tag')).toHaveCount(1);
  await expect(chip('oh-arrival-trust-tag')).toHaveCount(0);
});
