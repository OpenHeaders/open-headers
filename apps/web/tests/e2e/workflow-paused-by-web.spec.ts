/**
 * Who paused a workflow's schedule, by name, across a team — a spawned
 * headless server serves the built web app to three browser profiles,
 * each a device of its own with a signed-in person: John Doe, Jane Doe,
 * and a second device Jane signs in on after the pause.
 *
 * The workflow is Token — one call — on a 30 s interval, over a rig this
 * spec hosts: a token that always answers.
 *
 *   P1  John runs the workflow once: its row stands in Workflow Status on
 *       his page, and on Jane's with no run of her own — a run's value
 *       reaches every device of the workspace.
 *   P2  John presses the row's Pause. His own page says when and no name,
 *       on the row, on the workflow's Environments card and beside Resume
 *       schedule in its header: a device's own write names nobody.
 *   P3  Jane's page says "paused by John Doe" on the same three places:
 *       the server stamped the pause with the person who sent it and
 *       wrote his name into the workspace's people record.
 *   P4  A device that signs in after the pause says the name too: the
 *       workspace it is handed keeps who each field is by.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. It dials no playground.
 *
 * Seeding: the server boots once to mint its workspace (a marker MCP
 * write), then its storage gains the collection, the request, the
 * workflow and its live variable — the extension's Workflow Status seed,
 * built and schema-validated under that package's tsx — and the server
 * starts again on them; each sign-in replicates them down.
 */

import { spawnSync } from 'node:child_process';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Browser, chromium, expect, type Locator, type Page, test } from '@playwright/test';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import { collapseRightSidebar, type InvitedPerson, showWorkflowsView, signInOnNewDevice } from './fixtures/served-tab';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const SEED_SCRIPT = path.join(REPO_ROOT, 'apps/extension/tests/e2e/fixtures/workflow-status-extension-seed.ts');
// Port etiquette: off every other suite's server port.
const SERVER_PORT = 23237;
const WORKFLOW_UID = 'e2ewzwf1';

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };
const JANE: InvitedPerson = { name: 'Jane Doe', email: 'jane.doe@openheaders.io', password: 'jane-first-password' };

const PAUSED_NO_NAME = /^paused · /;
const PAUSED_BY_JOHN = /^paused by John Doe · /;

let server: ServedServer;
let rig: http.Server;
let browser: Browser;
let workspaceId: string;
let johnPage: Page;
let janePage: Page;

/** A token that always answers, on a port of its own. */
async function startTokenRig(): Promise<http.Server> {
  const tokens = http.createServer((req, res) => {
    if (req.url !== '/token') {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ token: 't-1' }));
  });
  await new Promise<void>((resolve) => tokens.listen(0, '127.0.0.1', resolve));
  return tokens;
}

/** Admit a person to the server with a grant on the workspace; their id. */
async function admit(person: InvitedPerson, role: 'owner' | 'editor'): Promise<string> {
  const [created] = await server.adminOverWire([
    {
      type: 'oh.daemon.users.create',
      displayName: person.name,
      email: person.email,
      password: person.password,
      grants: [{ workspaceId, role }],
    },
  ]);
  const payload = created.payload as { ok: boolean; error?: string; userId?: string };
  expect(payload.ok, payload.error).toBe(true);
  return payload.userId ?? '';
}

function visible(page: Page, testId: string): Locator {
  return page.getByTestId(testId).filter({ visible: true }).first();
}

/** The workflow's row in Workflow Status — it has run in one environment, so it has one. */
function statusRow(page: Page): Locator {
  return page.locator(`[data-testid="wf-status-row"][data-workflow-uid="${WORKFLOW_UID}"]`);
}

/** A person's device on the workflow: its tab on the Overview, and the Workflow Status window open beside it. */
async function openWorkflowOn(person: InvitedPerson): Promise<Page> {
  const page = await signInOnNewDevice(browser, server.origin, person);
  await showWorkflowsView(page);
  await collapseRightSidebar(page);
  await page.locator(`[data-item-id="workflow-${WORKFLOW_UID}"]`).click();
  await visible(page, 'wf-panel-tab-overview').click();
  const statusTab = page.locator('[data-tool-window="workflow-status"][role="tab"]').first();
  await statusTab.click();
  await expect(statusTab).toHaveAttribute('aria-selected', 'true');
  return page;
}

