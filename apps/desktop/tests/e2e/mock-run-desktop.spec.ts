/**
 * A mock run from its tab on the desktop host — the built app's own
 * window, where the main process holds the door:
 *
 *   D1  a new mock with one route, moved to this spec's port and saved,
 *       shows its address before Start, quiet, and starts: the address
 *       turns to the running mark with the row and the tab, the row's
 *       end shows the port.
 *   D2  the address answers: the route's answer for a call it takes, the
 *       runner's own 404 — naming the call — for one no route takes.
 *   D3  the Log tab, in view beside the left side with no press: its
 *       count follows the calls, a row a call with the newest first, a
 *       call no route took marked apart, the row of the Start under
 *       them; a call opens with both halves and their bodies and is shut
 *       by what its face shows, and "Open the route" lands on the Routes
 *       tab.
 *   D4  the State tab: a list route saved while the mock runs is handed
 *       over with no press; its rows follow the calls that write it, as
 *       JSON; Clear puts the list back to its seed rows.
 *   D5  a save from outside the tab — the row renamed in the sidebar —
 *       hands nothing over: the banner says the mock runs an older
 *       version, and Update hands it over, its state kept.
 *   D6  Stop: the address and the marks go quiet, nothing
 *       listens on the port, the State tab says a mock keeps state only
 *       while it runs, and the Log keeps its calls with the rows of what
 *       happened among them: the Start, the two hand-overs, the Stop.
 *   D7  a request whose address lands on the mock: the chip after the
 *       address says the mock is not running and its card offers Start;
 *       the send goes out all the same, nothing answers, and the
 *       Response pane says the mock is not running, with Start; started
 *       from there, the same send is answered, and the card opens the
 *       mock.
 *   D8  the Log's filter: a part of the path in the box lists the calls
 *       that hold it and says how many of the log's, the row of the
 *       Start waiting meanwhile; a menu offers what the log holds and
 *       its pick narrows the list; picks that leave no call say so, and
 *       "Clear filters" brings every row back. The tab's count stays the
 *       log's.
 *   D9  the Log's Header menu: it offers the names of the headers the
 *       calls carried, each with its count — the name every call carried
 *       with the log's, a call's own header with one, lower-cased; its
 *       pick lists that call, and the menu's Clear brings every row back.
 *   D10 the Activity Monitor: its Mocks row says one runs and at which
 *       port; its arrow fronts API Requests and nothing ends; stopped
 *       where it is listed, the row says none runs.
 *   D11 Open in new request: the mark on the header's address, the mark
 *       at the end of a route's row and the link on the Log's "Started"
 *       row each start a request at the mock's address — the bare
 *       address, or the route's method and path — and the route's
 *       request is answered by the mock once it runs.
 *   D12 a call opened in the Log carries the same mark: it starts a
 *       request with the call's method, path and body at the mock's
 *       address, and the mock answers it as it answered the call.
 *   D13 the header's menu keeps the address as a variable: the app's
 *       "Set as variable" window opens under the address with it filled
 *       in, Save takes a name, and a request written with that variable
 *       lands on the mock.
 *   D14 the Code face: the header's switch shows the mock's file in
 *       place of Routes and Settings with the Log still beside it, the
 *       text's row of buttons over it and its strip under it; a route
 *       pressed in the sidebar is marked down the text's edge; a
 *       route written there with no id answers once saved, and the text
 *       is then the saved file; a text that does not read says so and
 *       holds Visual until it is put right; Visual lists the route.
 *
 * Nothing is seeded: the mock is made by the sidebar's own `+`, the
 * request is the sample collection's first. Requires
 * `pnpm turbo build --filter=@openheaders/desktop`.
 */

import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type ElectronApplication, expect, type Locator, type Page, test } from '@playwright/test';
import { TreeRows } from '../../../extension/tests/e2e/pages/tree-rows';
import { WorkbenchPage } from '../../../extension/tests/e2e/pages/workbench-page';
import { launchDesktopApp } from './fixtures/launch-app';

