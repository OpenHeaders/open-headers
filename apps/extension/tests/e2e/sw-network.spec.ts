/**
 * SW network e2e (the SW-network plan Phase C) — the three worker-traffic
 * row families side by side, over the playground SW page and the pin +
 * `panel.html?ohInspectTabId=N` recipe (a real DevTools window is
 * unreachable from Playwright):
 *
 *   1. a synthetic SW-served fetch renders ONE page row marked
 *      "(ServiceWorker)" and no worker row (no network was hit);
 *   2. a cache-miss probe renders the page row AND the worker's real
 *      pass-through fetch as a gear-prefixed ⚙ row;
 *   3. an `oh-fetch` (the worker fetches a URL no page ever requested)
 *      renders a pure ⚙ row with status/headers and a fetchable body —
 *      the on-demand body pull rides the composite router's `target:` leg;
 *   4. unpinning stops the plane (attachment-scoped): minted rows persist
 *      as history, new worker fetches mint nothing;
 *   5. extension-self plane: a request-editor Send appears as a ⚙ row in
 *      the panel inspecting the WORKBENCH tab (webRequest plane — no pin).
 *      Two self-plane behaviors are NOT assertable in this rig and stay
 *      live-pass items, both because they need a real DevTools window on
 *      the workbench: the devtools-HAR enrichment of self rows (sizes /
 *      response bodies ride `chrome.devtools.network`, absent here), and
 *      the own-bundle terminal floor on Monaco worker-script rows — a
 *      rig run proved webRequest doesn't even see those loads without
 *      DevTools attached, so no row exists to floor.
 *   6. a header rule on a tab not under the debugger, behind another tab: a
 *      reply the worker answers from its cache is the one kept from before
 *      the rule (no request, nothing for the rule to act on), and a cache
 *      miss — the worker's own request to the network — carries the rule's
 *      header;
 *   7. the same tab in front as the rule is made: the copy the worker kept
 *      from before the rule is deleted, and no other; the line over the rows
 *      says so and offers the reload, after which the reply carries the
 *      header and the worker still controls the page;
 *   8. still not under the debugger, two answers the page lists alike: the
 *      worker's own request to the network, and one the worker makes itself.
 *      Only the last is said, once the tab is looked at: no rule ran. The
 *      line's reload loads the page without its worker;
 *   9. the worker's own request to the network alone is said nothing of;
 *  10. a rule only an answer of the worker's own making met is not among the
 *      rules the background says apply on the tab, until a request of the
 *      tab's own lets it run;
 *  11. the popup on that tab says such an answer after its count, and offers
 *      the line's own act: its press loads the tab without its worker;
 *  12. on a pinned tab the first such reply sends the tab past the worker: the
 *      line over the rows says so, and the person's word stops it and takes
 *      it back. A reply the worker answered itself wears the line's ring and
 *      is listed as a silent match, with no change claimed;
 *  13. a site the person turned off, its tab not under the debugger: the copy
 *      from before a rule is counted and left, the line says so and offers
 *      the clear, and the card behind its (i) turns the site on again;
 *  14. the same word on a pinned tab, said from the card: the tab is stopped
 *      at once, and a tab nothing was known of starts not sent past the
 *      worker, until the site is turned on again.
 *
 * `OH_E2E_HOLD=1` keeps the window open after the legs, for a look: a rule
 * on the page's own "Fetch precached" address, the tab pinned and sent past
 * the worker, the panel in front. `OH_E2E_HOLD=standard` holds the same
 * rule on the tab NOT under the debugger: the copy cleared, the line with
 * its reload. `OH_E2E_HOLD=made` holds a rule on the page's own "Fetch
 * synthetic" address on that tab: the answer the worker made, the line with
 * its reload without the worker. `OH_E2E_HOLD=off` holds the first rule on
 * the pinned tab of a site turned off: the worker's answer, the line with
 * its bypass. `OH_E2E_HOLD=off-standard` holds it on the tab NOT under the
 * debugger: the copy kept, the line with its clear.
 *
 * SW-target discovery is a poll + attach epochs, so the setup drives
 * warm-up worker fetches until the first ⚙ row proves the Network stream
 * converged (rows exist only from `Network.enable` forward — no replay).
 */

import path from 'node:path';
import { type BrowserContext, expect, type Locator, type Page, test, type Worker } from '@playwright/test';
import { pinUntilAttached } from './fixtures/debugger-pin';
import { launchExtensionContext } from './fixtures/launch-extension';
import { seedPanelDebugFlags } from './fixtures/panel-seed';
import { SW_PAGE_URL } from './pages/sw-page';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');

let context: BrowserContext;
let extensionId: string;
let sw: Worker;
let workbench: WorkbenchPage;
let workbenchPage: Page;
let swPage: Page;
let panelPage: Page;
let tabId: number;

/** Traffic rows carrying the given marker text (the Name cell keeps the
 *  query string, so a unique query value pins a row family). */
function rows(marker: string): Locator {
  return panelPage.locator('.dt-row').filter({ hasText: marker });
}

