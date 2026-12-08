/**
 * The popover on a `{{live.…}}` reference, on the sample collection a
 * first press makes — real Chromium with the built extension, the
 * playground's notes sample (`server/notes-sample.ts`) as the server.
 *
 *   L1  List notes reads `{{live.accessToken}}`: the card on the token
 *       names the workflow that fills it and its step, says it has not
 *       run, offers Run, and holds no field to type into.
 *   L2  Run from the card with no API key in the vault: the card names
 *       the step that failed and offers the run again.
 *   L3  The key set, Run again from the card: the server is called for
 *       one token, the card holds the value masked and says when it
 *       was made.
 *   L4  Override… on the card takes a value typed by hand: the card says
 *       it is overridden and offers no run, the reference still reads
 *       as resolved. Clear override gives the workflow's value back,
 *       and List notes sends it.
 *   L5  The workflow's name on the card opens the workflow and closes
 *       the card.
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
const SAMPLE_CALLS_URL = 'http://127.0.0.1:3000/notes-sample/calls';
const SAMPLE_API_KEY = 'oh-notes-sample-api-key';
const WORKFLOW_NAME = 'Keep the token fresh';

let context: BrowserContext;
let extensionId: string;
let page: Page;
let workbench: WorkbenchPage;

async function tokenCalls(): Promise<number> {
  const response = await fetch(SAMPLE_CALLS_URL, { cache: 'no-store' });
  return ((await response.json()) as { token: number }).token;
}

async function rowIds(prefix: string, count: number): Promise<string[]> {
  const found = page.locator(`[data-item-id^="${prefix}"]`);
  await expect(found).toHaveCount(count);
  return found.evaluateAll((els) => els.map((el) => el.getAttribute('data-item-id') ?? ''));
}

/** Open List notes on its Authorization tab, where the bearer token is the live reference. */
async function openListNotesAuth(): Promise<void> {
  await workbench.showRequestsView();
  const rows = new TreeRows(page);
  for (const id of await rowIds('req-col-', 1)) await rows.expandIfCollapsed(id);
  for (const id of await rowIds('req-folder-', 3)) await rows.expandIfCollapsed(id);
  await page.locator('[data-item-id^="request-"]').filter({ hasText: 'List notes' }).click();
  await workbench.openEditorTab(/Authorization/);
}

function card(): Locator {
  return page.getByTestId('oh-live-reference-popover');
}