const APP_ROOT = path.resolve(__dirname, '../..');
// Port etiquette: fresh ports off every prior suite (ledger through 22837).
const DAEMON_PORT = 22937;
const MOCK_PORT = 22938;
const ADDRESS = `http://127.0.0.1:${MOCK_PORT}`;
// The key that takes a text's caret to its end.
const TEXT_END = process.platform === 'darwin' ? 'Meta+ArrowDown' : 'Control+End';

let electronApp: ElectronApplication;
let page: Page;
let mockNodeId: string;

const editor = (): Locator => page.getByTestId('mock-editor');
const address = (): Locator => editor().getByTestId('mock-editor-address');
const row = (): Locator => page.locator(`[data-item-id="${mockNodeId}"]`);
const tab = (): Locator => page.locator(`[data-tab-id="${mockNodeId}"]`);

test.describe.configure({ mode: 'serial' });
test.setTimeout(30_000);

test.beforeAll(async () => {
  test.setTimeout(90_000);
  const userData = await mkdtemp(path.join(tmpdir(), 'oh-mock-run-desktop-e2e-'));
  await mkdir(path.join(userData, 'data'), { recursive: true });
  await writeFile(
    path.join(userData, 'data', 'settings.json'),
    JSON.stringify({
      schemaVersion: 1,
      values: { 'oh.settings.user': { 'backend.bindPort': DAEMON_PORT } },
      secrets: {},
    }),
  );

  electronApp = await launchDesktopApp(APP_ROOT, userData);
  page = await electronApp.firstWindow();
  await expect
    .poll(
      async () => {
        try {
          const res = await page.evaluate(async () => {
            const bridge = (window as unknown as { oh: { invoke(m: Record<string, unknown>): Promise<unknown> } }).oh;
            return (await bridge.invoke({ type: 'getActiveWorkspaceId' })) as { activeWorkspaceId: string | null };
          });
          return typeof res.activeWorkspaceId === 'string';
        } catch {
          return false;
        }
      },
      { timeout: 60_000 },
    )
    .toBe(true);

  const workbench = new WorkbenchPage(page);
  const notifications = page.locator('[role="tab"][data-tool-window="notifications"]').first();
  if ((await notifications.getAttribute('aria-selected')) === 'true') await notifications.click();
  await workbench.showRequestsSection();
});

test.afterAll(async () => {
  await electronApp?.close().catch(() => undefined);
});

test('D1 — a new mock with one route starts: the address, the marks and the port show', async () => {
  await page.getByTestId('sidebar-create-mock').filter({ visible: true }).first().click();
  await expect(editor()).toBeVisible();
  const rows = page.locator('[data-item-id^="mock-"]');
  await expect(rows).toHaveCount(1);
  mockNodeId = (await rows.getAttribute('data-item-id')) ?? '';

  await editor().getByTestId('mock-add-route').click();
  await editor().getByTestId('mock-tab-settings').click();
  const port = editor().getByTestId('mock-settings').getByRole('spinbutton');
  await port.fill(String(MOCK_PORT));
  await port.press('Tab');
  await editor().locator('button').filter({ hasText: 'Save' }).click();
  await expect(editor().locator('button').filter({ hasText: 'Saved' })).toBeVisible();

  // The saved port's address stands before Start, quiet.
  await expect(address()).toContainText(ADDRESS);
  await expect(address().locator('[data-running="false"]')).toHaveCount(1);
  await editor().getByTestId('mock-start').click();

  await expect(editor().getByTestId('mock-run-refusal')).toHaveCount(0);
  await expect(editor().getByTestId('mock-stop')).toBeVisible();
  await expect(address()).toContainText(ADDRESS);
  await expect(address().locator('[data-running="true"]')).toHaveCount(1);
  await expect(row().locator('[data-running="true"]')).toHaveCount(1);
  await expect(row().getByTestId('mock-row-port')).toHaveText(`:${MOCK_PORT}`);
  await expect(tab().locator('[data-running="true"]')).toHaveCount(1);
});