/** The subset of {@link rows} carrying the worker gear glyph. */
function gearRows(marker: string): Locator {
  return rows(marker).filter({ has: panelPage.locator('.dt-col-name-gear') });
}

/** The subset of {@link rows} WITHOUT the gear — the page-side family. */
function pageRows(marker: string): Locator {
  return rows(marker).filter({ hasNot: panelPage.locator('.dt-col-name-gear') });
}

interface CdpSnapshotEntry {
  context?: { tabs?: Array<{ tabId: number }> };
}

/** Poll until the tab shows in the CDP attach roster. */
async function waitAttached(id: number): Promise<void> {
  await expect
    .poll(
      async () => {
        const res = await workbench.rpc<{ snapshot?: { cdp?: CdpSnapshotEntry } }>('getStatusSnapshot');
        return (res.snapshot?.cdp?.context?.tabs ?? []).some((t) => t.tabId === id);
      },
      { timeout: 20_000 },
    )
    .toBe(true);
}

async function pin(id: number, pinned: boolean): Promise<void> {
  const res = await workbench.rpc<{ success: boolean }>('setCdpTabPin', { tabId: id, pinned });
  expect(res.success).toBe(true);
}

test.beforeAll(async () => {
  test.setTimeout(90_000);
  context = await launchExtensionContext('', extensionPath, [
    // Suppress the debugging infobar so attach commits without layout shifts.
    '--silent-debugger-extension-api',
  ]);
  sw = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  extensionId = sw.url().split('/')[2]!;
  sw = await seedPanelDebugFlags(context);

  workbenchPage = await context.newPage();
  workbench = await WorkbenchPage.open(workbenchPage, extensionId);

  // Register the playground SW and wait until it is activated AND controls
  // the page (activate runs clients.claim, so no reload is needed).
  swPage = await context.newPage();
  await swPage.goto(SW_PAGE_URL);
  await swPage.evaluate(() => window.ohSw.register(1));
  await expect
    .poll(
      async () => {
        const s = await swPage.evaluate(() => window.ohSw.status());
        return s.active === 'activated' && s.controlled;
      },
      { timeout: 20_000 },
    )
    .toBe(true);

  tabId = await workbench.tabIdForUrl(SW_PAGE_URL);
  // The extension was just restarted: a pin its background is not up to hold yet is answered and lost.
  await pinUntilAttached(workbench, tabId);

  panelPage = await context.newPage();
  panelPage.on('pageerror', (err) => console.error('[panel pageerror]', err.stack ?? err.message));
  await panelPage.goto(`chrome-extension://${extensionId}/panel.html?ohInspectTabId=${tabId}`);
  await panelPage.locator('.dt-panel-root').waitFor({ state: 'visible', timeout: 5_000 });

  // SW-target attach convergence: the worker target rides a discovery poll,
  // and its Network stream has no replay — keep firing warm-up worker
  // fetches until the first gear row lands.
  let warm = 0;
  await expect(async () => {
    warm += 1;
    const marker = `oh-sw-warm-${warm}`;
    const res = await swPage.evaluate((m) => window.ohSw.fetchFromWorker(`/probe/text?oh-case=${m}`), marker);
    expect(res.ok).toBe(true);
    await expect(gearRows(marker).first()).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 20_000 });
});

test.afterAll(async () => {
  await context.close();
});

test('a synthetic SW-served fetch renders one page row marked (ServiceWorker) and NO worker row', async () => {
  const result = await swPage.evaluate(() => window.ohSw.fetchSynthetic());
  expect(result.servedBy).toBe('oh-sw');

  // The synthetic route's Name cell reads "probe" (no query) — unique to
  // this leg (the worker-fetch probes carry query-suffixed names).
  const synthetic = rows('probe');
  await expect(synthetic.first()).toBeVisible({ timeout: 5_000 });
  await expect(synthetic.first()).toContainText('(ServiceWorker)');

  // No network was hit — the worker minted the response — so no ⚙ row may
  // exist. Give a would-be worker row a beat to land before counting.
  await panelPage.waitForTimeout(1_500);
  await expect(synthetic).toHaveCount(1);
  await expect(gearRows('probe')).toHaveCount(0);
});

test("a cache-miss probe renders the page row AND the worker's ⚙ pass-through row", async () => {
  const marker = 'oh-sw-miss-1';
  // The sw-precache query family is cache-first in the worker; a query
  // combination outside the install-time precache list misses, and the
  // fallback fetch(event.request) is the worker's own network request.
  const status = await swPage.evaluate(
    async (m) => (await fetch(`/probe/text?sw-precache=1&oh-case=${m}`)).status,
    marker,
  );
  expect(status).toBe(200);

  await expect(rows(marker)).toHaveCount(2, { timeout: 5_000 });
  await expect(gearRows(marker)).toHaveCount(1);
  await expect(pageRows(marker)).toHaveCount(1);
  // The page-side row was answered by the worker's respondWith.
  await expect(pageRows(marker).first()).toContainText('(ServiceWorker)');
});

