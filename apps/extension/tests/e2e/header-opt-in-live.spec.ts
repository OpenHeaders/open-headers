/**
 * The headers the browser gives a listener only on request (`Cookie`,
 * `Set-Cookie` and four more) are taken while somebody reads them, and
 * at no other time: taking them makes every page's own frames start
 * later, in every tab.
 *
 * The browser is the judge. A second, small extension with a plain
 * listener is handed a preflight only while that opt-in stands somewhere
 * in the browser (`fixtures/header-opt-in-watcher.ts`), so each leg asks
 * it, with no timing:
 *
 *   - a person who only browses has none, the Workbench open or not;
 *   - a Network list takes it while it is open, and a row shows `Cookie`;
 *   - one of our own sends takes it for the send, shows `Set-Cookie` in
 *     its reply and leaves nothing standing;
 *   - a rule that asks a reply for `Set-Cookie` takes it while the engine
 *     runs it, and is counted on a reply that has the header.
 *
 * Taken and given back under a steady load, it loses no request: a rule
 * judged at the reply counts every reply the browser's own engine
 * changed, and a list opened in the middle lists every request once,
 * with its headers, and with `Cookie` from the first row that has it on.
 *
 * And over a stopped worker, whose listeners the browser keeps: the next
 * worker has the opt-in at once and at the same place in its sequence of
 * registrations, written to session storage, however often it is
 * stopped, for a reader that is back during its start (a rule; a list,
 * whose port dials again as soon as it drops); and gives it back once its
 * start is over when the reader did not come back.
 *
 * The spec serves its own hosts (mapped to a local port): a preflight
 * needs another site.
 */

import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { builtExtensionWorker, wasWatcherHanded, writeHeaderOptInWatcher } from './fixtures/header-opt-in-watcher';
import { launchExtensionContext } from './fixtures/launch-extension';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');
const DOMAIN = 'openheaders.io';
const OTHER_SITE = 'openheaders.net';
const PAGE_URL = `http://page.${DOMAIN}/page`;
/** The page's own cookie: every request it sends its own site carries it. */
const PAGE_COOKIE = 'oh_reader=here';
/** What a `/cookie` reply sets, on a path nobody asks for, so no request sends it back. */
const REPLY_COOKIE = 'oh_reply=given; Path=/reply';

/** A header rule the reply decides: it changes the reply, so the engine runs it, and only a reply that sets a cookie. */
const SET_COOKIE_RULE = {
  name: 'a reply that sets a cookie',
  type: 'header',
  enabled: true,
  conditions: [
    { type: 'url-filter', values: ['/ruled/'] },
    { type: 'response-header', headerName: 'Set-Cookie', values: [] },
  ],
  action: {
    requestHeaders: [],
    responseHeaders: [{ operation: 'override', headerName: 'X-OH-Ran', value: 'yes' }],
  },
};

/** A header rule the reply decides by a header any listener is given: it holds nothing, and is counted at the reply. */
const MARKED_REPLY_RULE = {
  name: 'a reply that carries a mark',
  type: 'header',
  enabled: true,
  conditions: [
    { type: 'url-filter', values: ['/counted/'] },
    { type: 'response-header', headerName: 'X-OH-Mark', values: [] },
  ],
  action: {
    requestHeaders: [],
    responseHeaders: [{ operation: 'override', headerName: 'X-OH-Ran', value: 'yes' }],
  },
};

/** How many requests a steady load is, one every few milliseconds. */
const LOAD = 300;

/** A request of a load as the list's own port told it, in the order the list was told of each. */
interface ListedRequest {
  url: string;
  /** How often the list was told the request began. */
  began: number;
  status?: number;
  requestHeaders: string[];
  responseHeaders: string[];
}

interface ImportResult {
  ok: boolean;
  error?: string;
  rules?: Array<{ uid: string; name: string; complete: boolean }>;
}

interface ExecSnapshot {
  status: number;
  wire?: { setCookieHeaders?: string[] };
  error?: string | null;
}