test('D2 — the address answers: the route for a call it takes, the 404 for a call nothing takes', async () => {
  const taken = await fetch(`${ADDRESS}/`);
  expect(taken.status).toBe(200);

  const missed = await fetch(`${ADDRESS}/nothing`);
  expect(missed.status).toBe(404);
  expect(await missed.json()).toEqual({ error: 'No route matched', method: 'GET', path: '/nothing' });
});

test('D3 — the Log tab counts the calls, lists them newest first beside the left side, and opens one', async () => {
  // The count follows the two calls of D2 with no press: the engine told the window of them.
  const label = editor().getByTestId('mock-tab-log');
  await expect(label.getByTestId('oh-section-count')).toHaveText('2');

  const posted = await fetch(`${ADDRESS}/nothing?page=2`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Buy milk' }),
  });
  expect(posted.status).toBe(404);
  await expect(label.getByTestId('oh-section-count')).toHaveText('3');

  // The Log is in view with no press of its tab, beside the Settings tab D1 left shown.
  const log = editor().getByTestId('mock-log');
  await expect(log).toBeVisible();
  await expect(editor().getByTestId('mock-settings')).toBeVisible();
  await expect(log.locator('[data-testid^="mock-log-row-"]')).toHaveCount(3);
  await expect(log.locator('[data-testid^="mock-log-row-"]').first()).toHaveAttribute('data-testid', 'mock-log-row-3');
  await expect(log.getByTestId('mock-log-row-1')).toContainText('Unnamed');
  await expect(log.getByTestId('mock-log-row-1')).not.toHaveAttribute('data-missed', 'true');
  await expect(log.getByTestId('mock-log-row-2')).toContainText('No route matched');
  await expect(log.getByTestId('mock-log-row-2')).toHaveAttribute('data-missed', 'true');
  await expect(log.getByTestId('mock-log-foot')).toHaveText('The latest 500 calls, kept until the mock starts again.');
  // Under the calls, the row of D1's Start: no call, and not counted as one.
  await expect(log.locator('.oh-mock-log-row').last()).toHaveAttribute('data-testid', 'mock-log-event-started');
  await expect(log.getByTestId('mock-log-event-started')).toContainText(`Started on :${MOCK_PORT}`);

  await log.getByTestId('mock-log-row-3').click();
  const pane = log.getByTestId('mock-call-pane');
  await expect(pane.getByTestId('mock-call-answer')).toHaveText('No route matched');
  await expect(pane.getByTestId('mock-call')).toContainText('page');
  await expect(pane.getByTestId('mock-call')).toContainText(`127.0.0.1:${MOCK_PORT}`);
  await expect(pane.getByTestId('mock-call-message-viewer')).toContainText('title');
  await expect(pane.getByTestId('mock-reply-message-viewer')).toContainText('error');
  await expect(pane.getByTestId('mock-call-open-route')).toHaveCount(0);

  // The call is shut by what its face shows: the way back where it took the pane, the close mark beside the list.
  await pane
    .locator('[data-testid="mock-call-back"], [data-testid="mock-call-close"]')
    .filter({ visible: true })
    .click();
  await expect(pane).toHaveCount(0);
  await log.getByTestId('mock-log-row-1').click();
  await expect(pane.getByTestId('mock-call-answer')).toHaveText('Unnamed');
  await pane.getByTestId('mock-call-open-route').click();
  await expect(editor().getByTestId('mock-routes')).toBeVisible();
});

const menuItem = (name: string): Locator =>
  page.locator('.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu-item', { hasText: name }).first();