async function hoverTheReference(): Promise<void> {
  await page.locator('[data-ref="live.accessToken"]').filter({ visible: true }).first().hover();
  await expect(card()).toBeVisible();
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async () => {
  test.setTimeout(60_000);
  const profileDir = await mkdtemp(path.join(tmpdir(), 'oh-live-reference-popover-e2e-'));
  context = await launchExtensionContext(profileDir, extensionPath);
  const sw = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  extensionId = sw.url().split('/')[2]!;

  // Onboarding gate — popup PAGE evaluate (the seeding law).
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.evaluate(
    () => new Promise<void>((resolve) => chrome.storage.local.set({ onboardingCompleted: true }, () => resolve())),
  );
  await popup.close();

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

test('L1 — the card names the workflow that fills the reference and offers its run, with no field', async () => {
  await openListNotesAuth();
  await hoverTheReference();

  await expect(card()).toHaveAttribute('data-state', 'not-run');
  await expect(card().getByTestId('oh-live-reference-workflow')).toContainText(WORKFLOW_NAME);
  await expect(card()).toContainText('step signIn');
  await expect(card().getByTestId('oh-live-reference-line')).toHaveText('Not run yet.');
  await expect(card().getByTestId('oh-live-reference-run')).toHaveText('Run');
  await expect(card().locator('[contenteditable="true"]')).toHaveCount(0);
});

test('L2 — Run from the card with no API key: the card names the step that failed', async () => {
  await card().getByTestId('oh-live-reference-run').click();
  await expect(card()).toHaveAttribute('data-state', 'failed', { timeout: 10_000 });
  await expect(card().getByTestId('oh-live-reference-line')).toHaveText('signIn failed, and the run ended there.');
  await expect(card().getByTestId('oh-live-reference-run')).toHaveText('Run again');
});

test('L3 — the key set, Run again from the card: the card holds the value, masked', async () => {
  const variablesTab = page.locator('[data-tool-window="variables"][role="tab"]').first();
  if ((await variablesTab.getAttribute('aria-selected')) !== 'true') await variablesTab.click();
  await page.locator('[data-item-id="vault-row"]').first().click();
  const nameInput = page.getByPlaceholder('Add secret…').filter({ visible: true }).first();
  // The placeholder row's sortable wrapper carries aria-disabled, which
  // the driver reads as a disabled input — focus and type instead.
  await nameInput.evaluate((el) => (el as HTMLInputElement).focus());
  await page.keyboard.type('API_KEY');
  await page.getByPlaceholder('Value').filter({ visible: true }).first().fill(SAMPLE_API_KEY);
  await page.getByRole('button', { name: /Save$/ }).filter({ visible: true }).first().click();
  await page
    .getByRole('button', { name: /Saved$/ })
    .filter({ visible: true })
    .first()
    .waitFor({ state: 'visible' });
  // The Variables tool window squeezes the Token field to a sliver.
  await workbench.collapseRightSidebar();

  const before = await tokenCalls();
  await openListNotesAuth();
  await hoverTheReference();
  await card().getByTestId('oh-live-reference-run').click();

  await expect(card()).toHaveAttribute('data-state', 'value', { timeout: 10_000 });
  await expect(card().getByTestId('oh-live-reference-value')).toHaveText('••••••••');
  await expect(card().getByTestId('oh-live-reference-line')).toHaveText(/^last /);
  await expect(card().getByTestId('oh-live-reference-run')).toHaveText('Run again');
  expect(await tokenCalls()).toBe(before + 1);
});

test('L4 — an override typed on the card is kept and said, and Clear override gives the value back', async () => {
  const reference = page.locator('[data-ref="live.accessToken"]').filter({ visible: true }).first();

  await card().getByTestId('oh-live-reference-override').click();
  await expect(card().locator('[contenteditable="true"]')).toBeFocused();
  await page.keyboard.insertText('typed-by-hand');
  await card().getByTestId('oh-live-reference-save').click();
  await expect(card()).toHaveCount(0);

  await hoverTheReference();
  await expect(card()).toHaveAttribute('data-state', 'value');
  await expect(card().getByTestId('oh-live-reference-line')).toHaveText(
    'Overridden by hand. The workflow’s value is not used.',
  );
  await expect(card().locator('[contenteditable="true"]')).toHaveText('typed-by-hand');
  await expect(card().getByTestId('oh-live-reference-run')).toHaveCount(0);
  await expect(reference).not.toHaveClass(/oh-template-ref-unresolved/);

  await card().getByTestId('oh-live-reference-clear-override').click();
  await expect(card()).toHaveCount(0);

  await hoverTheReference();
  await expect(card().getByTestId('oh-live-reference-value')).toHaveText('••••••••');
  await expect(card().getByTestId('oh-live-reference-line')).toHaveText(/^last /);
  await expect(reference).not.toHaveClass(/oh-template-ref-unresolved/);

  // The workflow's token is on the wire again: the sample answers a token it issued, and no other.
  await workbench.send();
  expect(await workbench.responseStatusText()).toContain('200');
});

test('L5 — the workflow’s name on the card opens the workflow', async () => {
  await hoverTheReference();
  await card().getByTestId('oh-live-reference-workflow').click();
  await expect(card()).toHaveCount(0);
  await expect(page.getByTestId('wf-view').filter({ visible: true }).first()).toBeVisible();
});