test('an oh-fetch renders a pure ⚙ row with status, headers, and a fetchable body', async () => {
  const marker = 'oh-sw-fetch-1';
  const res = await swPage.evaluate((m) => window.ohSw.fetchFromWorker(`/probe/json?oh-case=${m}`), marker);
  expect(res.ok).toBe(true);
  expect(res.status).toBe(200);

  const row = gearRows(marker).first();
  await expect(row).toBeVisible({ timeout: 5_000 });
  // No page ever requested this URL — the worker row is the only one.
  await panelPage.waitForTimeout(1_500);
  await expect(rows(marker)).toHaveCount(1);

  // Click the NAME cell, not the row center — the row spans interactive
  // cells (the Initiator link stopPropagations and jumps to Sources), so a
  // center click can miss the row-select entirely.
  await row.locator('.dt-col-name-text').click();

  // Headers pane: the General section carries URL + status, the response
  // section the served content type.
  const headersTab = panelPage.getByRole('tab', { name: 'Headers' });
  if ((await headersTab.getAttribute('aria-selected')) !== 'true') {
    await headersTab.click();
  }
  const headersPane = panelPage.locator('.dt-headers-pane');
  await expect(headersPane).toBeVisible({ timeout: 5_000 });
  await expect(headersPane).toContainText(marker);
  await expect(headersPane).toContainText('200');
  await expect(headersPane).toContainText('application/json');

  // Response pane: the body rides the on-demand pull through the composite
  // router's `target:` leg (Network.getResponseBody on the worker target).
  await panelPage.getByRole('tab', { name: 'Response' }).click();
  await expect(panelPage.getByText('OH_PROBE_JSON_OK').first()).toBeVisible({ timeout: 5_000 });
});

test('unpinning stops the plane: history rows persist, new worker fetches mint nothing', async () => {
  await pin(tabId, false);

  // Rows already minted persist as history (the store outlives the attach).
  await expect(gearRows('oh-sw-fetch-1').first()).toBeVisible();

  // The capture is attachment-scoped: once the detach converges, a fresh
  // worker fetch (which still succeeds — the worker is untouched) mints no
  // row. Each probe uses a fresh marker so a pre-convergence row can't
  // fail a later attempt.
  let seq = 0;
  await expect(async () => {
    seq += 1;
    const marker = `oh-sw-unpinned-${seq}`;
    const res = await swPage.evaluate((m) => window.ohSw.fetchFromWorker(`/probe/text?oh-case=${m}`), marker);
    expect(res.ok).toBe(true);
    await panelPage.waitForTimeout(2_000);
    await expect(rows(marker)).toHaveCount(0);
  }).toPass({ timeout: 20_000 });
});

test("extension-self plane: a request-editor Send appears as a row in the workbench tab's panel", async () => {
  test.setTimeout(60_000);
  // The workbench resolves its OWN tab id — extension pages are outside
  // `chrome.tabs.query` url-pattern matching.
  const workbenchTabId = await workbenchPage.evaluate(
    () =>
      new Promise<number | null>((resolve) => {
        chrome.tabs.getCurrent((tab) => resolve(tab?.id ?? null));
      }),
  );
  expect(typeof workbenchTabId).toBe('number');

  // The panel inspecting the WORKBENCH tab opens BEFORE the send — the
  // epic's gap report scenario (webRequest ingestion is panel-watching
  // gated, so rows exist while a panel observes the tab). No CDP pin:
  // this is the webRequest-fed extension-self plane.
  const selfPanel = await context.newPage();
  selfPanel.on('pageerror', (err) => console.error('[self-panel pageerror]', err.stack ?? err.message));
  await selfPanel.goto(`chrome-extension://${extensionId}/panel.html?ohInspectTabId=${workbenchTabId}`);
  await selfPanel.locator('.dt-panel-root').waitFor({ state: 'visible', timeout: 5_000 });

  // Same drive recipe as the request-editor UI specs: seed, reload so the
  // sidebar renders deterministically, requests view + docs collapsed,
  // open, Send.
  const marker = 'oh-self-send-1';
  const uid = await workbench.seedRequest({
    name: 'SW network self-send',
    method: 'GET',
    url: `http://127.0.0.1:3000/probe/json?oh-case=${marker}`,
    auth: { type: 'none' },
    body: { type: 'none' },
  });
  await workbench.reload();
  await workbench.showRequestsView();
  await workbench.collapseRightSidebar();
  await workbench.openRequest(uid);
  await workbench.send();
  expect(await workbench.responseStatusText()).toContain('200');

  // The executor's fetch ran in the extension's OWN service worker — the
  // re-keyed row must land in the workbench tab's traffic, carrying the
  // worker-issued ⚙ provenance the plane stamps on every mint.
  const sendRow = selfPanel.locator('.dt-row').filter({ hasText: marker }).first();
  await expect(sendRow).toBeVisible({ timeout: 20_000 });
  await expect(sendRow.locator('.dt-col-name-gear')).toBeVisible();

  await selfPanel.close();
});

const RULE_HEADER = 'x-oh-sw-rule';
const RULE = {
  name: 'sw rule',
  type: 'header',
  enabled: true,
  conditions: [{ type: 'url-filter', values: ['/echo/sw-rule'] }],
  action: {
    requestHeaders: [{ operation: 'override', headerName: 'X-OH-SW-Rule', value: 'on' }],
    responseHeaders: [],
  },
};