let server: Server;
let releaseHeldReplies: () => void;
let removeWatcher: () => void;
let context: BrowserContext;
let extensionId: string;
let workbench: WorkbenchPage;
let workbenchPage: Page;
let sitePage: Page;

/** A page, replies that set a cookie where the path says so, and replies kept back until the spec lets them go. */
function startServer(): Server {
  const held: ServerResponse[] = [];
  releaseHeldReplies = () => {
    for (const reply of held.splice(0)) reply.end('ok');
  };
  return createServer((req, res) => {
    const url = req.url ?? '';
    // Another site's request with a header of its own: the browser asks leave first.
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin ?? '*');
    res.setHeader('Access-Control-Allow-Headers', 'x-ruler');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') {
      res.end();
      return;
    }
    if (url.startsWith('/page')) {
      res.setHeader('Content-Type', 'text/html');
      res.setHeader('Set-Cookie', `${PAGE_COOKIE}; Path=/`);
      res.end('<!doctype html><title>a page</title>');
      return;
    }
    if (url.includes('/cookie')) res.setHeader('Set-Cookie', REPLY_COOKIE);
    if (url.startsWith('/counted/')) res.setHeader('X-OH-Mark', '1');
    if (url.startsWith('/held')) {
      held.push(res);
      return;
    }
    res.end('ok');
  });
}

let rulerMarks = 0;

/**
 * Whether the opt-in stands in the browser now. The page asks another
 * site in a way that needs a preflight; the watcher is always handed the
 * request itself, and the preflight before it only while the opt-in
 * stands.
 */
async function optInStands(): Promise<boolean> {
  const asked = `/ruler?${++rulerMarks}`;
  await sitePage.evaluate(
    (url: string) => fetch(url, { headers: { 'X-Ruler': '1' } }).then((reply) => reply.text()),
    `http://api.${OTHER_SITE}${asked}`,
  );
  await expect.poll(() => wasWatcherHanded(context, 'GET', asked)).toBe(true);
  return wasWatcherHanded(context, 'OPTIONS', asked);
}

/** The place of the opt-in pair in the worker's registrations, as its ledger has it; none while no pair stands. */
function standingPlace(): Promise<number | undefined> {
  return workbenchPage.evaluate(
    async () => (await chrome.storage.session.get('headerOptInStanding')).headerOptInStanding,
  );
}

async function expectNothingStanding(): Promise<void> {
  await expect.poll(optInStands, { timeout: 15_000 }).toBe(false);
  await expect.poll(standingPlace).toBeUndefined();
}

/** A Network list on the page's tab: the panel as the DevTools tab and the Inspect window show it. */
async function openNetworkList(): Promise<Page> {
  const tabId = await workbench.tabIdForUrl(PAGE_URL);
  const panel = await context.newPage();
  panel.on('pageerror', (err) => console.error('[panel pageerror]', err.stack ?? err.message));
  await panel.goto(`chrome-extension://${extensionId}/panel.html?ohInspectTabId=${tabId}`);
  await panel.locator('.dt-panel-root').waitFor({ state: 'visible', timeout: 5_000 });
  return panel;
}

/** The page asks its own site once, and the list's row of that request shows the cookie it sent. */
async function askOnceAndExpectCookie(panel: Page, mark: string, timeout: number): Promise<void> {
  await sitePage.evaluate((url: string) => fetch(url).then((reply) => reply.text()), `/row?${mark}`);
  const row = panel.locator('.dt-row').filter({ hasText: mark });
  await expect(row).toBeVisible({ timeout });
  await row.locator('.dt-col-name-text').click();
  const headersTab = panel.getByRole('tab', { name: 'Headers', exact: true });
  if ((await headersTab.getAttribute('aria-selected')) !== 'true') await headersTab.click();
  // The panel keeps the pane of every row it has opened: this request's own is the one that names it.
  const headers = panel.locator('.dt-headers-pane').filter({ hasText: mark });
  await expect(headers).toContainText(PAGE_COOKIE, { timeout });
}

