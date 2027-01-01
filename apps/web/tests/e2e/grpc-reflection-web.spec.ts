/**
 * A gRPC request defined by its own server, in the built tab behind a
 * built server: the Service definition tab asks the server by reflection,
 * the answer is kept on the device, and a call is written and read from
 * it with no spec linked. The playground's gRPC probe is the server.
 *
 *   R1  A Protobuf spec the workspace holds (R5 links it).
 *   R2  Before any ask: the tab's ask and Invoke wait for an address;
 *       the lock is turned and its popover leads to the Settings tab's
 *       TLS & trust group;
 *       with one written and no method named, a press of Invoke opens
 *       the method list, and the open list asks the server by itself
 *       and fills in place.
 *   R3  The tab followed that answer: the stamp, the counts; a call
 *       written from the kept answer comes back `0 OK`.
 *   R4  A refresh at an address where nothing listens: the stamp names
 *       the address the kept answer came from, the failure has its own
 *       line and marks the tab, the earlier counts stay; "Try again"
 *       spins while the server is asked and then says when it tried; the
 *       method list says the failure in a line of its own with "Try again",
 *       the earlier methods still listed; a press on the list's
 *       "Using server reflection" opens the tab.
 *   R5  The failure was of that address: the first one written again
 *       takes it away. A linked spec stands with no ask, its "Refresh"
 *       spinning for the read and saying in its hint when the spec was
 *       read; a pick of Server reflection brings the kept answer back.
 *   R6  A device that never asked: the saved request names its method
 *       as unresolved, Invoke says it asks first, and ONE press asks
 *       the server and then calls.
 *   R7  A press whose ask gets no definition makes no call and says
 *       why in the result.
 *   R8  Generate Collection, beside the tab's counts and at the right
 *       end of the method list's "Using server reflection" row once the
 *       server answered; pressed
 *       in the list: a collection named by the address, its address a
 *       variable every request writes, the first method's tab opened
 *       with its method resolved and nobody asked, and its call back
 *       `0 OK`.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. The playground is
 * started here unless its origin already answers.
 */

import { expect, type Locator, type Page, test } from '@playwright/test';
import { ensurePlayground, PLAYGROUND_GRPC_PORT } from './fixtures/playground';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import {
  collapseRightSidebar,
  type InvitedPerson,
  showRequestsView,
  signInOnNewDevice,
  trustWorkspacesJoined,
} from './fixtures/served-tab';

// Port etiquette: off every other suite's server port.
const SERVER_PORT = 24837;
const ADDRESS = `127.0.0.1:${PLAYGROUND_GRPC_PORT}`;
// Nothing listens here: an ask fails on this machine and no call leaves it.
const DEAD_ADDRESS = '127.0.0.1:9';

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };

let server: ServedServer;
let stopPlayground: (() => void) | undefined;
let page: Page;

const visible = (testId: string): Locator => page.getByTestId(testId).filter({ visible: true }).first();
const tab = (name: string): Locator => page.getByRole('tab', { name, exact: true }).filter({ visible: true }).first();
const menu = (): Locator => page.locator('.ant-dropdown').filter({ visible: true });
const definitionTab = (): Locator => visible('grpc-definition-tab');
/** What the way to ask again says of the kept answer, under the pointer; the pointer is taken off after. */
async function stampSays(): Promise<string> {
  await visible('grpc-definition-reflect-again').hover();
  const said = await visible('grpc-definition-stamp').innerText();
  await page.mouse.move(0, 0);
  await expect(page.getByTestId('grpc-definition-stamp').filter({ visible: true })).toHaveCount(0);
  return said;
}
const methodList = (): Locator => visible('grpc-method-select');
const requestPane = (): Locator => visible('grpc-url-input').locator('xpath=ancestor::div[@tabindex="-1"][1]');
const definitionDot = (): Locator => tab('Service definition').locator('[data-testid="oh-section-unresolved"]');

/** Name the row the sidebar just made: its inline field holds the default label, selected. */
async function typedName(defaultLabel: RegExp, name: string): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const el = document.activeElement;
        return el instanceof HTMLInputElement ? el.value : '';
      }),
    )
    .toMatch(defaultLabel);
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');
}

async function openMethodList(): Promise<Locator> {
  await methodList().click();
  const popup = page.locator('.ant-select-dropdown').filter({ visible: true }).last();
  await expect(popup).toBeVisible();
  return popup;
}