/** What the playground's echo says reached it. */
interface Echo {
  headers: Record<string, string | undefined>;
  receivedAt: string;
}

/** The reply the page's own fetch of `url` is given. */
function ask(url: string): Promise<Echo> {
  return swPage.evaluate(async (u) => (await fetch(u)).json() as Promise<Echo>, url);
}

/** The extension's worker — the context lists the playground's worker too. */
async function extensionWorker(): Promise<Worker> {
  const isOwn = (worker: Worker): boolean => worker.url().startsWith(`chrome-extension://${extensionId}/`);
  await workbench.rpc('getStatusSnapshot');
  return context.serviceWorkers().find(isOwn) ?? (await context.waitForEvent('serviceworker', isOwn));
}

async function importRule(rule: typeof RULE = RULE): Promise<string> {
  await workbenchPage.evaluate(() => chrome.storage.local.set({ __oh_parity_hook__: true }));
  let uid = '';
  await expect(async () => {
    const worker = await extensionWorker();
    const result = (await worker.evaluate(async (spec) => {
      const seam = (globalThis as Record<string, unknown>).__OH_PARITY_IMPORT_RULES__;
      if (typeof seam !== 'function') return { error: '__OH_PARITY_IMPORT_RULES__ not installed' };
      return (seam as (s: unknown[]) => Promise<unknown>)([spec]);
    }, rule)) as { error?: string; rules?: Array<{ uid: string }> };
    expect(result.error).toBeUndefined();
    uid = result.rules![0]!.uid;
  }).toPass({ timeout: 20_000 });
  return uid;
}

async function deleteRule(uid: string): Promise<void> {
  const worker = await extensionWorker();
  await worker.evaluate(async (id) => {
    const seam = (globalThis as Record<string, unknown>).__OH_PARITY_DELETE_RULES__;
    if (typeof seam === 'function') await (seam as (i: unknown[]) => Promise<unknown>)([id]);
  }, uid);
}

/**
 * The sw-precache query family is cache-first in the worker for any path,
 * so one echo address kept in the worker's cache BEFORE the rule and a
 * sibling that misses are the two answers a page can be given.
 */
function addresses(mode: string): { kept: string; missed: string } {
  return {
    kept: `/echo/sw-rule?sw-precache=1&oh-case=rule-kept-${mode}`,
    missed: `/echo/sw-rule?sw-precache=1&oh-case=rule-missed-${mode}`,
  };
}

/** The server's reply to `url`, as the worker's cache now keeps it. */
function keepInWorkerCache(url: string): Promise<Echo> {
  return swPage.evaluate(async (u) => {
    const cache = await caches.open('oh-sw-precache');
    await cache.add(u);
    return (await (await cache.match(u))!.json()) as Echo;
  }, url);
}

function dropFromWorkerCache(url: string): Promise<void> {
  return swPage.evaluate(async (u) => {
    await (await caches.open('oh-sw-precache')).delete(u);
  }, url);
}

let controls = 0;

/** Outside the cache-first family: the worker lets it by, a request of the page's own. */
async function controlHeader(path = '/echo/sw-rule'): Promise<string | undefined> {
  controls += 1;
  return (await ask(`${path}?oh-case=rule-control-${controls}`)).headers[RULE_HEADER];
}

/** Whether the worker's cache still keeps a copy of `url`. */
function isKept(url: string): Promise<boolean> {
  return swPage.evaluate(async (u) => (await (await caches.open('oh-sw-precache')).match(u)) !== undefined, url);
}

test("a rule on a tab not under the debugger, behind another: kept out of the worker's cached reply, on the worker's own request", async () => {
  const { kept, missed } = addresses('plain');
  // A tab nobody looks at is not gone through as a rule is made.
  await panelPage.bringToFront();
  const before = await keepInWorkerCache(kept);
  expect(before.headers[RULE_HEADER]).toBeUndefined();

  const uid = await importRule();
  try {
    await expect.poll(controlHeader, { timeout: 10_000 }).toBe('on');

    // Answered from the worker's cache: the very reply from before the rule.
    const fromCache = await ask(kept);
    expect(fromCache.receivedAt).toBe(before.receivedAt);
    expect(fromCache.headers[RULE_HEADER]).toBeUndefined();

    // A miss: the worker's own request to the network carries the header.
    expect((await ask(missed)).headers[RULE_HEADER]).toBe('on');
  } finally {
    await deleteRule(uid);
    await dropFromWorkerCache(kept);
  }
  await expect.poll(controlHeader, { timeout: 10_000 }).toBeUndefined();
});