function postNote(title: string): Promise<Response> {
  return fetch(`${ADDRESS}/notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  });
}

test('D4 — the State tab: a list saved while the mock runs is handed over, its rows follow the calls, Clear puts it back', async () => {
  // D3 left the Routes tab shown. What adds a route is the list's own, or the one under the
  // picker line where the window leaves the list no room beside the route.
  const picker = editor().getByTestId('mock-route-picker');
  if (await picker.isVisible()) {
    await picker.click();
    await page.getByTestId('mock-picker-routes-add').click();
  } else await editor().getByTestId('mock-routes-add').click();
  await menuItem('Add a list route').click();
  await editor().getByTestId('mock-route-path').fill('/notes');
  await editor().locator('button').filter({ hasText: 'Save' }).click();
  await expect(editor().locator('button').filter({ hasText: 'Saved' })).toBeVisible();

  // The save handed the running mock the list: the State tab shows it with no press of Update.
  await editor().getByTestId('mock-tab-state').click();
  const state = editor().getByTestId('mock-state');
  await expect(state.getByTestId('mock-state-rows')).toHaveText('0 rows');
  await expect(editor().getByTestId('mock-older-version')).toHaveCount(0);
  await expect(editor().getByTestId('mock-tab-state').getByTestId('oh-section-count')).toHaveCount(0);

  const posted = await postNote('Buy milk');
  expect(posted.status).toBe(201);
  expect(await posted.json()).toEqual({ id: 1, title: 'Buy milk' });
  await expect(state.getByTestId('mock-state-rows')).toHaveText('1 row');
  await expect(state.getByTestId('mock-state-message-viewer')).toContainText('Buy milk');

  expect((await postNote('Call John Doe')).status).toBe(201);
  await expect(state.getByTestId('mock-state-rows')).toHaveText('2 rows');
  await expect(state.getByTestId('mock-state-message-viewer')).toContainText('Call John Doe');

  await state.getByTestId('mock-state-clear').click();
  await expect(state.getByTestId('mock-state-rows')).toHaveText('0 rows');
  await expect(editor().getByTestId('mock-run-refusal')).toHaveCount(0);
  expect(await (await fetch(`${ADDRESS}/notes`)).json()).toEqual([]);
});

test('D5 — a save from outside the tab: the banner says an older version runs, and Update hands it over', async () => {
  expect((await postNote('Buy milk')).status).toBe(201);
  const state = editor().getByTestId('mock-state');
  await expect(state.getByTestId('mock-state-rows')).toHaveText('1 row');

  // The row renamed in the sidebar is a save of the mock that this tab did not make.
  await row().hover();
  await row().locator('.rules-sidebar-item-menu').click();
  await menuItem('Rename').click();
  const rename = page.locator('.rules-sidebar-rename-input');
  await rename.fill('Notes');
  await rename.press('Enter');

  const banner = editor().getByTestId('mock-older-version');
  await expect(banner).toContainText('Running an older version: the saved mock has changed.');
  await expect(editor().getByTestId('mock-values-line')).toHaveCount(0);

  await editor().getByTestId('mock-update').click();
  await expect(banner).toHaveCount(0);
  await expect(editor().getByTestId('mock-run-refusal')).toHaveCount(0);
  // An Update keeps the store.
  await expect(state.getByTestId('mock-state-rows')).toHaveText('1 row');
});

test('D6 — Stop: the address and the marks go quiet, nothing listens, the state is gone, the Log keeps its rows', async () => {
  await editor().getByTestId('mock-stop').click();

  await expect(editor().getByTestId('mock-start')).toBeVisible();
  await expect(address()).toContainText(ADDRESS);
  await expect(address().locator('[data-running="false"]')).toHaveCount(1);
  await expect(row().locator('[data-running="true"]')).toHaveCount(0);
  await expect(row().getByTestId('mock-row-port')).toHaveCount(0);
  await expect(tab().locator('[data-running="true"]')).toHaveCount(0);
  await expect(fetch(`${ADDRESS}/`)).rejects.toThrow();

  await expect(editor().getByTestId('mock-state-empty')).toContainText('A mock keeps state only while it runs.');

  await editor().getByTestId('mock-tab-log').click();
  const log = editor().getByTestId('mock-log');
  // Three calls of D2 and D3, three of D4 (two POSTs, one GET), one of D5.
  await expect(log.locator('[data-testid^="mock-log-row-"]')).toHaveCount(7);
  // Among them what happened to the mock: its Start under every call, D4's save and D5's Update
  // each handing it the saved mock, its Stop over every call — which says what the line did.
  await expect(log.locator('.oh-mock-log-row').first()).toHaveAttribute('data-testid', 'mock-log-event-stopped');
  await expect(log.getByTestId('mock-log-event-stopped')).toContainText('Stopped');
  await expect(log.getByTestId('mock-log-event-updated')).toHaveCount(2);
  await expect(log.locator('.oh-mock-log-row').last()).toHaveAttribute('data-testid', 'mock-log-event-started');
  await expect(editor().getByTestId('mock-log-stopped')).toHaveCount(0);
});

test('D7 — a request whose address lands on the mock: the chip, a send nothing answers and its word, Start, the answer', async () => {
  const workbench = new WorkbenchPage(page);
  const chip = page.getByTestId('mock-landing-chip').filter({ visible: true });
  const card = page.getByTestId('mock-landing-card').filter({ visible: true });

  // The sample's first request opens; the address it comes with lands on the mock the sample came with.
  await page.getByTestId('sidebar-add-sample-collection').click();
  const input = workbench.urlInput();
  await expect(input).toContainText('/auth/token');
  await expect(chip).toHaveAttribute('aria-label', 'Mock · Notes sample · not running');

  await input.click();
  await input.evaluate((el) => document.getSelection()?.selectAllChildren(el));
  await page.keyboard.insertText(`${ADDRESS}/notes`);
  await page.keyboard.press('Escape');

  // D6 stopped the mock: it is known by its saved port, and the chip says where it stands.
  await expect(chip).toHaveAttribute('data-standing', 'not-running');
  await expect(chip).toHaveAttribute('aria-label', 'Mock · Notes · not running');
  await chip.click();
  await expect(card.getByTestId('mock-landing-address')).toHaveText(ADDRESS);
  await expect(card.getByTestId('mock-start')).toBeVisible();
  await chip.click();
  await expect(card).toHaveCount(0);

  // The send goes out — something else may answer on the port. Nothing does, and the pane says why.
  await workbench.send();
  await workbench.responseErrorText();
  const note = page.getByTestId('mock-not-running-note').filter({ visible: true });
  await expect(note).toContainText('The mock "Notes" is not running.');
  await expect(fetch(`${ADDRESS}/`)).rejects.toThrow();

  // Start is offered there, and pressed by the person alone.
  await note.getByTestId('mock-start').click();
  await expect(chip).toHaveAttribute('data-standing', 'running');
  await expect(note).toHaveCount(0);

  // The same send, answered by the mock's list.
  await workbench.send();
  expect(await workbench.responseStatusText()).toContain('201');

  // The card's way to the mock.
  await chip.click();
  await card.getByTestId('mock-landing-open').click();
  await expect(card).toHaveCount(0);
  await expect(editor()).toBeVisible();
});

test("D8 — the Log's filter: the path box, a menu's picks, no call left and the way back", async () => {
  // D7's Start opened a new log, and its send is that log's first call.
  expect((await fetch(`${ADDRESS}/notes`)).status).toBe(200);
  expect((await fetch(`${ADDRESS}/nothing`)).status).toBe(404);
  expect((await postNote('Buy milk')).status).toBe(201);

  const log = editor().getByTestId('mock-log');
  const calls = log.locator('[data-testid^="mock-log-row-"]');
  const count = editor().getByTestId('mock-tab-log').getByTestId('oh-section-count');
  const shown = log.getByTestId('mock-log-filter-count');
  await expect(calls).toHaveCount(4);
  await expect(count).toHaveText('4');
  await expect(shown).toHaveCount(0);

  // A part of the path: the one call that holds it, and no row that is no call.
  const box = log.getByTestId('mock-log-filter-path');
  await box.fill('NOTH');
  await expect(calls).toHaveCount(1);
  await expect(log.getByTestId('mock-log-row-3')).toBeVisible();
  await expect(shown).toHaveText('1 of 4');
  await expect(log.getByTestId('mock-log-event-started')).toHaveCount(0);
  await expect(count).toHaveText('4');
  await box.fill('');
  await expect(calls).toHaveCount(4);
  await expect(log.getByTestId('mock-log-event-started')).toHaveCount(1);

  // The Method menu offers what the log holds, each with its count; its pick narrows the list.
  const method = log.getByTestId('mock-log-filter-method');
  await method.click();
  await expect(page.getByTestId('mock-log-filter-method-value-GET')).toHaveText('GET2');
  await page.getByTestId('mock-log-filter-method-value-POST').click();
  await expect(calls).toHaveCount(2);
  await expect(method).toHaveText('POST');
  await page.keyboard.press('Escape');

  // A status no POST came back with: no call is left, and the Log says so.
  await log.getByTestId('mock-log-filter-status').click();
  await page.getByTestId('mock-log-filter-status-value-404').click();
  await page.keyboard.press('Escape');
  await expect(calls).toHaveCount(0);
  await expect(shown).toHaveText('0 of 4');
  await expect(log.getByTestId('mock-log-no-match')).toContainText('No call matches.');

  await log.getByTestId('mock-log-filter-clear').click();
  await expect(calls).toHaveCount(4);
  await expect(method).toHaveText('Method');
  await expect(shown).toHaveCount(0);
  await expect(log.getByTestId('mock-log-event-started')).toHaveCount(1);
});

test("D9 — the Log's Header menu: the names the calls carried, a name's pick and Clear", async () => {
  expect((await fetch(`${ADDRESS}/notes`, { headers: { 'X-Trace-Id': 'trace-1' } })).status).toBe(200);

  const log = editor().getByTestId('mock-log');
  const calls = log.locator('[data-testid^="mock-log-row-"]');
  await expect(calls).toHaveCount(5);

  // A name every call carried reads the log's count; the one call's own name reads one, however it was spelled.
  const header = log.getByTestId('mock-log-filter-header');
  await expect(header).toHaveText('Header');
  await header.click();
  await expect(page.getByTestId('mock-log-filter-header-value-host')).toHaveText('host5');
  await expect(page.getByTestId('mock-log-filter-header-value-x-trace-id')).toHaveText('x-trace-id1');

  await page.getByTestId('mock-log-filter-header-value-x-trace-id').click();
  await expect(calls).toHaveCount(1);
  await expect(log.getByTestId('mock-log-row-5')).toBeVisible();
  await expect(header).toHaveText('x-trace-id');
  await expect(log.getByTestId('mock-log-filter-count')).toHaveText('1 of 5');

  await page.getByTestId('mock-log-filter-header-clear').click();
  await expect(calls).toHaveCount(5);
  await expect(header).toHaveText('Header');
});

test('D10 — the Activity Monitor says a mock runs and at which port, leads to API Requests, and ends nothing', async () => {
  // The window stays put away until it is asked for: the System pill's link opens it.
  await page.getByTestId('status-pill').click();
  await page.getByTestId('status-open-activity-monitor').click();
  const mocks = page.getByTestId('activity-monitor-panel').getByTestId('activity-monitor-service').filter({
    hasText: 'Mocks',
  });
  await expect(mocks).toContainText(`1 running · port ${MOCK_PORT}`);
  // The row leads to its surface: it offers no Stop of its own.
  await expect(mocks.getByRole('button')).toHaveCount(1);

  // The window that owns the mocks is put away first, so the arrow is what fronts it.
  const requests = page.locator('[role="tab"][data-tool-window="api-requests"]').first();
  if ((await requests.getAttribute('aria-selected')) === 'true') await requests.click();
  await expect(requests).toHaveAttribute('aria-selected', 'false');
  await mocks.getByRole('button', { name: 'Open API Requests' }).click();
  await expect(requests).toHaveAttribute('aria-selected', 'true');
  expect((await fetch(`${ADDRESS}/notes`)).status).toBe(200);

  // Stopped where it is listed, the row says none runs at its next read.
  await editor().getByTestId('mock-stop').click();
  await expect(mocks).toContainText('none running', { timeout: 15_000 });
});

test('D11 — Open in new request: the header’s mark, a route row’s mark and the Log’s link each start a request at the mock’s address', async () => {
  const workbench = new WorkbenchPage(page);
  const input = workbench.urlInput();
  const routeRows = page.locator(`[data-item-id^="mock-route-${mockNodeId.slice('mock-'.length)}-"]`);

  // Stopped, the mock is known by its saved port: the mark stands on its address and opens it bare.
  await editor().getByTestId('mock-open-request').click();
  await expect(input).toHaveText(ADDRESS);

  // A route's row carries the mark at its end: the route's method and path at the address.
  await new TreeRows(page).expandIfCollapsed(mockNodeId);
  await routeRows.filter({ hasText: '/notes' }).first().locator('.rules-sidebar-item-hover-action').click();
  await expect(input).toHaveText(`${ADDRESS}/notes`);

  // Started, the Log's first row offers the same request.
  await tab().click();
  await editor().getByTestId('mock-start').click();
  await expect(address().locator('[data-running="true"]')).toHaveCount(1);
  await editor().getByTestId('mock-log-send-request').click();
  await expect(input).toHaveText(ADDRESS);

  // The route's request, sent as it was opened, is answered by the mock.
  await routeRows.filter({ hasText: '/notes' }).first().locator('.rules-sidebar-item-hover-action').click();
  await expect(input).toHaveText(`${ADDRESS}/notes`);
  await workbench.send();
  expect(await workbench.responseStatusText()).toContain('200');
});

test('D12 — a call opened in the Log is sent again from a new request: its method, path and body at the mock’s address', async () => {
  const workbench = new WorkbenchPage(page);

  // A call from outside the app: a POST to the list, with a query the list does not read.
  const made = await fetch(`${ADDRESS}/notes?tag=release`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'Release checklist' }),
  });
  expect(made.status).toBe(201);

  // The newest row is that call; opened, its line carries the mark.
  await tab().click();
  const log = editor().getByTestId('mock-log');
  const newest = log.locator('[data-testid^="mock-log-row-"]').first();
  await expect(newest).toContainText('/notes');
  await expect(newest).toContainText('201');
  await newest.click();
  const pane = log.getByTestId('mock-call-pane');
  await expect(pane.getByTestId('mock-call')).toContainText('release');
  await pane.getByTestId('mock-call-open-request').click();

  // An unsaved request named by the call, at the mock's address; sent as opened, the list takes it as it took the call.
  await expect(page.locator('.rules-tab').filter({ hasText: 'POST /notes' })).toBeVisible();
  await expect(workbench.urlInput()).toContainText(`${ADDRESS}/notes`);
  await workbench.send();
  expect(await workbench.responseStatusText()).toContain('201');
  expect(await workbench.responseEcho<{ title: string }>()).toMatchObject({ title: 'Release checklist' });
});

test('D13 — the header’s menu keeps the address as a variable: the window opens under it with the address, and Save takes a name', async () => {
  await tab().click();
  await editor().getByRole('button', { name: 'More actions', exact: true }).click();
  await page.getByTestId('mock-set-as-variable').click();

  // The app's own window, under the address pill, with the address as the value and no name yet.
  const kept = page.locator('[data-variable-popover-root]');
  await expect(kept).toContainText('Set as new variable');
  await expect(kept).toContainText(ADDRESS);
  const pill = await address().boundingBox();
  const box = await kept.boundingBox();
  expect(box?.y ?? 0).toBeGreaterThanOrEqual((pill?.y ?? 0) + (pill?.height ?? 0));
  const save = kept.getByRole('button', { name: 'Save' });
  await expect(save).toBeDisabled();

  await kept.getByPlaceholder('Variable name').fill('mockAddress');
  await expect(save).toBeEnabled();
  await save.click();
  await expect(kept).toHaveCount(0);

  // The variable holds the address: a request written with it lands on the mock.
  const workbench = new WorkbenchPage(page);
  await editor().getByTestId('mock-open-request').click();
  await workbench.urlInput().click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('{{mockAddress}}/notes');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('mock-landing-chip').filter({ visible: true })).toHaveAttribute(
    'data-standing',
    'running',
  );
});

test('D14 — the Code face: the mock’s file in place of the tabs, a route written there answers once saved, and Visual lists it', async () => {
  await tab().click();
  await editor().getByTestId('mock-face-code').click();
  const code = editor().getByTestId('mock-code');
  // The text stands where the route the tab shows is written: a route's own lines are in view, whichever it is.
  await expect(code).toContainText(/kind:\s*(answers|list)/);
  await expect(editor().getByTestId('mock-tab-routes')).toHaveCount(0);
  await expect(editor().getByTestId('mock-log')).toBeVisible();
  // Laid out as a spec's text is: the text's own buttons over it, the strip under it.
  await expect(code.getByTestId('mock-code-toolbar').getByTestId('spec-editor-menu')).toBeVisible();
  await expect(code.getByTestId('mock-code-clean')).toHaveText('No problems found');

  // A route pressed in the sidebar stands in view, marked down the text's edge as a spec's part is.
  const routeRows = page.locator(`[data-item-id^="mock-route-${mockNodeId.slice('mock-'.length)}-"]`);
  await new TreeRows(page).expandIfCollapsed(mockNodeId);
  await routeRows.filter({ hasText: '/notes' }).first().click();
  await expect(code.locator('.oh-spec-nav-section').first()).toBeVisible();
  await expect(code).toContainText(/kind:\s*list\s*path:\s*\/notes/);

  // A route written on one line with no id, after the file's last.
  await code.locator('.monaco-editor').click();
  await page.keyboard.press(TEXT_END);
  await page.keyboard.insertText('  - { kind: list, path: /tags, seedRows: "[]" }');
  await page.keyboard.press('Escape');
  await expect(editor().getByTestId('mock-code-problem')).toHaveCount(0);
  await editor().locator('button').filter({ hasText: 'Save' }).click();
  await expect(editor().locator('button').filter({ hasText: 'Saved' })).toBeVisible();

  // The mock runs: the save handed it the route, and the text is the saved file — at its end, the row in the
  // file's own form.
  await expect.poll(async () => (await fetch(`${ADDRESS}/tags`)).status).toBe(200);
  await code.locator('.monaco-editor').click();
  await page.keyboard.press(TEXT_END);
  await expect(code).toContainText(/kind:\s*list\s*path:\s*\/tags/);
  await expect(code).not.toContainText('{ kind: list');

  // A stray letter after the last route is no mock's file: said over the text, and Visual waits until it is taken out.
  await page.keyboard.insertText('x');
  const problem = editor().getByTestId('mock-code-problem');
  await expect(problem).toContainText('This code does not read as a mock yet');
  await expect(editor().getByTestId('mock-face').locator('.ant-segmented-item-disabled')).toHaveCount(1);
  await page.keyboard.press('Backspace');
  await expect(problem).toHaveCount(0);

  await editor().getByTestId('mock-face-visual').click();
  await expect(editor().getByTestId('mock-routes')).toContainText('/tags');
});
