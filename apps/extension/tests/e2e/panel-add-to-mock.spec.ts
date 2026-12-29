/**
 * "Add to Mock" on a response observed in the panel.
 *
 * The playground's notes sample answers `GET /notes/note_1` with a note
 * as JSON. Its page asks for it; the panel, on that tab, lists the call.
 *
 *   1. On the call's Response section the button stands in the bar under
 *      the body, right after "Override Response". A press opens the pick
 *      on the route as observed; with no mock in the workspace it offers a
 *      new one, named after the call's host. Add writes it, the message
 *      says what was made, and "Open the mock" fronts the workbench on the
 *      mock's tab, where the route and the note's body stand.
 *   2. The same response added again, to the mock just made, becomes the
 *      first answer of the route the mock already holds.
 *
 * Panel recipe: `panel.html?ohInspectTabId=N` and the debugger's tab pin — a
 * real DevTools window is unreachable from Playwright.
 */

import path from 'node:path';
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');
const PAGE_URL = 'http://127.0.0.1:3000/';
const NOTE_PATH = '/notes/note_1';
/** The bearer the playground's notes sample takes. */
const NOTES_TOKEN = 'oh-notes-sample-access-token';

let context: BrowserContext;
let workbench: WorkbenchPage;
let workbenchPage: Page;
let sitePage: Page;
let panelPage: Page;

async function debuggedTabs(): Promise<number[]> {
  const res = await workbench.rpc<{ snapshot?: { cdp?: { context?: { tabs?: Array<{ tabId: number }> } } } }>(
    'getStatusSnapshot',
  );
  return (res?.snapshot?.cdp?.context?.tabs ?? []).map((tab) => tab.tabId);
}

/** The page asks the notes sample for one note; hands back the status its code saw. */
function askForTheNote(): Promise<number> {
  return sitePage.evaluate(
    ([notePath, token]) => fetch(notePath, { headers: { Authorization: `Bearer ${token}` } }).then((res) => res.status),
    [NOTE_PATH, NOTES_TOKEN],
  );
}

function addToMock(): Locator {
  return panelPage.getByTestId('add-to-mock').filter({ visible: true });
}

test.beforeAll(async () => {
  test.setTimeout(90_000);
  context = await launchExtensionContext('', extensionPath, [
    // Suppress the debugging infobar so attach commits without layout shifts.
    '--silent-debugger-extension-api',
  ]);
  const sw = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const extensionId = sw.url().split('/')[2]!;

  workbenchPage = await context.newPage();
  workbench = await WorkbenchPage.open(workbenchPage, extensionId);

  // Debug mode is an explicit choice: the spec makes it through the persisted settings, as a settings surface does.
  await workbenchPage.evaluate(
    () =>
      new Promise<void>((resolve) => {
        chrome.storage.local.set(
          { 'oh.settings.user': { 'inspection.cdpEnabled': true }, panelOnboardingCompleted: true },
          () => resolve(),
        );
      }),
  );

  sitePage = await context.newPage();
  await sitePage.goto(PAGE_URL);
  const tabId = await workbench.tabIdForUrl(PAGE_URL);

  // A pin sent while the background is still starting is dropped: pin until the tab is in the attach roster.
  await expect(async () => {
    await workbench.rpc('setCdpTabPin', { tabId, pinned: true });
    expect(await debuggedTabs()).toContain(tabId);
  }).toPass({ timeout: 20_000 });

  panelPage = await context.newPage();
  // A crashed panel fails every locator with a bare not-found: surface the page error itself.
  panelPage.on('pageerror', (err) => console.error('[panel pageerror]', err.stack ?? err.message));
  await panelPage.goto(`chrome-extension://${extensionId}/panel.html?ohInspectTabId=${tabId}`);
  await panelPage.locator('.dt-panel-root').waitFor({ state: 'visible', timeout: 5_000 });

  // The page loads again under the panel: its document becomes a row, and the call made next is watched whole.
  await sitePage.reload();
  await expect(panelPage.locator('.dt-row').first()).toBeVisible();
});

test.afterAll(async () => {
  await context.close();
});

test('an observed response becomes a route of a new mock, and its message leads to the mock’s tab', async () => {
  test.setTimeout(60_000);
  expect(await askForTheNote()).toBe(200);
  const row = panelPage.locator('.dt-row').filter({ hasText: 'note_1' }).first();
  await row.locator('.dt-col-name-text').click();
  await panelPage
    .locator('.dt-detail-sections:visible button')
    .filter({ hasText: /^Response$/ })
    .click();

  // In the bar under the body, right after the rule's own button, under the "api" mark.
  await expect(addToMock()).toHaveText('Add to Mock');
  await expect(addToMock()).toHaveClass(/dt-btn--api/);
  await expect(addToMock().locator('xpath=preceding-sibling::button[1]')).toHaveText('Override Response');

  await addToMock().click();
  const card = panelPage.getByTestId('add-to-mock-card');
  await expect(card.getByTestId('add-to-mock-route')).toHaveText(`GET ${NOTE_PATH} → 200`);
  // No mock in the workspace yet: a new one, named after the call's host.
  await expect(card.getByTestId('add-to-mock-name')).toHaveValue('127.0.0.1');
  await card.getByTestId('add-to-mock-name').fill('Notes');
  await card.getByTestId('add-to-mock-confirm').click();

  const said = panelPage.getByTestId('add-to-mock-said');
  await expect(said).toHaveAttribute('data-kind', 'new-route');
  await expect(said).toContainText(`GET ${NOTE_PATH} added to Notes.`);
  await said.getByTestId('add-to-mock-open').click();

  // The workbench, on the mock's tab at the new route: the path and the body the server sent.
  const editor = workbenchPage.getByTestId('mock-editor').filter({ visible: true });
  await expect(editor).toBeVisible({ timeout: 15_000 });
  await expect(editor).toContainText(NOTE_PATH);
  await expect(editor).toContainText('Release checklist');
});

test('the same response added again becomes the first answer of the route the mock holds', async () => {
  await addToMock().click();
  const card = panelPage.getByTestId('add-to-mock-card');
  // The pick stands on the workspace's one mock now: no name to write.
  await expect(card).toContainText('Notes');
  await expect(card.getByTestId('add-to-mock-name')).toHaveCount(0);
  await card.getByTestId('add-to-mock-confirm').click();

  const said = panelPage.getByTestId('add-to-mock-said').last();
  await expect(said).toHaveAttribute('data-kind', 'new-answer');
  await expect(said).toContainText(`Answer added to GET ${NOTE_PATH} in Notes, placed first.`);
});