test('a rule on a tab in front, not under the debugger: the copy from before it is cleared, and the line offers the reload', async () => {
  const { kept } = addresses('cleared');
  const installTime = '/probe/text?sw-precache=1';
  const line = panelPage.locator('.dt-site-worker-line');
  const before = await keepInWorkerCache(kept);
  expect(before.headers[RULE_HEADER]).toBeUndefined();
  await swPage.bringToFront();

  const uid = await importRule();
  try {
    await expect.poll(controlHeader, { timeout: 10_000 }).toBe('on');

    // Only the copy the rule targets went; one it does not target stays.
    await expect.poll(() => isKept(kept), { timeout: 10_000 }).toBe(false);
    expect(await isKept(installTime)).toBe(true);
    await expect(line).toContainText('Cleared 1 service worker copy from before your rule.');

    await Promise.all([swPage.waitForEvent('load'), line.getByRole('button', { name: 'Reload tab' }).click()]);
    // Another page on the tab: nothing of it is held back, and its worker is as it was.
    await expect(line).toHaveCount(0);
    await expect.poll(async () => (await swPage.evaluate(() => window.ohSw.status())).controlled).toBe(true);
    const after = await ask(kept);
    expect(after.headers[RULE_HEADER]).toBe('on');
    expect(after.receivedAt).not.toBe(before.receivedAt);
  } finally {
    await deleteRule(uid);
    await dropFromWorkerCache(kept);
  }
});

/** How the page's own list reads its last answer to `url`. */
function listed(url: string): Promise<{ deliveryType: string; transferSize: number; hadWorker: boolean }> {
  return swPage.evaluate((u) => {
    const entries = performance.getEntriesByName(new URL(u, location.href).href);
    const last = entries[entries.length - 1] as PerformanceResourceTiming & { deliveryType?: string };
    return { deliveryType: last.deliveryType ?? '', transferSize: last.transferSize, hadWorker: last.workerStart > 0 };
  }, url);
}

/** Handed back by the worker with not a byte over the wire, and not from a copy it kept. */
const BY_WORKER_ALONE = { deliveryType: 'cache', transferSize: 0, hadWorker: true };

async function isControlled(): Promise<boolean> {
  await swPage.waitForFunction(() => 'ohSw' in window);
  return (await swPage.evaluate(() => window.ohSw.status())).controlled;
}

test('an answer the worker makes itself, on a tab not under the debugger: the line says no rule ran, of that answer alone, and reloads without the worker', async () => {
  // Addresses of this leg's own, under one pattern: an answer given before its rule is in force is
  // said nothing of, so the rule of the leg before must not be what answers "the rule is in force".
  const missed = '/echo/sw-made?sw-precache=1&oh-case=missed';
  // Under the worker's synthetic route: it makes the answer itself, with nothing behind it on the server.
  const made = '/src/sw/synthetic/sw-made';
  const line = panelPage.locator('.dt-site-worker-line');
  await panelPage.bringToFront();

  const uid = await importRule({ ...RULE, conditions: [{ type: 'url-filter', values: ['sw-made'] }] });
  try {
    await expect.poll(() => controlHeader('/echo/sw-made'), { timeout: 10_000 }).toBe('on');

    // Two answers the page lists alike. The rule ran on the first: the worker's own request to the network.
    expect((await ask(missed)).headers[RULE_HEADER]).toBe('on');
    expect(await swPage.evaluate(async (u) => (await (await fetch(u)).json()).servedBy as string, made)).toBe('oh-sw');
    for (const url of [missed, made]) expect(await listed(url)).toEqual(BY_WORKER_ALONE);

    // The tab is looked at: only the answer the worker made is said.
    await swPage.bringToFront();
    await expect(line).toContainText('A service worker answered 1 request; no rule ran.');

    // Behind the line's (i): the request's way with the worker's own answer lit, and the address by its name.
    const about = line.getByRole('button', { name: 'About the service worker line' });
    await about.click();
    const card = panelPage.locator('.oh-info-popover').filter({ hasText: 'A request on this tab' });
    await expect(card.locator('.oh-info-eg-hl')).toHaveText('its own');
    await expect(card.locator('.oh-info-popover-section-item-label')).toHaveText('sw-made');
    await expect(card.locator('.oh-info-popover-section-item-desc')).toHaveText('made by the worker');
    await about.click();
    await expect(card).toHaveCount(0);

    // Taken by the debugger, the tab is no longer one that cannot go past its worker: the line goes,
    // and is back when the debugger lets the tab go.
    await pin(tabId, true);
    await waitAttached(tabId);
    await expect(line).toHaveCount(0);
    await pin(tabId, false);
    await expect(line).toContainText('A service worker answered 1 request; no rule ran.', { timeout: 15_000 });

    await Promise.all([swPage.waitForEvent('load'), line.getByRole('button', { name: 'Reload without it' }).click()]);
    // Another page on the tab, loaded without its worker: nothing is held back on it.
    await expect(line).toHaveCount(0);
    expect(await isControlled()).toBe(false);
  } finally {
    await deleteRule(uid);
    // Under its worker again at a plain load, for the legs that follow.
    await swPage.reload();
    await expect.poll(isControlled).toBe(true);
  }
});