/** The paused line on the three places a page draws it: the row, the Environments card, the header's schedule list. */
async function expectPausedLine(page: Page, line: RegExp): Promise<void> {
  await expect(statusRow(page).getByTestId('wf-status-paused-line')).toHaveText(line, { timeout: 10_000 });
  await expect(visible(page, 'wf-env-paused')).toHaveText(line);
  const schedule = visible(page, 'wf-header-schedule');
  await schedule.click();
  const list = page.getByTestId('wf-schedule-menu').filter({ visible: true });
  await expect(list.getByTestId('wf-schedule-pause')).toContainText('Resume schedule');
  await expect(list.getByTestId('wf-schedule-pause-when')).toHaveText(line);
  await schedule.click();
  await expect(list).toHaveCount(0);
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async () => {
  test.setTimeout(120_000);
  rig = await startTokenRig();
  const rigOrigin = `http://127.0.0.1:${(rig.address() as AddressInfo).port}`;

  // Boot once to mint the workspace and learn its id.
  server = await startServedServer({ port: SERVER_PORT, label: 'paused-by' });
  await server.callTool('rules_create', {
    rule: {
      name: 'Paused by marker rule',
      type: 'header',
      enabled: false,
      published: false,
      conditions: [{ type: 'url-filter', values: ['https://api.openheaders.io/*'] }],
      action: {
        requestHeaders: [{ operation: 'override', headerName: 'X-Paused-By', value: 'marker' }],
        responseHeaders: [],
      },
    },
  });
  const listed = (await server.callTool('workspaces_list', {})) as { workspaces: Array<{ id: string }> };
  expect(listed.workspaces[0]).toBeTruthy();
  workspaceId = listed.workspaces[0].id;

  const seeded = spawnSync('pnpm', ['--filter', '@openheaders/extension', 'exec', 'tsx', SEED_SCRIPT], {
    cwd: REPO_ROOT,
    env: { ...process.env, OH_E2E_RIG_ORIGIN: rigOrigin, OH_E2E_WORKSPACE_ID: workspaceId },
    encoding: 'utf-8',
  });
  expect(seeded.status, seeded.stderr).toBe(0);
  await server.restartWith(JSON.parse(seeded.stdout) as Record<string, unknown>);

  // John is the server's admin too: a server with none draws the setup card, not the sign-in form.
  const johnId = await admit(JOHN, 'owner');
  const [promoted] = await server.adminOverWire([
    { type: 'oh.daemon.users.setDaemonAdmin', userId: johnId, allowed: true },
  ]);
  expect((promoted.payload as { ok: boolean }).ok).toBe(true);
  await admit(JANE, 'editor');

  browser = await chromium.launch();
  johnPage = await openWorkflowOn(JOHN);
  janePage = await openWorkflowOn(JANE);
});

test.afterAll(async () => {
  await browser?.close();
  await server?.stop();
  rig?.closeAllConnections();
  rig?.close();
  if (server && test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test('P1 — John runs the workflow once: its row stands in Workflow Status on his page, and on Jane’s with no run of hers', async () => {
  await visible(johnPage, 'wf-run').click();
  await expect(visible(johnPage, 'wf-view')).toHaveAttribute('data-run-verdict', 'passed', { timeout: 10_000 });

  await expect(statusRow(johnPage)).toHaveCount(1);
  await expect(statusRow(johnPage)).toContainText('Token');
  await expect(statusRow(janePage)).toHaveCount(1, { timeout: 10_000 });
});

test('P2 — John presses Pause on the row: his own page says when, and no name', async () => {
  const pause = statusRow(johnPage).getByTestId('wf-status-pause');
  await expect(pause).toHaveText('Pause');
  await pause.click();

  await expect(statusRow(johnPage).getByTestId('wf-status-paused')).toHaveText('PAUSED');
  await expectPausedLine(johnPage, PAUSED_NO_NAME);
});

test('P3 — Jane’s page says who: "paused by John Doe" on the row, the Environments card and the schedule list', async () => {
  await expect(statusRow(janePage).getByTestId('wf-status-paused')).toHaveText('PAUSED', { timeout: 10_000 });
  await expectPausedLine(janePage, PAUSED_BY_JOHN);
});

test('P4 — a device that signs in after the pause says who too', async () => {
  const latePage = await openWorkflowOn(JANE);

  await expect(statusRow(latePage).getByTestId('wf-status-paused')).toHaveText('PAUSED', { timeout: 10_000 });
  await expectPausedLine(latePage, PAUSED_BY_JOHN);
});