/** With a list open and its worker running, the very next request of the page is listed with its cookie. */
function expectNextRowWithCookie(panel: Page, leg: string): Promise<void> {
  return askOnceAndExpectCookie(panel, `leg=${leg}`, 5_000);
}

/**
 * After a worker stop. What the next worker is handed in its first
 * moments started before its pair was in force, and is listed without the
 * cookie if it is listed at all: the page asks until a request comes
 * with it.
 */
async function expectRowWithCookieAfterAStop(panel: Page, leg: string): Promise<void> {
  let asked = 0;
  await expect(async () => {
    asked += 1;
    await askOnceAndExpectCookie(panel, `try=${asked}&leg=${leg}`, 2_000);
  }).toPass({ timeout: 20_000 });
}

/** Stop every extension worker, as the browser does to an idle one. Its listeners stay with the browser. */
async function stopEveryWorker(): Promise<void> {
  const session = await context.newCDPSession(sitePage);
  await session.send('ServiceWorker.enable');
  await session.send('ServiceWorker.stopAllWorkers');
  await session.detach();
}

async function importRules(rules: unknown[]): Promise<string[]> {
  let uids: string[] = [];
  // On a fresh profile the seam throws until the sync service is up.
  await expect(async () => {
    const worker = await builtExtensionWorker(context);
    const result = (await worker.evaluate(async (specs) => {
      const seam = (globalThis as Record<string, unknown>).__OH_PARITY_IMPORT_RULES__;
      if (typeof seam !== 'function') return { ok: false, error: '__OH_PARITY_IMPORT_RULES__ not installed' };
      return (seam as (s: unknown[]) => Promise<unknown>)(specs);
    }, rules)) as ImportResult;
    expect(result.error).toBeUndefined();
    uids = (result.rules ?? []).map((rule) => rule.uid);
  }).toPass({ timeout: 20_000 });
  return uids;
}

async function deleteRules(uids: string[]): Promise<void> {
  const worker = await builtExtensionWorker(context);
  await worker.evaluate(async (ids) => {
    const seam = (globalThis as Record<string, unknown>).__OH_PARITY_DELETE_RULES__;
    if (typeof seam === 'function') await (seam as (i: unknown[]) => Promise<unknown>)(ids);
  }, uids);
}

/** How often the popup says the rule acted on the page. */
async function counted(uid: string): Promise<number> {
  const worker = await builtExtensionWorker(context);
  const { counters } = await worker.evaluate(async (tabUrl) => {
    const seam = (globalThis as Record<string, unknown>).__OH_PARITY_GET_FIRES__;
    if (typeof seam !== 'function') return { counters: {} };
    return (seam as (u: string) => Promise<{ counters?: Record<string, number> }>)(tabUrl);
  }, PAGE_URL);
  return counters?.[uid] ?? 0;
}

/** Whether the browser's own rule engine changed the reply of `path`. */
function didRuleRun(pathOnSite: string): Promise<boolean> {
  return sitePage.evaluate(async (url: string) => (await fetch(url)).headers.get('x-oh-ran') === 'yes', pathOnSite);
}

let sends = 0;

/** Send one request as the request editor does; the reply as the editor is given it. */
async function send(url: string): Promise<ExecSnapshot> {
  sends += 1;
  const res = await workbench.rpc<{ success: boolean; snapshot?: ExecSnapshot; error?: string }>('executeRequest', {
    draft: {
      schemaVersion: 5,
      uid: `req-opt-in-${sends}`,
      path: `requests/header-opt-in/req-${sends}`,
      name: 'header opt-in',
      method: 'GET',
      url,
      headers: [],
      params: [],
      auth: { type: 'none' },
      body: { type: 'none' },
    },
  });
  expect(res.success, res.error).toBe(true);
  return res.snapshot!;
}