/** Wipe what this device keeps of every gRPC request's server, and load the page again: a device that never asked. */
async function forgetKeptAnswersAndReload(): Promise<void> {
  // A `clear()` of the store: the page holds its connection open, so the database cannot be deleted under it.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('openheaders-grpc-definition');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const clear = db.transaction('reflection', 'readwrite').objectStore('reflection').clear();
          clear.onerror = () => reject(clear.error);
          clear.onsuccess = () => {
            db.close();
            resolve();
          };
        };
      }),
  );
  await page.reload();
  await expect(page.getByRole('button', { name: 'Settings menu' })).toBeVisible({ timeout: 15_000 });
  // A reload does not reopen the request's tab for sure.
  if ((await page.getByTestId('grpc-url-input').filter({ visible: true }).count()) === 0) {
    await showRequestsView(page);
    await page.locator('[data-item-id]').filter({ hasText: 'Get a book' }).filter({ visible: true }).first().click();
  }
  await expect(visible('grpc-url-input')).toBeVisible({ timeout: 15_000 });
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);

test.beforeAll(async ({ browser }) => {
  stopPlayground = await ensurePlayground();
  server = await startServedServer({ port: SERVER_PORT, label: 'grpc-reflection-web' });
  // A first request, so the workspace holds a collection to add the gRPC request to.
  await server.callTool('requests_save', {
    request: {
      name: 'A first request',
      method: 'GET',
      url: 'http://127.0.0.1:9/',
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
    },
  });
  const listed = (await server.callTool('workspaces_list', {})) as { workspaces: Array<{ id: string }> };
  const workspaceId = listed.workspaces[0].id;
  const john = await server.admin({
    type: 'oh.daemon.users.create',
    displayName: JOHN.name,
    email: JOHN.email,
    password: JOHN.password,
    grants: [{ workspaceId, role: 'owner' }],
  });
  await server.admin({ type: 'oh.daemon.users.setDaemonAdmin', userId: john.userId, allowed: true });

  page = await signInOnNewDevice(browser, server.origin, JOHN);
  await page.setViewportSize({ width: 1280, height: 900 });
  await trustWorkspacesJoined(page, [workspaceId]);
  await showRequestsView(page);
  await expect(page.getByText('You now have access to a workspace')).toHaveCount(0, { timeout: 30_000 });
  await collapseRightSidebar(page);
});

