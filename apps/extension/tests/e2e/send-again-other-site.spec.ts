/**
 * "Send again" and "Edit and Send again" for a request to another site whose
 * wire carries headers the browser wrote by itself.
 *
 * A page that asks with a cache mode has the browser write that mode's
 * headers on the wire (`Cache-Control: max-age=0` for `no-cache`, `Pragma`
 * and `Cache-Control: no-cache` for `no-store` and `reload`), and a
 * revalidation carries the cache's own `If-None-Match`. The page set none of
 * them. Handed back to the page as its own, any one of them turns a plain
 * request to another site into one the browser first asks leave for — and a
 * collector that answers the plain request refuses that question, so the
 * request is never sent ("The page could not send this request.").
 *
 * The playground's page `/src/send-again/index.html` fires each such request
 * to the playground's other origin (`127.0.0.1` asks `localhost`: one
 * server, two sites to the browser), where `/send-again/collect` answers a
 * plain request and refuses a preflight with 403, as the collectors of
 * analytics libraries do; `/send-again/arrivals` reads back what came.
 *
 *   1. With Debug mode on, a plain POST made with `cache: 'no-cache'` is
 *      made again by its page: no preflight is asked, and it arrives as it
 *      first did — the same body and content type, and the `Cache-Control`
 *      the browser wrote again for the mode.
 *   2. A GET under `no-cache` and one under `no-store` likewise.
 *   3. A revalidation, whose wire carried the cache's `If-None-Match`,
 *      likewise: the browser asks the server again by itself.
 *   4. A `Cache-Control` the page set itself is the page's own: it is handed
 *      back, with the page's other header, and arrives again.
 *   5. From the request's Headers, "Send again ▾ → Send only" asks first, a
 *      POST, and sends it once; "Edit and Send again" opens a copy that
 *      lists the page's content type and no `Cache-Control`, and its Send
 *      shows the answer, not a refusal.
 *   6. A request the collector refuses at its preflight is listed as two
 *      rows that stay together under the Fetch/XHR chip: the preflight with
 *      its 403, and the request, whose status reads "CORS error" with the
 *      browser's own verdict on hover.
 *   7. "Send only" on that request is refused again, and says so in a short
 *      message that ends with what the row of the request it made reads:
 *      "CORS error".
 *   8. A copy of it lists the header the page set. Its Send is refused at
 *      the preflight too: under the copy stand the details of the request
 *      that send made, under one line that says the same after the mark a
 *      failed request's row carries.
 *   9. With Debug mode off a GET is made again the same way: no preflight.
 *
 * Panel recipe: `panel.html?ohInspectTabId=N` and the debugger's tab pin — a
 * real DevTools window is unreachable from Playwright.
 */

import path from 'node:path';
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');
const PAGE_URL = 'http://127.0.0.1:3000/src/send-again/index.html';

/** One request as the playground's collector received it. */
interface Arrival {
  method: string;
  headers: Record<string, string>;
  body: string;
}

interface Answer {
  ok: boolean;
  status?: number;
  reason?: string;
}

declare global {
  interface Window {
    ohSendAgainFire(name: string): Promise<string>;
    ohSendAgainArrivals(name: string): Promise<Arrival[]>;
  }
}

let context: BrowserContext;
let workbench: WorkbenchPage;
let sitePage: Page;
let panelPage: Page;
let tabId: number;

/** Has the page make one of its cases' requests; hands back what the page's code saw. */
function fire(name: string): Promise<string> {
  return sitePage.evaluate((each) => window.ohSendAgainFire(each), name);
}

/** What the collector received for a case, in order. */
function arrivals(name: string): Promise<Arrival[]> {
  return sitePage.evaluate((each) => window.ohSendAgainArrivals(each), name);
}

/**
 * The rows of a case's requests to the collector: the page names each case with its own load. The page's reads of
 * the arrivals are listed too, under the same case: `collect?` keeps them out.
 */
function rowsOf(name: string): Locator {
  return panelPage.locator('.dt-row').filter({ hasText: `collect?case=${name}.` });
}

async function debuggedTabs(): Promise<number[]> {
  const res = await workbench.rpc<{ snapshot?: { cdp?: { context?: { tabs?: Array<{ tabId: number }> } } } }>(
    'getStatusSnapshot',
  );
  return (res?.snapshot?.cdp?.context?.tabs ?? []).map((tab) => tab.tabId);
}

/**
 * The ask the panel's "Send again" sends, for one row. A refusal for a request that has not ended, or whose record
 * has not landed, sent nothing: asked again.
 */