test.beforeAll(async () => {
  test.setTimeout(60_000);
  server = startServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const watcher = writeHeaderOptInWatcher();
  removeWatcher = watcher.remove;
  context = await launchExtensionContext(
    '',
    extensionPath,
    [`--host-resolver-rules=MAP *.${DOMAIN}:80 127.0.0.1:${port}, MAP *.${OTHER_SITE}:80 127.0.0.1:${port}`],
    [watcher.folder],
  );
  extensionId = (await builtExtensionWorker(context)).url().split('/')[2]!;
  workbenchPage = await context.newPage();
  workbench = await WorkbenchPage.open(workbenchPage, extensionId);
  await workbenchPage.evaluate(() => chrome.storage.local.set({ __oh_parity_hook__: true }));
  sitePage = await context.newPage();
  await sitePage.goto(PAGE_URL);
});

test.afterAll(async () => {
  releaseHeldReplies?.();
  await context?.close();
  server?.closeAllConnections();
  server?.close();
  removeWatcher?.();
});

test('a person who only browses has no opt-in registered, the Workbench open or not', async () => {
  await expectNothingStanding();
  await sitePage.reload();
  expect(await optInStands()).toBe(false);

  await workbenchPage.close();
  expect(await optInStands()).toBe(false);
  workbenchPage = await context.newPage();
  workbench = await WorkbenchPage.open(workbenchPage, extensionId);
  expect(await optInStands()).toBe(false);
  expect(await standingPlace()).toBeUndefined();
});

test('a Network list takes it while it is open and a row shows Cookie; closed, it is given back', async () => {
  await expectNothingStanding();
  const panel = await openNetworkList();
  await expect.poll(optInStands).toBe(true);
  expect(await standingPlace()).toEqual(expect.any(Number));
  await expectNextRowWithCookie(panel, 'listed');

  await panel.close();
  await expectNothingStanding();
});

test('one of our own sends takes it for the send, shows Set-Cookie in its reply and leaves nothing standing', async () => {
  await expectNothingStanding();
  // The capture of our own sends comes up a moment after the worker: until then a reply carries no wire facts.
  await expect
    .poll(async () => (await send(`http://api.${DOMAIN}/plain`)).wire !== undefined, { timeout: 20_000 })
    .toBe(true);
  await expectNothingStanding();

  // A reply the server keeps back: the send is in flight for as long as the spec says.
  const sending = send(`http://api.${DOMAIN}/held/cookie`);
  await expect.poll(optInStands, { timeout: 15_000 }).toBe(true);
  releaseHeldReplies();
  const snapshot = await sending;
  expect(snapshot.error ?? null).toBeNull();
  expect(snapshot.status).toBe(200);
  expect(snapshot.wire?.setCookieHeaders).toEqual([REPLY_COOKIE]);
  await expectNothingStanding();

  // Sent with nothing standing a moment before, the reply still comes with its cookie.
  expect((await send(`http://api.${DOMAIN}/cookie`)).wire?.setCookieHeaders).toEqual([REPLY_COOKIE]);
  await expectNothingStanding();
});

test('a rule that asks a reply for Set-Cookie takes it while the engine runs it, and is counted', async () => {
  await expectNothingStanding();
  await sitePage.bringToFront();

  // A rule that is not enabled reads nothing.
  const disabled = await importRules([{ ...SET_COOKIE_RULE, name: 'not enabled', enabled: false }]);
  await sitePage.waitForTimeout(800);
  await expectNothingStanding();

  const [uid] = (await importRules([SET_COOKIE_RULE])) as [string];
  await expect.poll(optInStands, { timeout: 15_000 }).toBe(true);
  await expect.poll(() => didRuleRun('/ruled/cookie'), { timeout: 15_000 }).toBe(true);

  // A fresh page, and nothing counted yet: one reply that sets a cookie, one that does not.
  await sitePage.reload();
  expect(await didRuleRun('/ruled/cookie')).toBe(true);
  expect(await didRuleRun('/ruled/plain')).toBe(false);
  await expect.poll(() => counted(uid)).toBe(1);

  // Every rule paused: the engine runs none, and nothing is read.
  await workbenchPage.evaluate(() => chrome.storage.local.set({ 'oh.settings.user': { 'rulesEngine.paused': true } }));
  await expectNothingStanding();
  await workbenchPage.evaluate(() => chrome.storage.local.set({ 'oh.settings.user': { 'rulesEngine.paused': false } }));
  await expect.poll(optInStands, { timeout: 15_000 }).toBe(true);

  await deleteRules([uid, ...disabled]);
  await expectNothingStanding();
});