test("the worker's own request to the network, on a tab not under the debugger: nothing is said of an answer of its making", async () => {
  const { missed } = addresses('asked');
  const line = panelPage.locator('.dt-site-worker-line');
  await panelPage.bringToFront();

  const uid = await importRule();
  try {
    await expect.poll(controlHeader, { timeout: 10_000 }).toBe('on');
    expect((await ask(missed)).headers[RULE_HEADER]).toBe('on');
    expect(await listed(missed)).toEqual(BY_WORKER_ALONE);

    await swPage.bringToFront();
    // Two readings of the page fit in this: a would-be line has the time to come.
    await panelPage.waitForTimeout(2_500);
    await expect(line).toHaveCount(0);
  } finally {
    await deleteRule(uid);
  }
});

/** The rules the background says apply on the playground tab: what the popup and the toolbar count. */
async function rulesApplying(): Promise<string[]> {
  const answer = await workbench.rpc<{ activeRules: Array<{ id: string }> }>('getActiveRulesForTab', {
    tabId,
    tabUrl: SW_PAGE_URL,
  });
  return answer.activeRules.map((rule) => rule.id);
}

test('a rule only the worker’s own answer met, on a tab not under the debugger: it is not among the rules that apply there until it runs', async () => {
  // Under the worker's synthetic route: it makes the answer itself, with nothing behind it on the server.
  const made = '/src/sw/synthetic/sw-only';
  const line = panelPage.locator('.dt-site-worker-line');
  await panelPage.bringToFront();
  // Outside the worker's scope: its asks are no request of the playground tab, and no worker answers them.
  const elsewhere = await context.newPage();
  await elsewhere.goto(new URL('/', SW_PAGE_URL).href);
  const inForceElsewhere = (): Promise<string | undefined> =>
    elsewhere.evaluate(
      async (header) => ((await (await fetch(`/echo/sw-only?oh-case=${Date.now()}`)).json()) as Echo).headers[header],
      RULE_HEADER,
    );

  const uid = await importRule({ ...RULE, conditions: [{ type: 'url-filter', values: ['sw-only'] }] });
  try {
    await expect.poll(inForceElsewhere, { timeout: 10_000 }).toBe('on');
    await panelPage.bringToFront();

    expect(await swPage.evaluate(async (u) => (await (await fetch(u)).json()).servedBy as string, made)).toBe('oh-sw');
    await swPage.bringToFront();
    await expect(line).toContainText('A service worker answered 1 request; no rule ran.');
    // The page lists the address and the rule matches it, and no rule ran on it: the rule does not apply here.
    expect(await rulesApplying()).not.toContain(uid);

    // A request of the tab's own that the rule runs on: from then on it applies.
    expect((await ask('/echo/sw-only?oh-case=own')).headers[RULE_HEADER]).toBe('on');
    await expect.poll(rulesApplying).toContain(uid);
  } finally {
    await deleteRule(uid);
    await elsewhere.close();
  }
});

test('the popup on a tab not under the debugger: an answer the worker made itself is said after the count, and its act reloads the tab without the worker', async () => {
  // Under the worker's synthetic route: it makes the answer itself, with nothing behind it on the server.
  const made = '/src/sw/synthetic/sw-popup';
  await panelPage.bringToFront();
  // Outside the worker's scope: its asks are no request of the playground tab, and no worker answers them.
  const elsewhere = await context.newPage();
  await elsewhere.goto(new URL('/', SW_PAGE_URL).href);
  const inForceElsewhere = (): Promise<string | undefined> =>
    elsewhere.evaluate(
      async (header) => ((await (await fetch(`/echo/sw-popup?oh-case=${Date.now()}`)).json()) as Echo).headers[header],
      RULE_HEADER,
    );
  const popupPage = await context.newPage();
  // The popup opened as a tab would read itself as the tab in front: it is handed the playground tab.
  await popupPage.addInitScript((pageUrl) => {
    const query = chrome.tabs.query.bind(chrome.tabs);
    chrome.tabs.query = ((asked: chrome.tabs.QueryInfo) =>
      query(asked.active ? { url: `${pageUrl}*` } : asked)) as typeof chrome.tabs.query;
  }, SW_PAGE_URL);
  const interceptor = popupPage.locator('[data-pillar="interceptor"]');

  const uid = await importRule({ ...RULE, conditions: [{ type: 'url-filter', values: ['sw-popup'] }] });
  try {
    await expect.poll(inForceElsewhere, { timeout: 10_000 }).toBe('on');
    expect(await swPage.evaluate(async (u) => (await (await fetch(u)).json()).servedBy as string, made)).toBe('oh-sw');

    // The popup's own ask is someone looking: the page is read for what its worker answered.
    await popupPage.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect(interceptor.locator('.oh-home-fact-held')).toHaveText('1 answered by a service worker');
    await expect(interceptor.locator('.oh-home-card-face .oh-home-fact')).toHaveText(
      '1 rule · 0 apply on this tab · 1 answered by a service worker',
    );
    const act = interceptor.locator('.oh-home-act');
    await expect(act).toHaveText('Reload without it');

    await Promise.all([swPage.waitForEvent('load'), act.click()]);
    // Another page on the tab, loaded without its worker: nothing is held back on it, and nothing is offered.
    await expect(interceptor.locator('.oh-home-fact-held')).toHaveCount(0);
    await expect(act).toHaveCount(0);
    expect(await isControlled()).toBe(false);
  } finally {
    await deleteRule(uid);
    await popupPage.close();
    await elsewhere.close();
    // Under its worker again at a plain load, for the leg that follows.
    await swPage.reload();
    await expect.poll(isControlled).toBe(true);
  }
});