async function sendAgain(row: Locator, confirmed = false): Promise<Answer> {
  const requestId = await row.getAttribute('data-row-id');
  for (let attempt = 0; ; attempt++) {
    const answer = await workbench.rpc<Answer>('sendRequestAgain', { tabId, requestId, confirmed });
    const notReady = ['in-flight', 'not-kept', 'body-not-kept'].includes(answer.reason ?? '');
    if (!notReady || attempt >= 25) return answer;
    await panelPage.waitForTimeout(200);
  }
}

const methodsOf = (arrived: readonly Arrival[]): string[] => arrived.map((each) => each.method);

/** Opens a row by its name: the middle of a row the debugger built is its initiator's link. */
async function openHeadersOf(row: Locator): Promise<Locator> {
  await row.locator('.dt-col-name-text').click();
  await panelPage
    .locator('.dt-detail-sections:visible button')
    .filter({ hasText: /^Headers$/ })
    .click();
  return panelPage.locator('.dt-headers-pane:visible details.dt-section').first();
}

test.beforeAll(async () => {
  test.setTimeout(90_000);
  context = await launchExtensionContext('', extensionPath, [
    // Suppress the debugging infobar so attach commits without layout shifts.
    '--silent-debugger-extension-api',
  ]);
  const sw = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const extensionId = sw.url().split('/')[2]!;

  const workbenchPage = await context.newPage();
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
  tabId = await workbench.tabIdForUrl(PAGE_URL);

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

  // The page loads again under the panel: its document becomes a row, and every case is named with this load.
  await sitePage.reload();
  await expect(panelPage.locator('.dt-row').first()).toBeVisible();
  await sitePage.waitForFunction(() => typeof window.ohSendAgainFire === 'function');
});

test.afterAll(async () => {
  await context.close();
});

test('a plain POST made under a cache mode is made again with no preflight, and arrives as it first did', async () => {
  expect(await fire('post-no-cache')).toContain('200');
  await expect(rowsOf('post-no-cache')).toHaveCount(1);

  // The first one went out plain: no question before it, and the browser's own header for the mode on its wire.
  const first = await arrivals('post-no-cache');
  expect(methodsOf(first)).toEqual(['POST']);
  expect(first[0]?.headers['cache-control']).toBe('max-age=0');

  // A POST may change something: not without the person's yes.
  expect(await sendAgain(rowsOf('post-no-cache').first())).toEqual({ ok: false, reason: 'needs-asking' });
  expect(await sendAgain(rowsOf('post-no-cache').first(), true)).toEqual({ ok: true, status: 200 });

  // Made again it asked no leave, and arrived as the first: the browser wrote the mode's header again by itself.
  const both = await arrivals('post-no-cache');
  expect(methodsOf(both)).toEqual(['POST', 'POST']);
  expect(both[1]?.body).toBe(both[0]?.body);
  expect(both[1]?.body).toContain('John Doe');
  expect(both[1]?.headers['content-type']).toBe('text/plain; charset=UTF-8');
  expect(both[1]?.headers['cache-control']).toBe('max-age=0');
  expect(both[1]?.headers.pragma).toBeUndefined();
  // The list shows it as a request of the page, and no question beside it.
  await expect(rowsOf('post-no-cache')).toHaveCount(2);
});

test('a GET under each cache mode is made again with no preflight, under the same mode', async () => {
  for (const [name, wrote] of [
    ['get-no-cache', { 'cache-control': 'max-age=0', pragma: undefined }],
    ['get-no-store', { 'cache-control': 'no-cache', pragma: 'no-cache' }],
  ] as const) {
    expect(await fire(name)).toContain('200');
    await expect(rowsOf(name)).toHaveCount(1);
    expect(await sendAgain(rowsOf(name).first())).toEqual({ ok: true, status: 200 });
    const arrived = await arrivals(name);
    expect(methodsOf(arrived), name).toEqual(['GET', 'GET']);
    for (const each of arrived) {
      expect(each.headers['cache-control'], name).toBe(wrote['cache-control']);
      expect(each.headers.pragma, name).toBe(wrote.pragma);
    }
    await expect(rowsOf(name)).toHaveCount(2);
  }
});

test('a revalidation is made again with no preflight: the cache’s own header is left to the browser', async () => {
  // Fired twice by the page: the second asks the server about what the cache holds.
  await fire('get-revalidated');
  await expect(rowsOf('get-revalidated')).toHaveCount(2);
  const first = await arrivals('get-revalidated');
  expect(methodsOf(first)).toEqual(['GET', 'GET']);
  expect(first[1]?.headers['if-none-match']).toBeDefined();

  expect(await sendAgain(rowsOf('get-revalidated').nth(1))).toEqual({ ok: true, status: 200 });
  const arrived = await arrivals('get-revalidated');
  expect(methodsOf(arrived)).toEqual(['GET', 'GET', 'GET']);
  // The browser asks about its own copy again, by itself.
  expect(arrived[2]?.headers['if-none-match']).toBe(first[1]?.headers['if-none-match']);
});

