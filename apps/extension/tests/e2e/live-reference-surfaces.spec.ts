/**
 * A `{{live.…}}` reference on the surfaces beside its popover, on the
 * sample collection a first press makes — real Chromium with the built
 * extension. The sample dials its mock, which nothing runs for a browser
 * alone, so its workflow's run fails here. Each surface says the
 * popover's sentence, from the one read the popover uses.
 *
 *   S1  Typing `{{live.` in a field offers accessToken before its
 *       workflow has run, saying it has not run.
 *   S2  Variable Scope on List notes: the reference's row and the Live
 *       list say it has not run, and the issue under the row names the
 *       workflow that fills it and its step — counted as a variable with
 *       no value yet, not as a miss.
 *   S3  A run from the popover while nothing answers the sample: Variable
 *       Scope names the step that failed, and the row keeps saying "no
 *       value yet": a failed run left none.
 *   S4  The workflow's name in the Variable Scope issue opens the workflow.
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
const WORKFLOW_NAME = 'Keep the token fresh';
const NOT_RUN = 'Not run yet.';
const FAILED = 'signIn failed, and the run ended there.';

let context: BrowserContext;
let extensionId: string;
let page: Page;
let workbench: WorkbenchPage;

async function rowIds(prefix: string, count: number): Promise<string[]> {
  const found = page.locator(`[data-item-id^="${prefix}"]`);
  await expect(found).toHaveCount(count);
  return found.evaluateAll((els) => els.map((el) => el.getAttribute('data-item-id') ?? ''));
}

async function openRequest(name: string): Promise<void> {
  await workbench.showRequestsView();
  const rows = new TreeRows(page);
  for (const id of await rowIds('req-col-', 1)) await rows.expandIfCollapsed(id);
  for (const id of await rowIds('req-folder-', 3)) await rows.expandIfCollapsed(id);
  // The row whose name is this one whole: the sample holds "Create a note" and "Create a note to read back".
  await page
    .locator('[data-item-id^="request-"]')
    .filter({ has: page.getByText(name, { exact: true }) })
    .click();
}

async function openVariableScope(): Promise<void> {
  const tab = page.locator('[data-tool-window="var-scope"][role="tab"]').first();
  if ((await tab.getAttribute('aria-selected')) !== 'true') await tab.click();
}

function notes(): Locator {
  return page.getByTestId('oh-variable-row-note').filter({ visible: true });
}

function issue(): Locator {
  return page.getByTestId('oh-live-reference-issue').filter({ visible: true });
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async () => {
  test.setTimeout(60_000);
  const profileDir = await mkdtemp(path.join(tmpdir(), 'oh-live-reference-surfaces-e2e-'));
  context = await launchExtensionContext(profileDir, extensionPath);
  const sw = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  extensionId = sw.url().split('/')[2]!;

  page = await context.newPage();
  workbench = await WorkbenchPage.open(page, extensionId);
  await expect(page.getByRole('button', { name: /is editing workspace/ })).toBeVisible({ timeout: 20_000 });
  await workbench.collapseRightSidebar();
  await workbench.showRequestsSection();
  await page.getByTestId('sidebar-add-sample-collection').click();
  await expect(workbench.urlInput()).toContainText('/auth/token');
});

test.afterAll(async () => {
  await context?.close();
});

test('S1 — a field offers the live variable before its workflow has run', async () => {
  await openRequest('Create a note');
  await workbench.urlInput().click();
  await page.keyboard.press('End');
  await page.keyboard.type('{{live.');

  const row = page.getByRole('group', { name: /live\.accessToken$/ });
  await expect(row).toBeVisible();
  await expect(row).toContainText(NOT_RUN);
  await page.keyboard.press('Escape');
});

test('S2 — Variable Scope says the reference has not run and names the workflow that fills it', async () => {
  await openRequest('List notes');
  await openVariableScope();

  // The reference's own row, and the Live list under All scopes.
  await expect(notes()).toHaveText([NOT_RUN, NOT_RUN]);
  await expect(issue()).toHaveAttribute('data-state', 'not-run');
  await expect(issue()).toContainText(WORKFLOW_NAME);
  await expect(issue()).toContainText('step signIn');
  await expect(issue()).toContainText(NOT_RUN);
  await expect(page.getByTestId('oh-resolution-issue').filter({ visible: true })).toHaveAttribute(
    'data-reason',
    'live-no-value',
  );
  await expect(page.getByTestId('oh-variables-no-value-count').filter({ visible: true })).toHaveText(
    '⚠ 1 with no value yet',
  );
  await expect(page.getByText('0/1 resolved')).toBeVisible();
  await expect(page.getByText('no live variables defined')).toHaveCount(0);
});

test('S3 — a run that fails from the popover: Variable Scope names the step that failed', async () => {
  // The right sidebar squeezes the Token field to a sliver.
  await workbench.collapseRightSidebar();
  await openRequest('List notes');
  await workbench.openEditorTab(/Authorization/);
  await page.locator('[data-ref="live.accessToken"]').filter({ visible: true }).first().hover();
  const card = page.getByTestId('oh-live-reference-popover');
  await card.getByTestId('oh-live-reference-run').click();
  await expect(card).toHaveAttribute('data-state', 'failed', { timeout: 10_000 });
  await page.keyboard.press('Escape');

  await openVariableScope();
  await expect(notes()).toHaveText([FAILED, FAILED]);
  await expect(issue()).toHaveAttribute('data-state', 'failed');
  await expect(issue()).toContainText(FAILED);
  await expect(
    page.locator('[data-item-id^="request-"]').filter({ has: page.getByText('List notes', { exact: true }) }),
  ).toContainText('no value yet');
});

test('S4 — the workflow’s name in the Variable Scope issue opens the workflow', async () => {
  await issue().getByTestId('oh-live-reference-workflow').click();
  await expect(page.getByTestId('wf-view').filter({ visible: true }).first()).toBeVisible();
});