test('a rule on a pinned tab: the first reply the worker answers itself sends the tab past the worker, until the person stops it', async () => {
  const { kept, missed } = addresses('pinned');
  const line = panelPage.locator('.dt-site-worker-line');
  await pin(tabId, true);
  await waitAttached(tabId);
  const before = await keepInWorkerCache(kept);

  const uid = await importRule();
  try {
    await expect.poll(controlHeader, { timeout: 10_000 }).toBe('on');

    // The worker's own request reaches the network: there is nothing to step in for.
    expect((await ask(missed)).headers[RULE_HEADER]).toBe('on');
    await panelPage.waitForTimeout(1_000);
    await expect(line).toHaveCount(0);

    // Answered from the worker's cache, once: from then on the tab's requests go past the worker.
    expect((await ask(kept)).receivedAt).toBe(before.receivedAt);
    await expect(line).toContainText('Service worker bypassed, so your rule runs.');
    await expect.poll(async () => (await ask(kept)).headers[RULE_HEADER]).toBe('on');

    // The person's word: the worker answers again from its copy, and the line says so.
    await line.getByRole('button', { name: 'Stop bypassing' }).click();
    await expect(line).toContainText('A service worker answered 1 request; no rule ran.');
    await expect.poll(async () => (await ask(kept)).receivedAt).toBe(before.receivedAt);

    // That reply's row wears the line's ring, never the dot of a rule that ran. The replies that
    // went past the worker wear a dot, and the legend names the ring.
    const replies = pageRows('rule-kept-pinned');
    await expect(replies.last().locator('.dt-fire-dot--held')).toBeVisible();
    await expect(replies.locator('.dt-fire-dot:not(.dt-fire-dot--held)').first()).toBeVisible();
    await panelPage.locator('.dt-rail-head').first().hover();
    await expect(panelPage.getByText('Held back — a service worker answered the request; no rule ran.')).toBeVisible();

    // Its rule is listed as matched and silent, with no change claimed: not there, not on the Headers tab.
    await replies.last().click();
    await expect(panelPage.locator('.dt-header-footprint')).toHaveCount(0);
    const matchedTab = panelPage.locator('[data-tool-window="matched-rules"]').first();
    if ((await matchedTab.getAttribute('aria-selected')) !== 'true') await matchedTab.click();
    const matchedRule = panelPage.locator('.dt-matched-rule').filter({ hasText: RULE.name });
    await expect(matchedRule.locator('.dt-exec-badge').last()).toHaveText('silent');
    await expect(matchedRule.locator('.dt-matched-rule-actions')).toHaveCount(0);

    await line.getByRole('button', { name: 'Bypass on this tab' }).click();
    await expect(line).toContainText('Service worker bypassed');
    await expect.poll(async () => (await ask(kept)).headers[RULE_HEADER]).toBe('on');
  } finally {
    await deleteRule(uid);
    await dropFromWorkerCache(kept);
  }
  // No rule matches the addresses any more: nothing is held and nothing is bypassed.
  await expect(line).toHaveCount(0);
  await pin(tabId, false);
});

/** The person's word for the playground's site, said as a page says it. */
async function turnSiteOff(off: boolean): Promise<void> {
  const res = await workbench.rpc<{ success: boolean }>('setSiteWorkerOff', { tabId, off });
  expect(res.success).toBe(true);
}

/** The card behind the line's (i), opened. */
async function openLineCard(line: Locator): Promise<Locator> {
  await line.getByRole('button', { name: 'About the service worker line' }).click();
  const card = panelPage.locator('.oh-info-popover').filter({ hasText: 'A request on this tab' });
  await expect(card).toBeVisible();
  return card;
}