test('a Cache-Control the page set itself is handed back as the page’s own', async () => {
  expect(await fire('get-own-cache-control')).toContain('200');
  // The page's own headers made the browser ask leave before the first one, and this collector gives it.
  const first = await arrivals('get-own-cache-control');
  expect(methodsOf(first)).toEqual(['OPTIONS', 'GET']);
  expect(first[0]?.headers['access-control-request-headers']).toBe('cache-control,x-app');

  // The browser's question is listed beside the page's request, and is no page's code: of the two rows one is sent.
  const rows = rowsOf('get-own-cache-control');
  await expect(rows).toHaveCount(2);
  const answers = [await sendAgain(rows.nth(0)), await sendAgain(rows.nth(1))];
  expect(answers).toContainEqual({ ok: true, status: 200 });
  expect(answers).toContainEqual({ ok: false, reason: 'not-page-code' });
  const again = (await arrivals('get-own-cache-control')).filter((each) => each.method === 'GET');
  expect(again).toHaveLength(2);
  expect(again[1]?.headers['cache-control']).toBe('no-cache');
  expect(again[1]?.headers['x-app']).toBe('1');
});

test('from the request’s row of sections, "Send only" and a copy’s Send make the POST again, and the copy lists no header of the browser’s', async () => {
  test.setTimeout(60_000);
  const question = panelPage.locator('.dt-send-again-ask:visible');
  const copy = panelPage.locator('.dt-editor-tab-panel:visible [data-testid="oh-request-edit"]');
  // A POST of this leg's own, the newest of its case's rows.
  expect(await fire('post-no-cache')).toContain('200');
  const before = (await arrivals('post-no-cache')).length;
  const made = await rowsOf('post-no-cache').count();
  // The row has ended by now: a request still in flight is greyed.
  await panelPage.waitForTimeout(500);

  // "Send again ▾" at the end of the row of sections: "Send only" asks first, a POST, and the yes sends it once.
  await openHeadersOf(rowsOf('post-no-cache').nth(made - 1));
  const actions = panelPage.getByTestId('request-actions').filter({ visible: true });
  await actions.getByTestId('send-again-menu').click();
  await actions.getByTestId('send-again-menu-only').click();
  await expect(question).toContainText('Send this request again?');
  await question.getByRole('button', { name: 'Send again' }).click();
  await expect(question).toHaveCount(0);
  await expect.poll(async () => (await arrivals('post-no-cache')).length, { timeout: 10_000 }).toBe(before + 1);

  // "Edit and Send again" opens the request's copy: the page's own header is there to change, the browser's is not.
  await actions.getByTestId('send-again-menu').click();
  await actions.getByTestId('send-again-menu-edit').click();
  const send = copy.getByTestId('oh-request-edit-send');
  await expect(send).toBeVisible({ timeout: 15_000 });
  await copy.getByRole('tab', { name: /Headers/ }).click();
  const listed = copy.locator('.editable-grid-row');
  await expect(listed.filter({ hasText: 'Content-Type' })).toHaveCount(1);
  await expect(listed.filter({ hasText: /cache-control/i })).toHaveCount(0);
  await expect(listed.filter({ hasText: /pragma/i })).toHaveCount(0);

  // Its Send asks first too; with the yes the page sends it, and the answer stands under the copy.
  await send.click();
  await panelPage.locator('.dt-send-again-ask .ant-btn-primary').filter({ visible: true }).click();
  await expect(copy.getByTestId('oh-request-edit-answer')).toContainText('200', { timeout: 10_000 });
  await expect(copy.getByTestId('oh-request-edit-cannot')).toHaveCount(0);

  // Every one of them a POST: at no point did the browser ask the collector for leave.
  const arrived = await arrivals('post-no-cache');
  expect(methodsOf(arrived)).toEqual(Array.from({ length: before + 2 }, () => 'POST'));
  for (const each of arrived) expect(each.headers['cache-control']).toBe('max-age=0');
});