test.afterAll(async () => {
  await page?.context().close();
  await server?.stop();
  stopPlayground?.();
  if (server && test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test('R1 — a Protobuf spec the workspace holds', async () => {
  const specsHeader = page.getByRole('button', { name: /SPECS/ }).filter({ visible: true }).first();
  if ((await specsHeader.getAttribute('aria-expanded')) !== 'true') await specsHeader.click();
  await visible('sidebar-create-spec').click();
  await menu()
    .getByRole('menuitem', { name: /Protobuf 3/ })
    .first()
    .click();
  await typedName(/^New Specification/, 'Notes Calls');
  await expect(visible('spec-header-name')).toHaveText('Notes Calls');
});

test('R2 — before any ask: the tab and Invoke wait for an address; Invoke opens the method list, which asks by itself', async () => {
  const row = page.locator('[data-item-id^="req-col-"]').filter({ visible: true }).first();
  await row.hover();
  await row.locator('.rules-sidebar-collection-actions .anticon-plus').first().click();
  await menu().getByRole('menuitem', { name: 'Add Request' }).first().hover();
  await page
    .locator('.ant-dropdown-menu-submenu-popup')
    .filter({ visible: true })
    .getByRole('menuitem', { name: /gRPC$/ })
    .first()
    .click();
  await typedName(/^New gRPC Request/, 'Get a book');
  await expect(visible('grpc-url-input')).toBeVisible();

  expect(await page.getByRole('tab').filter({ visible: true }).allInnerTexts()).toEqual(
    expect.arrayContaining(['Scripts', 'Service definition', 'Settings', 'Spec']),
  );
  await tab('Service definition').click();
  await expect(visible('grpc-definition-reflect')).toBeDisabled();
  await expect(definitionTab()).toContainText('Enter the server address first.');
  await expect(visible('grpc-invoke-button')).toBeDisabled();

  await visible('grpc-url-input').fill(ADDRESS);
  // The probe is plaintext h2c.
  await visible('grpc-tls-lock').click();
  await expect(visible('grpc-tls-lock')).toHaveAttribute('data-tls', 'off');
  // The lock's popover leads to the Settings tab's TLS & trust group.
  await visible('grpc-tls-lock').hover();
  await expect(visible('grpc-tls-popover')).toContainText('Enable TLS');
  await visible('grpc-tls-settings').click();
  await expect(tab('Settings')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('button', { name: 'TLS & trust' }).filter({ visible: true }).first()).toBeInViewport();
  await tab('Service definition').click();
  await expect(visible('grpc-definition-reflect')).toBeEnabled();
  await expect(visible('grpc-definition-reflect')).toHaveText('Use server reflection');
  await expect(page.getByTestId('grpc-definition-in-use').filter({ visible: true })).toHaveCount(0);

  // No method is named: a press of Invoke opens the method list, and the open list asks the server.
  await expect(visible('grpc-invoke-button')).toBeEnabled();
  await visible('grpc-invoke-button').click();
  const popup = page.locator('.ant-select-dropdown').filter({ visible: true }).last();
  await expect(popup).toContainText('openheaders.playground.v1.BookService', { timeout: 30_000 });
  await expect(visible('grpc-method-source')).toHaveText('Using server reflection');
  await expect(popup.locator('.ant-select-item-option').filter({ hasText: 'Use server reflection' })).toHaveCount(0);
  await page.keyboard.press('Escape');
});

test('R3 — the tab followed the answer: reflection in use, when it answered, and a call written from the kept answer', async () => {
  await expect(visible('grpc-definition-in-use')).toHaveText('Using server reflection');
  await expect(page.getByTestId('grpc-definition-reflect').filter({ visible: true })).toHaveCount(0);
  expect(await stampSays()).toMatch(/^Reflected /);

  const popup = await openMethodList();
  await expect(popup).toContainText('openheaders.playground.v1.BookService');
  await popup.locator('.ant-select-item-option[title="GetBook"]').first().click();
  await expect(methodList()).toContainText('BookService / GetBook');

  await tab('Message').click();
  await visible('grpc-use-example').click();
  await visible('grpc-invoke-button').click();
  await expect(requestPane()).toContainText('0 OK', { timeout: 30_000 });
  await expect(visible('grpc-invoke-button')).toHaveText('Invoke', { timeout: 30_000 });
});

test('R4 — an ask again that gives nothing: its card, the dot, the earlier answer kept, the address it came from', async () => {
  await tab('Service definition').click();
  await visible('grpc-url-input').fill(DEAD_ADDRESS);
  expect(await stampSays()).toContain(`from ${ADDRESS}`);

  await visible('grpc-definition-reflect-again').click();
  await expect(visible('grpc-definition-tab-fault')).toBeVisible({ timeout: 60_000 });
  await expect(visible('grpc-definition-tab-fault-sentence')).toHaveText(
    'The server didn’t answer with its definition.',
  );
  await expect(visible('grpc-definition-tab-fault-retry')).toHaveText('Try again');
  await expect(visible('grpc-definition-in-use')).toHaveText('Using server reflection');
  await expect(definitionDot()).toHaveCount(1);

  // A second try shows: the button spins while the server is asked, then a line says when it tried.
  await expect(page.getByTestId('grpc-definition-tab-fault-tried').filter({ visible: true })).toHaveCount(0);
  await visible('grpc-definition-tab-fault-retry').click();
  await expect(visible('grpc-definition-tab-fault-retry')).toHaveClass(/ant-btn-loading/);
  await expect(visible('grpc-definition-tab-fault-tried')).toHaveText(/^Tried again at \d.* · no change$/, {
    timeout: 60_000,
  });
  await expect(visible('grpc-definition-tab-fault-retry')).not.toHaveClass(/ant-btn-loading/);

  // The method list says it too, the earlier methods still listed under where they came from.
  const popup = await openMethodList();
  await expect(visible('grpc-method-reflect-failed')).toContainText(/^Reflection failed: .*Try again$/, {
    timeout: 60_000,
  });
  await expect(popup).toContainText('openheaders.playground.v1.BookService');
  await expect(visible('grpc-method-source')).toHaveText('Using server reflection');

  // That line is the way back to the tab.
  await tab('Message').click();
  await openMethodList();
  await visible('grpc-method-source').getByRole('button', { name: 'Using server reflection' }).click();
  await expect(tab('Service definition')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.ant-select-dropdown').filter({ visible: true })).toHaveCount(0);
});

test('R5 — a linked spec stands in the box, and the turn to server reflection brings the server’s answer back', async () => {
  // The failure was of the other address: writing the first one again takes its line and its dot away.
  await visible('grpc-url-input').fill(ADDRESS);
  await expect(page.getByTestId('grpc-definition-tab-fault').filter({ visible: true })).toHaveCount(0);
  await expect(definitionDot()).toHaveCount(0);
  expect(await stampSays()).not.toContain(' from ');

  await tab('Spec').click();
  await visible('grpc-spec-select').click();
  await page
    .locator('.ant-select-item-option')
    .filter({ hasText: 'Notes Calls' })
    .filter({ visible: true })
    .first()
    .click();
  await expect(visible('grpc-spec-select')).toContainText('Notes Calls');

  await tab('Service definition').click();
  await expect(visible('grpc-definition-spec-box')).toContainText('Notes Calls');
  await expect(visible('grpc-definition-spec-open')).toBeVisible();
  await expect(visible('grpc-definition-spec-refresh')).toBeVisible();
  // The box's Refresh spins for its read, and its hint says when the spec was read.
  await visible('grpc-definition-spec-refresh').click();
  await expect(visible('grpc-definition-spec-refresh')).toHaveClass(/ant-btn-loading/);
  await expect(visible('grpc-definition-spec-refresh')).not.toHaveClass(/ant-btn-loading/);
  await visible('grpc-definition-spec-refresh').hover();
  await expect(visible('grpc-definition-spec-read-at')).toHaveText(/^Read at \d.*Refresh$/);
  await expect(page.getByTestId('grpc-definition-in-use').filter({ visible: true })).toHaveCount(0);
  await expect(definitionDot()).toHaveCount(0);

  await visible('grpc-definition-reflect').click();
  await expect(visible('grpc-definition-in-use')).toHaveText('Using server reflection', { timeout: 30_000 });
  await expect(visible('grpc-definition-spec-box')).not.toContainText('Notes Calls');
  await expect(page.getByTestId('grpc-definition-spec-open').filter({ visible: true })).toHaveCount(0);
});

test('R6 — a device that never asked: one press of Invoke asks the server and then calls', async () => {
  // The request as a teammate would receive it: its address and its method saved, no spec linked.
  // The Save button's icon is named too: its accessible name is "save Save".
  await page.getByRole('button', { name: 'save Save', exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByRole('button', { name: /Saved$/ }).filter({ visible: true })).toHaveCount(1, {
    timeout: 15_000,
  });
  await forgetKeptAnswersAndReload();

  await expect(methodList()).toContainText('GetBook (unresolved)');
  await tab('Service definition').click();
  await expect(page.getByTestId('grpc-definition-in-use').filter({ visible: true })).toHaveCount(0);
  await expect(visible('grpc-invoke-button')).toBeEnabled();
  await visible('grpc-invoke-button').hover();
  await expect(page.getByText('asks the server for its definition first')).toBeVisible();

  await visible('grpc-invoke-button').click();
  await expect(methodList()).toContainText('BookService / GetBook', { timeout: 30_000 });
  await expect(visible('grpc-definition-in-use')).toHaveText('Using server reflection');
  await expect(requestPane()).toContainText('0 OK', { timeout: 30_000 });
});

test('R7 — a press whose ask gets no definition makes no call and says why', async () => {
  await forgetKeptAnswersAndReload();
  await visible('grpc-url-input').fill(DEAD_ADDRESS);
  await visible('grpc-invoke-button').click();
  const detail = visible('grpc-response-error-detail');
  await expect(detail).toBeVisible({ timeout: 60_000 });
  await expect(detail).toContainText(/^Reflection failed: /);
  await expect(definitionDot()).toHaveCount(1);
});

test('R8 — Generate Collection: the server’s methods as a collection, the first one opened and called', async () => {
  await visible('grpc-url-input').fill(ADDRESS);
  await tab('Service definition').click();
  // Nothing is kept of the server on this device: there is nothing to make a collection from yet.
  await expect(page.getByTestId('grpc-definition-in-use').filter({ visible: true })).toHaveCount(0);
  await visible('grpc-definition-reflect').click();
  await expect(visible('grpc-definition-in-use')).toHaveText('Using server reflection', { timeout: 30_000 });

  // The method list's last line ends with it; pressed there, the list closes and the collection is made.
  await openMethodList();
  await expect(visible('grpc-method-source')).toHaveText('Using server reflection');
  // One row: the link stands to the right of the reflection line, level with it.
  const line = await visible('grpc-method-source').boundingBox();
  const link = await visible('grpc-method-generate-collection').boundingBox();
  if (line === null || link === null) throw new Error('the list’s last row is not drawn');
  expect(link.x).toBeGreaterThan(line.x + line.width);
  expect(Math.abs(link.y + link.height / 2 - (line.y + line.height / 2))).toBeLessThan(line.height / 2);
  await visible('grpc-method-generate-collection').click();
  await expect(page.locator('.ant-select-dropdown').filter({ visible: true })).toHaveCount(0);
  await expect(page.getByText(`Generated "${ADDRESS}" — 7 gRPC requests`)).toBeVisible({ timeout: 30_000 });
  // A reload does not bring the requests' list back for sure.
  await showRequestsView(page);
  await expect(
    page.locator('[data-item-id^="req-col-"]').filter({ hasText: ADDRESS }).filter({ visible: true }),
  ).toHaveCount(1);

  // The first method's tab: its address the collection's variable, its method read from the answer handed to it.
  await expect(visible('grpc-url-input')).toHaveText('{{baseUrl}}', { timeout: 15_000 });
  await expect(methodList()).toContainText('BookService / GetBook');
  await tab('Service definition').click();
  await expect(visible('grpc-definition-in-use')).toHaveText('Using server reflection');
  expect(await stampSays()).not.toContain(' from ');

  await visible('grpc-invoke-button').click();
  await expect(requestPane()).toContainText('0 OK', { timeout: 30_000 });
});