/**
 * The page asks its own site `LOAD` times, one request every few
 * milliseconds. Resolves, once every reply is in, to how many of them the
 * browser's own rule engine changed.
 */
function askSteadily(pathPrefix: string): Promise<number> {
  return sitePage.evaluate(
    async ({ prefix, count }) => {
      const replies: Promise<boolean>[] = [];
      for (let asked = 0; asked < count; asked++) {
        replies.push(
          fetch(`${prefix}${asked}`).then(async (reply) => {
            await reply.text();
            return reply.headers.get('x-oh-ran') === 'yes';
          }),
        );
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
      return (await Promise.all(replies)).filter(Boolean).length;
    },
    { prefix: pathPrefix, count: LOAD },
  );
}

/** A Network list's own port on the page's tab, from the Workbench page: what a list is told, kept as it comes. */
async function openListPort(): Promise<void> {
  const tabId = await workbench.tabIdForUrl(PAGE_URL);
  await workbenchPage.evaluate((id: number) => {
    const told: unknown[] = [];
    const port = chrome.runtime.connect({ name: `oh-lifecycle:${id}` });
    port.onMessage.addListener((message: unknown) => told.push(message));
    port.postMessage({ kind: 'subscribe' });
    Object.assign(globalThis, { __ohListPort: port, __ohListTold: told });
  }, tabId);
}

async function closeListPort(): Promise<void> {
  await workbenchPage.evaluate(() => {
    (globalThis as unknown as { __ohListPort: chrome.runtime.Port }).__ohListPort.disconnect();
  });
}

/** The requests under `pathPrefix` as the list's port told them. */
function listedRequests(pathPrefix: string): Promise<ListedRequest[]> {
  return workbenchPage.evaluate((prefix: string) => {
    interface Told {
      kind: string;
      update?: {
        kind: string;
        requestId?: string;
        lifecycle?: Facts & { requestId: string; url: string };
        patch?: Facts;
      };
    }
    interface Facts {
      statusCode?: number;
      requestHeaders?: { name: string }[];
      responseHeaders?: { name: string }[];
    }
    interface Row {
      url: string;
      began: number;
      status?: number;
      requestHeaders: string[];
      responseHeaders: string[];
    }
    const rows = new Map<string, Row>();
    const note = (row: Row, facts: Facts): void => {
      if (facts.statusCode !== undefined) row.status = facts.statusCode;
      if (facts.requestHeaders) row.requestHeaders = facts.requestHeaders.map((header) => header.name.toLowerCase());
      if (facts.responseHeaders) row.responseHeaders = facts.responseHeaders.map((header) => header.name.toLowerCase());
    };
    for (const { kind, update } of (globalThis as unknown as { __ohListTold: Told[] }).__ohListTold) {
      if (kind !== 'lifecycle-update' || update === undefined) continue;
      if (update.kind === 'started' && update.lifecycle !== undefined) {
        const { requestId, url } = update.lifecycle;
        if (!new URL(url).pathname.startsWith(prefix)) continue;
        const row = rows.get(requestId) ?? { url, began: 0, requestHeaders: [], responseHeaders: [] };
        rows.set(requestId, row);
        row.began += 1;
        note(row, update.lifecycle);
      } else if (update.kind === 'phase' && update.requestId !== undefined && update.patch !== undefined) {
        const row = rows.get(update.requestId);
        if (row !== undefined) note(row, update.patch);
      }
    }
    return [...rows.values()];
  }, pathPrefix);
}

/** The place the next pair takes: a list is opened for it and closed again. */
async function placeOfTheNextPair(): Promise<number> {
  const panel = await openNetworkList();
  await expect.poll(standingPlace).toEqual(expect.any(Number));
  const place = (await standingPlace())!;
  await panel.close();
  await expectNothingStanding();
  return place;
}

test('taken and given back again and again under a steady load, a rule judged at the reply counts every reply', async () => {
  test.setTimeout(120_000);
  await expectNothingStanding();
  await expect
    .poll(async () => (await send(`http://api.${DOMAIN}/plain`)).wire !== undefined, { timeout: 20_000 })
    .toBe(true);
  const placeBefore = await placeOfTheNextPair();

  const [uid] = (await importRules([MARKED_REPLY_RULE])) as [string];
  await expect.poll(() => didRuleRun('/counted/first'), { timeout: 15_000 }).toBe(true);
  // The mark is a header any listener is given: the rule holds nothing, and no pair is written down for it. The
  // ledger is asked, not the ruler: the browser keeps its own mode while a rule waits for a reply's headers.
  await sitePage.waitForTimeout(800);
  expect(await standingPlace()).toBeUndefined();

  // A fresh page in front, and nothing counted yet.
  await sitePage.bringToFront();
  await sitePage.reload();
  let asking = true;
  const changedByTheBrowser = askSteadily('/counted/').finally(() => {
    asking = false;
  });
  // Each of our own sends takes the opt-in for itself and gives it back.
  while (asking) await send(`http://api.${DOMAIN}/plain`);
  expect(await changedByTheBrowser).toBe(LOAD);
  await expect.poll(() => counted(uid), { timeout: 15_000 }).toBe(LOAD);

  await deleteRules([uid]);
  await expectNothingStanding();
  // And it was taken again and again meanwhile: each pair took the next two places.
  const pairsTaken = ((await placeOfTheNextPair()) - placeBefore) / 2 - 1;
  expect(pairsTaken).toBeGreaterThanOrEqual(5);
});

test('a list opened under a steady load lists every request once with its headers, and with Cookie from the first that has it on', async () => {
  test.setTimeout(120_000);
  await expectNothingStanding();
  await sitePage.bringToFront();
  const prefix = '/listed/cookie/';
  const numberOf = (row: ListedRequest): number => Number(row.url.slice(row.url.lastIndexOf('/') + 1));

  const asked = askSteadily(prefix);
  // The load is on its way before the list is there.
  await expect.poll(() => wasWatcherHanded(context, 'GET', `${prefix}${LOAD / 10}`), { intervals: [20] }).toBe(true);
  await openListPort();
  await asked;
  await expect
    .poll(
      async () => {
        const rows = await listedRequests(prefix);
        return rows.some((row) => numberOf(row) === LOAD - 1) && rows.every((row) => row.status === 200);
      },
      { timeout: 15_000 },
    )
    .toBe(true);

  const rows = await listedRequests(prefix);
  const firstWithCookie = rows.findIndex((row) => row.requestHeaders.includes('cookie'));
  // The list came in the middle: the load's first request is no row with the headers the opt-in brings.
  expect(rows.find((row) => numberOf(row) === 0)?.requestHeaders ?? []).not.toContain('cookie');
  expect(rows.length).toBeGreaterThanOrEqual(LOAD / 2);
  // From its first row on, every request of the load is a row, once, with what was sent and what came back.
  const listed = rows.map(numberOf).sort((a, b) => a - b);
  expect(listed).toEqual(Array.from({ length: LOAD - listed[0]! }, (_, at) => listed[0]! + at));
  expect(rows.filter((row) => row.began !== 1)).toEqual([]);
  expect(rows.filter((row) => row.requestHeaders.length === 0 || row.responseHeaders.length === 0)).toEqual([]);
  // And from the first row the opt-in spoke for, every later one has its headers, both ways.
  expect(firstWithCookie).toBeGreaterThanOrEqual(0);
  const spokenFor = rows.slice(firstWithCookie);
  expect(spokenFor.filter((row) => !row.requestHeaders.includes('cookie'))).toEqual([]);
  expect(spokenFor.filter((row) => !row.responseHeaders.includes('set-cookie'))).toEqual([]);

  await closeListPort();
  await expectNothingStanding();
});

test('a worker stopped while a list is open: the next one has it at the same place and the list has its headers again, twice over', async () => {
  await expectNothingStanding();
  const panel = await openNetworkList();
  await expect.poll(optInStands).toBe(true);
  const place = await standingPlace();
  expect(place).toEqual(expect.any(Number));

  for (const stop of ['first', 'second']) {
    await stopEveryWorker();
    // The panel dials again when its ports drop, and that is what wakes the next worker.
    await builtExtensionWorker(context);
    // The next worker's own pair gives the list its headers.
    await expectRowWithCookieAfterAStop(panel, `after-the-${stop}-stop`);
    // It takes the pair over where it was left, and keeps it for a list that is back before its start is over:
    // the list's port dials again as soon as it drops, so it is the next worker's from its first moment.
    expect(await standingPlace(), `${stop} stop`).toBe(place);
    expect(await optInStands(), `${stop} stop`).toBe(true);
  }

  await panel.close();
  await expectNothingStanding();
});

test('a worker stopped while a list is open, the list gone before the next one: given back once its start is over', async () => {
  await expectNothingStanding();
  const panel = await openNetworkList();
  await expect.poll(optInStands).toBe(true);
  const place = await standingPlace();
  expect(place).toEqual(expect.any(Number));

  // A tab the browser froze dials nothing: its list does not come back to the next worker.
  const frozen = await context.newCDPSession(panel);
  await frozen.send('Page.setWebLifecycleState', { state: 'frozen' });
  await stopEveryWorker();
  await panel.close();

  // Left standing by the stopped worker, with no reader: the next worker takes it over and gives it back.
  await expectNothingStanding();

  // And its count of registrations is in step with the browser's: the next pair takes the next two places.
  const again = await openNetworkList();
  await expect.poll(optInStands).toBe(true);
  expect(await standingPlace()).toBe(place! + 2);
  await expectNextRowWithCookie(again, 'after-a-list-that-left');
  await again.close();
  await expectNothingStanding();
});

test('a rule that reads Set-Cookie and no list: the place does not move over three stops', async () => {
  test.setTimeout(120_000);
  await expectNothingStanding();
  await sitePage.bringToFront();
  const [uid] = (await importRules([SET_COOKIE_RULE])) as [string];
  await expect.poll(optInStands, { timeout: 15_000 }).toBe(true);
  await expect.poll(() => didRuleRun('/ruled/cookie'), { timeout: 15_000 }).toBe(true);
  const place = await standingPlace();
  expect(place).toEqual(expect.any(Number));

  for (const stop of ['first', 'second', 'third']) {
    await stopEveryWorker();
    expect(await optInStands(), `${stop} stop`).toBe(true);
    // The next worker counts the rule on a reply that sets a cookie: its own pair gives it the header.
    await expect(async () => {
      const before = await counted(uid);
      expect(await didRuleRun('/ruled/cookie')).toBe(true);
      await expect.poll(() => counted(uid), { timeout: 2_000 }).toBe(before + 1);
    }).toPass({ timeout: 30_000 });
    // The start's end comes a moment after the first count; what it would undo shows by then.
    await sitePage.waitForTimeout(1_500);
    expect(await standingPlace(), `${stop} stop`).toBe(place);
    expect(await optInStands(), `${stop} stop`).toBe(true);
  }

  await deleteRules([uid]);
  await expectNothingStanding();
});