test('a site turned off, on a tab not under the debugger: the copy from before a rule is kept until a press', async () => {
  const { kept } = addresses('off-kept');
  const line = panelPage.locator('.dt-site-worker-line');
  // The rule of the leg before is off the wire: this leg's own answers "the rule is in force".
  await expect.poll(controlHeader, { timeout: 10_000 }).toBeUndefined();
  const before = await keepInWorkerCache(kept);
  await swPage.bringToFront();
  await turnSiteOff(true);

  const uid = await importRule();
  try {
    await expect.poll(controlHeader, { timeout: 10_000 }).toBe('on');

    // Counted and left: the worker goes on answering from it.
    await expect(line).toContainText('Kept 1 service worker copy from before your rule.');
    expect(await isKept(kept)).toBe(true);
    expect((await ask(kept)).receivedAt).toBe(before.receivedAt);

    const card = await openLineCard(line);
    await expect(card).toContainText('Off for this site: a copy is cleared only when you press.');
    await expect(card.locator('.oh-info-eg-hl')).toHaveText('a copy');
    await expect(card.locator('.oh-info-popover-section-item-desc')).toHaveText('kept by the worker');
    await line.getByRole('button', { name: 'About the service worker line' }).click();
    await expect(card).toHaveCount(0);

    // The press: that copy goes, as on any other site, and the site stays off.
    await line.getByRole('button', { name: 'Clear' }).click();
    await expect(line).toContainText('Cleared 1 service worker copy from before your rule.');
    expect(await isKept(kept)).toBe(false);

    const siteIsOff = async (): Promise<boolean> =>
      (await workbench.rpc<{ state: { off?: true } }>('getSiteWorkerState', { tabId })).state.off === true;
    expect(await siteIsOff()).toBe(true);
    await (await openLineCard(line)).getByRole('button', { name: 'Turn on for this site' }).click();
    await expect.poll(siteIsOff).toBe(false);
    await expect(line).toContainText('Cleared 1 service worker copy from before your rule.');

    // What was cleared is said until the tab has another page: the line's own reload.
    await Promise.all([swPage.waitForEvent('load'), line.getByRole('button', { name: 'Reload tab' }).click()]);
    await expect(line).toHaveCount(0);
    await expect.poll(isControlled).toBe(true);
  } finally {
    await turnSiteOff(false);
    await deleteRule(uid);
    await dropFromWorkerCache(kept);
  }
});

test('a site turned off, on a pinned tab: the worker goes on answering until the site is turned on again', async () => {
  const { kept } = addresses('off-pinned');
  const line = panelPage.locator('.dt-site-worker-line');
  const answeredByWorker = 'A service worker answered 1 request; no rule ran.';
  await expect.poll(controlHeader, { timeout: 10_000 }).toBeUndefined();
  await pin(tabId, true);
  await waitAttached(tabId);
  const before = await keepInWorkerCache(kept);

  let uid = await importRule();
  try {
    await expect.poll(controlHeader, { timeout: 10_000 }).toBe('on');
    expect((await ask(kept)).receivedAt).toBe(before.receivedAt);
    await expect(line).toContainText('Service worker bypassed, so your rule runs.');

    // The word, said from the card: the tab is stopped at once.
    await (await openLineCard(line)).getByRole('button', { name: 'Turn off for this site' }).click();
    await expect(line).toContainText(answeredByWorker);
    await expect.poll(async () => (await ask(kept)).receivedAt).toBe(before.receivedAt);

    // A tab nothing is known of: the rule gone and made again, the first reply the worker answers
    // itself does not send the tab past the worker.
    await deleteRule(uid);
    await expect(line).toHaveCount(0);
    await expect.poll(controlHeader, { timeout: 10_000 }).toBeUndefined();
    uid = await importRule();
    await expect.poll(controlHeader, { timeout: 10_000 }).toBe('on');
    expect((await ask(kept)).receivedAt).toBe(before.receivedAt);
    await expect(line).toContainText(answeredByWorker);
    expect((await ask(kept)).receivedAt).toBe(before.receivedAt);

    const card = await openLineCard(line);
    await expect(card).toContainText('Off for this site: the service worker is bypassed only when you press.');
    await card.getByRole('button', { name: 'Turn on for this site' }).click();
    await expect(line).toContainText('Service worker bypassed, so your rule runs.');
    await expect.poll(async () => (await ask(kept)).headers[RULE_HEADER]).toBe('on');
  } finally {
    await turnSiteOff(false);
    await deleteRule(uid);
    await dropFromWorkerCache(kept);
  }
  await expect(line).toHaveCount(0);
  await pin(tabId, false);
});

const HOLDS = ['1', 'standard', 'made', 'off', 'off-standard'];

test('hold the panel open for a look', async () => {
  const hold = process.env.OH_E2E_HOLD;
  test.skip(
    hold === undefined || !HOLDS.includes(hold),
    `set OH_E2E_HOLD to one of ${HOLDS.join(', ')} to keep the window open after the run`,
  );
  const standard = hold === 'standard' || hold === 'off-standard';
  const off = hold === 'off' || hold === 'off-standard';
  test.setTimeout(0);
  if (hold === 'made') {
    await panelPage.bringToFront();
    await importRule({
      ...RULE,
      name: 'Add a header to the synthetic probe',
      conditions: [{ type: 'url-filter', values: ['/synthetic/'] }],
    });
    await expect.poll(() => controlHeader('/echo/synthetic/held'), { timeout: 10_000 }).toBe('on');
    await swPage.evaluate(() => window.ohSw.fetchSynthetic());
    await swPage.bringToFront();
  } else {
    if (standard) {
      await swPage.bringToFront();
    } else {
      await pin(tabId, true);
      await waitAttached(tabId);
    }
    if (off) await turnSiteOff(true);
    await importRule({
      ...RULE,
      name: 'Add a header to the precached probe',
      conditions: [{ type: 'url-filter', values: ['/probe/text'] }],
    });
    if (!standard) await swPage.evaluate(() => window.ohSw.fetchPrecached());
  }
  await expect(panelPage.locator('.dt-site-worker-line')).toBeVisible();
  await panelPage.bringToFront();
  console.log('[sw-network] holding the panel open — stop the runner to tear down');
  await new Promise(() => {});
});