test('a request refused at its preflight is listed with its preflight under Fetch/XHR, and reads CORS error', async () => {
  const chip = (label: string): Locator => panelPage.locator('.dt-filter-pill').filter({ hasText: label });
  await chip('Fetch/XHR').click();
  await expect(chip('Fetch/XHR')).toHaveAttribute('data-active', 'true');

  // The page's own header makes the browser ask leave, and this collector gives none.
  expect(await fire('get-refused')).toContain('(refused)');
  expect(methodsOf(await arrivals('get-refused'))).toEqual(['OPTIONS']);

  // Both rows are listed under the chip: the question the browser asked, and the request it then never sent.
  const rows = rowsOf('get-refused');
  await expect(rows).toHaveCount(2);
  const preflight = rows.filter({ hasText: 'preflight' }).filter({ hasText: '403' });
  const request = rows.filter({ hasText: 'CORS error' });
  await expect(preflight).toHaveCount(1);
  await expect(request).toHaveCount(1);
  await expect(request).not.toContainText('blocked');
  // The status says whose verdict it is: the browser's own name for the refusal.
  await expect(request.locator('[title^="CORS error: Preflight"]')).toHaveCount(1);

  await chip('All').click();
  await expect(chip('All')).toHaveAttribute('data-active', 'true');
});

const PAGE_REFUSED_BY_CORS = 'The page could not send this request: CORS error.';

/** The case's requests the browser's cross-origin check refused: not their preflights. */
function refusedRowsOf(name: string): Locator {
  return rowsOf(name).filter({ hasText: 'CORS error' });
}

test('"Send only" on a request refused at its preflight says why in a message, in the failed request’s own words', async () => {
  const message = panelPage.locator('.ant-message-notice');
  await expect(refusedRowsOf('get-refused')).toHaveCount(1);

  await refusedRowsOf('get-refused').first().locator('.dt-col-name-text').click({ button: 'right' });
  const ways = panelPage.locator('.dt-ctx-menu').first().getByTestId('send-again-ways');
  await ways.hover();
  await ways.getByRole('button', { name: 'Send only' }).click();

  // The page asked leave again and was refused again: the message ends with what the new request's row reads.
  await expect(message).toHaveText(PAGE_REFUSED_BY_CORS, { timeout: 8_000 });
  await expect(refusedRowsOf('get-refused')).toHaveCount(2);
  expect(methodsOf(await arrivals('get-refused'))).toEqual(['OPTIONS', 'OPTIONS']);
  await expect(message).toHaveCount(0, { timeout: 8_000 });
});

test('a copy’s Send refused at its preflight draws the request it made, under one line that says why', async () => {
  test.setTimeout(60_000);
  const copy = panelPage.locator('.dt-editor-tab-panel:visible [data-testid="oh-request-edit"]');
  const made = await refusedRowsOf('get-refused').count();

  await openHeadersOf(refusedRowsOf('get-refused').first());
  const actions = panelPage.getByTestId('request-actions').filter({ visible: true });
  await actions.getByTestId('send-again-menu').click();
  await actions.getByTestId('send-again-menu-edit').click();
  const send = copy.getByTestId('oh-request-edit-send');
  await expect(send).toBeVisible({ timeout: 15_000 });
  // The copy lists the header the page set itself: the browser asks leave for it, and this collector gives none.
  await copy.getByRole('tab', { name: /Headers/ }).click();
  await expect(copy.locator('.editable-grid-row').filter({ hasText: 'X-App' })).toHaveCount(1);

  await send.click();
  const half = copy.getByTestId('oh-request-edit-refused');
  const line = half.getByTestId('send-again-refused');
  await expect(line).toHaveText(PAGE_REFUSED_BY_CORS, { timeout: 10_000 });
  await expect(line.locator('.dt-resource-icon--failed')).toHaveCount(1);
  await expect(copy.getByTestId('oh-request-edit-cannot')).toHaveCount(0);

  // Under the line stand the details of the request that send made: the newest of the case's refused rows.
  await expect(refusedRowsOf('get-refused')).toHaveCount(made + 1);
  const general = half.locator('.dt-headers-pane details.dt-section').first();
  await expect(general).toContainText('collect?case=get-refused');
  await expect(general).toContainText('CORS error');
});

test('with Debug mode off a GET under a cache mode is made again with no preflight', async () => {
  await expect(async () => {
    await workbench.rpc('setCdpTabPin', { tabId, pinned: false });
    expect(await debuggedTabs()).not.toContain(tabId);
  }).toPass({ timeout: 20_000 });

  expect(await fire('get-reload')).toContain('200');
  await expect(rowsOf('get-reload')).toHaveCount(1);
  expect(await sendAgain(rowsOf('get-reload').first())).toEqual({ ok: true, status: 200 });
  expect(methodsOf(await arrivals('get-reload'))).toEqual(['GET', 'GET']);
});
