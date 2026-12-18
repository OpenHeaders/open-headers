/**
 * Panel e2e for a page of several stores — a page whose frames sit on
 * other origins, each holding its own Local and Session storage:
 *
 *   • the page (`app.`), a frame of its site (`auth.`), a frame of
 *     another site (`127.0.0.1`), a frame of the page's own origin
 *     INSIDE that other site's frame, and a sandboxed frame.
 *
 * Storage partitioning is on, as in a shipped browser: the two frames
 * under the other site hold stores apart from their origins' own, and
 * the sandboxed frame holds none.
 *
 *   1. Storage → Local storage lists every store's entries as one list,
 *      each row saying its origin; the origins menu names the stores
 *      and marks the two the browser keeps apart.
 *   2. The menu narrows the list to the page, then to the stores ticked
 *      by name; Session storage follows the same choice.
 *   3. A row's edit, a new item and a delete each land in that row's
 *      own store and in no other.
 *   4. IndexedDB lists every store's database — four of one name — each
 *      saying its origin; an object store opens its own store's records.
 *   5. With the debugger attached, Cache Storage lists every store's
 *      cache and opens an embedded store's own, not the ones its origin
 *      holds elsewhere; a store unticked closes its opened cache.
 *   6. Usage lists every store under one total, a row a store saying
 *      what that store alone uses; the page's row is open on its
 *      breakdown, an embedded store's row says the browser gives it
 *      none; the menu counts what each store uses.
 *   7. Search reads every store: one key held by four stores is four
 *      results, each saying its store as a Storage row does; a result's
 *      jump lands on its own store's row.
 *   8. A record's result opens the object store of its own store, not
 *      the page's of the same names; the record's editor tab reveals
 *      back into that store with the list narrowed away from it, and
 *      the store joins the listed ones.
 *   9. An open document is its store's, not a frame's: after the page
 *      reloads — every frame made again under a new id — the document's
 *      row is still the lit one, and opened from that row again the
 *      same tab reads through the new frame. A document left behind
 *      another tab is read through its store's new frame as well: an
 *      entry's pressed from its row, a record's shown by its tab alone.
 *      And a document whose store leaves the page — the tab goes to
 *      another site, which holds an entry of the same name — says its
 *      store can't be read, keeps what it shows and what was typed with
 *      Save held, never shows the other site's entry, and reads again
 *      by itself once the page is back. A write that names its store
 *      is refused by the frame that holds the other site's.
 *  10. The origins choice stays while Search is shown in the Storage
 *      window's place (the dock keeps a shown window alive): back, it
 *      lists what it listed, and a jump's store joins it. Four stores'
 *      documents of one key are four tabs whose pills each say their
 *      store.
 *  11. In a narrow pane a hovered row's actions leave the origin's
 *      "partitioned" mark readable — the name gives way instead.
 *  12. Clear everything, with one embedded store listed, empties that
 *      store in its own frame — and no other store of the page, not
 *      even the one its origin holds as the page.
 *  13. Cookies lists a cookie the browser keeps under the page's site
 *      for the other site's frame, beside the unpartitioned cookie of
 *      the same name — two rows, one naming the site it is kept under
 *      in its Partition cell, whose (i) says what a partition is.
 *  14. Clear everything on that frame's store empties both of them and
 *      leaves the page's own cookie of the same name.
 *  15. That partitioned cookie’s own Delete asks first, then removes it
 *      alone: the unpartitioned cookie of the same name is still in
 *      the jar.
 *  16. An edit from that cookie’s row writes it alone, under the key it
 *      had: the jar still holds two of the name, one of them changed.
 *  17. Its editor tab does the same and stays the one tab; a rename
 *      from the tab moves that cookie alone, still kept under the
 *      page’s site, and the tab follows it.
 *  18. A request that sent both cookies of the name shows the one kept
 *      under the page’s site as such in its Cookies tab, its name whole
 *      beside chips that shorten.
 *  19. A `Set-Cookie` row whose name the jar holds both ways keeps its
 *      Edit, which writes the cookie its line names.
 *  20. A grid’s header dividers drag: the dragged one follows the
 *      pointer whichever side of the Value column it is on, the Value
 *      column has no grip of its own and gives no more than down to its
 *      floor, the widths are still there after another section was
 *      shown, and a double-click puts a column back.
 *  21. A request’s two Cookies tables drag as one: a divider dragged in
 *      either follows the pointer in both, the Value column gives no
 *      more than down to its floor and the table ends where it did, the
 *      widths are the same in another tab of the request and in another
 *      request’s Cookies tab, and a double-click puts a column back.
 *  22. In a request’s Cookies tab a cookie’s bin asks in a small popover
 *      at the bin, with no dialog over the panel: Cancel leaves the
 *      cookie, Delete removes that cookie alone.
 *  23. A row’s hover buttons say their names in one quick tooltip — a
 *      request’s cookie row, a header row, a Storage row: the next
 *      button answers in the same tooltip, and a button that renames
 *      itself on a press says its new word. A filter box’s inner
 *      buttons say theirs in it too, a toggle’s with its chord as the
 *      platform writes it — and that chord flips the toggle.
 *  24. A cookie form keeps what was typed through a click outside — a
 *      new cookie’s and a row’s edit alike — until Discard; nothing is
 *      written by it, and a form with nothing of its own is gone once
 *      closed.
 *  25. The "Highlighted" chip is drawn as the rows it counts — their
 *      wash and their bar, in both themes — and reads "Not in the jar"
 *      for a header whose cookie the browser did not keep. Storage’s Refresh and a
 *      cookie document’s re-read draw the app’s refresh icon, say
 *      their names in the quick tooltip, and a press plays the working
 *      line once under the toolbar it sits in.
 *  26. A section’s Clear asks in the panel’s small question, hung from
 *      the button, which keeps its word: Cancel leaves the cookies, the
 *      question’s own button clears them. The question — a cookie’s
 *      bin asks in the same one — is drawn in the rows’ text size.
 *  27. "Open in new tab" moves a cookie form into a tab: Add’s becomes
 *      a draft tab holding what was typed, which writes nothing until
 *      its Save and is then that cookie’s document; a row’s edit rides
 *      into the cookie’s tab with the changed field, the jar untouched
 *      until the tab’s Save.
 *  28. A write the person pressed for plays the working line Refresh
 *      plays, and lands on it — a line in the success tone that fades:
 *      an added cookie and a row’s bin on the Storage window’s line, a
 *      document’s Save on its own, a section’s Clear on the window’s —
 *      and a draft tab’s first Save on the document the tab becomes.
 *  29. A cookie is written as its page would write it. The browser
 *      refuses a plain cookie beside a Secure one of its name from a
 *      plain address and takes it from an `https` one; so Secure turned
 *      off in a row’s edit is saved on a host read through `https`, and
 *      on a host read through plain `http` the form holds Save and says
 *      why.
 *  30. A filter box ends in the app’s (i): its card explains the three
 *      match toggles, the Network filter’s adds its own line, and "More
 *      information" opens the Docs window on Filter Syntax's page of
 *      those toggles, one of four pages. No button
 *      beside a box toggles Docs any more. The Docs window is one row —
 *      Back and a search box — over a page that says its own title: the
 *      Escape that closes the card leaves the page where it is, the foot
 *      is Previous and Next with their arrow keys, Back shows a page where it was left
 *      and ends on Contents with the page read marked, and a word finds
 *      a part inside another page and lands on it.
 *  31. A cookie is moved and deleted alone. In its tab a Domain widened
 *      or narrowed, a Path shortened and Host-only turned off each leave
 *      the one cookie at its new place, the tab on it — and the parent’s
 *      cookie of the same name untouched. A row’s bin takes its own
 *      cookie where the host’s domain cookie, the parent’s or another
 *      path’s shares the name, an HttpOnly one too, and a plain one under
 *      a Secure cookie of its name. A row’s edit moves a cookie as the
 *      tab does, and is never written over another cookie.
 *  32. A row’s Edit form stays beside its pencil. A press inside the
 *      form takes the hover and the focus off the row: the row keeps its
 *      actions under the open form — in Storage and in a request’s
 *      Cookies tab — so when the page changes size the form is still
 *      where its pencil is, and the actions go once the form is closed.
 *  33. A new cookie at a place a cookie already holds replaces it, and
 *      says so before the Save: the Add form once the held name is
 *      typed, one pasted line that names it, a draft tab, and the Add
 *      form of a request’s Cookies tab. A free name says nothing. Each
 *      Save leaves the one cookie, as the form states it.
 *  34. One pasted name and value does as each of a pasted list does. A
 *      name the page is already sent — the whole site’s cookie — fills
 *      the form as that cookie with the new value and says so, and its
 *      Save leaves the one cookie, HttpOnly still; a name the page is
 *      not sent fills Name and Value alone. Under a pasted list one
 *      sentence says what Save does with names and values, another what
 *      it does with whole cookies — each where the list holds its kind.
 *  35. The sentences on what Save does are drawn beside Save, outside
 *      what scrolls: in a page too short for the form, why Save waits
 *      and what Save replaces are in sight with the button. The
 *      "replaces" sentence ends in "Go to cookie", which shows that
 *      cookie's row highlighted in Storage's Cookies — from Storage's
 *      Add and from a request's — and leaves the form as it is. Every
 *      other sentence that names a held cookie ends in it too (in legs
 *      29, 31, 33 and 34): the Secure cookie that holds a write, the
 *      cookie at the place a move asks for, a draft tab's, a pasted
 *      list's. From a row's Edit the link puts the form away, kept.
 *
 * `OH_E2E_HOLD=1` keeps the window open after the legs, for a look.
 *
 * The hosts are mapped to the playground in the browser alone
 * (`--host-resolver-rules`). Panel recipe: `panel.html?ohInspectTabId=N`
 * + the CDP tab pin — a real DevTools window is unreachable from
 * Playwright.
 */

import path from 'node:path';
import { type BrowserContext, expect, type Frame, type Locator, type Page, test } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';
import { STORAGE_PARTITIONING_ON } from './fixtures/storage-partitioning';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');

const SITE = 'oh-e2e.test';
const PORT = 3000;
const FRAME_PATH = '/storage/frame';
const APP = `http://app.${SITE}:${PORT}`;
const AUTH = `http://auth.${SITE}:${PORT}`;
const BOX = `http://box.${SITE}:${PORT}`;
const OTHER = `http://127.0.0.1:${PORT}`;

const NESTED_URL = `${APP}${FRAME_PATH}?mark=nested`;
const CHILDREN = [
  `${AUTH}${FRAME_PATH}`,
  `${OTHER}${FRAME_PATH}?child=${encodeURIComponent(NESTED_URL)}`,
  `${BOX}${FRAME_PATH}`,
];
const PAGE_URL = `${APP}${FRAME_PATH}?mark=top&sandbox=2&${CHILDREN.map((c) => `child=${encodeURIComponent(c)}`).join('&')}`;

let context: BrowserContext;
let workbench: WorkbenchPage;
let workbenchPage: Page;
let sitePage: Page;
let panelPage: Page;

interface CdpSnapshotEntry {
  context?: { tabs?: { tabId: number }[] };
}

/** The `cdp` Status entry via the production snapshot RPC. */
async function cdpStatus(): Promise<CdpSnapshotEntry> {
  const res = await workbench.rpc<{ snapshot?: { cdp?: CdpSnapshotEntry } }>('getStatusSnapshot');
  return res.snapshot?.cdp ?? {};
}

/** The frame of the page whose address starts with `prefix`. */
function frameAt(prefix: string): Frame {
  const frame = sitePage.frames().find((f) => f.url().startsWith(prefix));
  if (!frame) throw new Error(`no frame at ${prefix}`);
  return frame;
}

/** The browser's own id of the page's frame at `url` — what a store is read through. */
async function browserFrameId(url: string): Promise<number | null> {
  const tabId = await workbench.tabIdForUrl(`${APP}${FRAME_PATH}?mark=top`);
  return workbenchPage.evaluate(
    async ({ tab, frameUrl }: { tab: number; frameUrl: string }) => {
      const frames = (await chrome.webNavigation.getAllFrames({ tabId: tab })) ?? [];
      return frames.find((frame) => frame.url === frameUrl)?.frameId ?? null;
    },
    { tab: tabId, frameUrl: url },
  );
}

function localItem(frame: Frame, key: string): Promise<string | null> {
  return frame.evaluate((k: string) => localStorage.getItem(k), key);
}

/** The section's scope menu trigger — it reads the choice itself. */
function scopeTrigger(): Locator {
  return panelPage.locator('.dt-storage-scope-bar .dt-toolbar-dropdown');
}

/** Several places listed: the trigger says their noun, and their number
 *  in its badge. */
function listedCount(): Locator {
  return scopeTrigger().locator('.dt-toolbar-dropdown-count');
}

function storeCheckbox(origin: string, nth = 0): Locator {
  return panelPage
    .locator('.dt-scope-menu label')
    .filter({
      has: panelPage.locator('.dt-scope-menu-name', { hasText: new RegExp(`^${origin.replace(/[.]/g, '\\.')}$`) }),
    })
    .nth(nth)
    .getByRole('checkbox');
}

function storageRows(): Locator {
  return panelPage.locator('.dt-storage-row');
}

/** The row of `key` that came from `origin` (the n-th, when two stores share an origin). */
function row(key: string, origin: string, nth = 0): Locator {
  return storageRows()
    .filter({ has: panelPage.locator(`.dt-storage-key[title="${key}"]`) })
    .filter({ has: panelPage.locator(`.dt-storage-origin[title="${origin}"]`) })
    .nth(nth);
}

async function openSection(name: string): Promise<void> {
  await panelPage.getByRole('navigation', { name: 'Storage type' }).getByText(name, { exact: true }).click();
}

/** Storage and Search share one dock: showing one hides the other —
 *  hidden, not unmounted: the dock keeps a window it has shown alive,
 *  so the Storage window comes back as it was left. */
function toolWindowTab(id: 'storage' | 'search'): Locator {
  return panelPage.locator(`[data-tool-window="${id}"]`).first();
}

async function showToolWindow(id: 'storage' | 'search'): Promise<void> {
  if ((await toolWindowTab(id).getAttribute('aria-selected')) !== 'true') await toolWindowTab(id).click();
}

/** Run a search and answer its Storage results, one group a store's section. */
async function searchStorage(query: string): Promise<Locator> {
  await showToolWindow('search');
  const input = panelPage.getByLabel('Search captured data');
  await input.fill(query);
  await input.press('Enter');
  return panelPage
    .locator('.dt-search-group')
    .filter({ has: panelPage.locator('.dt-search-group-source', { hasText: 'Storage' }) });
}

/** A filter toggle's chord as the browser's platform writes it. */
function altChord(letter: string): string {
  return process.platform === 'darwin' ? `⌥${letter}` : `Alt+${letter}`;
}

/**
 * Alt with C, in the focused field, as the keyboard sends it. On a Mac
 * the press reports the character Option types (`ç`) at the key's place,
 * and types it unless the page takes the press; elsewhere it reports the
 * letter and types nothing.
 */
async function pressAltC(): Promise<void> {
  if (process.platform !== 'darwin') {
    await panelPage.keyboard.press('Alt+KeyC');
    return;
  }
  const cdp = await context.newCDPSession(panelPage);
  const press = { modifiers: 1, key: 'ç', code: 'KeyC', windowsVirtualKeyCode: 67 };
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...press, text: 'ç', unmodifiedText: 'c' });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...press });
  await cdp.detach();
}

const TWIN = 'oh_twin_cookie';
const MOVED = 'oh_twin_moved';
/** The name the playground's `/api/set-cookie` answers, with no `Partitioned`. */
const LINE = 'oh_cred';
const OTHER_HOST = new URL(OTHER).hostname;
const APP_HOST = new URL(APP).hostname;

/**
 * One cookie name held three ways: by the other site's host with no
 * partition, by that host under the page's site (as its frame in the
 * page would hold it), and by the page's own host. Written through the
 * browser's own call with the whole key — a mapped `http` host cannot
 * set a partitioned cookie from a frame. Answers the page's site, the
 * browser's own word.
 */
async function seedTwinCookies(cookieName = TWIN): Promise<string> {
  const tabId = await workbench.tabIdForUrl(`${APP}${FRAME_PATH}?mark=top`);
  return workbenchPage.evaluate(
    async ({ tab, name, otherHost, appHost }: { tab: number; name: string; otherHost: string; appHost: string }) => {
      const { partitionKey } = await chrome.cookies.getPartitionKey({ tabId: tab, frameId: 0 });
      const site = partitionKey.topLevelSite ?? '';
      const expirationDate = Math.floor(Date.now() / 1000) + 3600;
      const kept = {
        url: `https://${otherHost}/`,
        name,
        secure: true,
        sameSite: 'no_restriction' as const,
        expirationDate,
      };
      await chrome.cookies.set({ ...kept, value: 'plain' });
      await chrome.cookies.set({
        ...kept,
        value: 'kept',
        partitionKey: { topLevelSite: site, hasCrossSiteAncestor: true },
      });
      await chrome.cookies.set({ url: `http://${appHost}/`, name, value: 'page', expirationDate });
      return site;
    },
    { tab: tabId, name: cookieName, otherHost: OTHER_HOST, appHost: APP_HOST },
  );
}

/** The jar's cookies of the shared name at `host`, partitioned or not —
 *  the browser's own answer: each one's value and the site it is kept under. */
function twinCookies(host: string, cookieName = TWIN): Promise<{ value: string; site: string | null }[]> {
  return workbenchPage.evaluate(
    async ({ domain, name }: { domain: string; name: string }) => {
      const cookies = await chrome.cookies.getAll({ domain, name, partitionKey: {} });
      return cookies.map((c) => ({ value: c.value, site: c.partitionKey?.topLevelSite ?? null }));
    },
    { domain: host, name: cookieName },
  );
}

/** The Cookies rows of the shared name held by `host`. */
function twinRows(host: string, cookieName = TWIN): Locator {
  return storageRows()
    .filter({ has: panelPage.locator(`.dt-storage-key[title="${cookieName}"]`) })
    .filter({ has: panelPage.locator(`.dt-storage-cookie-scope[title^="${host}/"]`) });
}

/** A Cookies row's Partition cell — the site it is kept under, or nothing. */
function partitionCell(rows: Locator): Locator {
  return rows.locator('.dt-storage-cookie-partition');
}

/** Retype one text field of a cookie's edit form — the row's popover and
 *  the editor tab draw the same grid. The field is a contenteditable:
 *  select all and type, a fill does not reach its caret handling. */
async function retypeCookieField(
  form: Locator,
  label: 'Name' | 'Value' | 'Domain' | 'Path',
  text: string,
): Promise<void> {
  const field = form
    .locator('.dt-cookie-edit-field')
    .filter({ has: panelPage.locator('.dt-cookie-edit-label', { hasText: label }) })
    .locator('.oh-template-input-editable');
  await field.click();
  await field.press('ControlOrMeta+a');
  await field.pressSequentially(text);
}

/** The shown editor tab's document — an opened tab stays mounted, hidden. */
function shownDocument(): Locator {
  return panelPage.locator('.dt-storagedoc').locator('visible=true').first();
}

/** A credentialed read of the other site's host from the page; `leg`
 *  names its row in the request list. Answers the response's text. */
function readOtherSite(path: string, leg: string): Promise<string> {
  return sitePage.evaluate(
    (url: string) => fetch(url, { credentials: 'include' }).then((r) => r.text()),
    `${OTHER}${path}?leg=${leg}`,
  );
}

/** Open the Cookies tab of the request `leg` names and answer one
 *  direction's rows of `cookieName` — the shown request's own. */
async function requestCookieRows(leg: string, direction: 'request' | 'response', cookieName: string): Promise<Locator> {
  await panelPage
    .locator('.dt-row')
    .filter({ hasText: `leg=${leg}` })
    .last()
    .click();
  await panelPage.getByRole('tab', { name: 'Cookies', exact: true }).click();
  return panelPage
    .locator(`.dt-cookie-section[data-direction="${direction}"]:visible tr.dt-cookie-row`)
    .filter({ has: panelPage.locator('.dt-cookie-name-text', { hasText: new RegExp(`^${cookieName}$`) }) });
}

/** Press a button of a row's hover actions. They are drawn only while
 *  the pointer is on the row, and a list that gains a row above it moves
 *  the row from under a resting pointer — so the hover and the press are
 *  one retried step. */
async function pressRowAction(rowLocator: Locator, button: Locator): Promise<void> {
  await expect(async () => {
    await rowLocator.hover();
    await button.click({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
}

/** The scope bar's Clear, and the question it asks before it clears. */
function clearButton(): Locator {
  return panelPage.locator('button.dt-storage-clear');
}

function question(): Locator {
  return panelPage.locator('.dt-confirm-popover:visible');
}

/** Press the scope bar's Clear and answer its question with the
 *  confirming button, which says the act's own name. */
async function clearAndConfirm(act: string): Promise<void> {
  await expect(clearButton()).toHaveText(act);
  await clearButton().click();
  await question().getByRole('button', { name: act }).click();
}

/** The scope menu's choice: every store, or the page's alone. */
async function listAllOrigins(all: boolean): Promise<void> {
  await scopeTrigger().click();
  await panelPage.locator('.dt-scope-menu').getByLabel('All origins').setChecked(all);
  await scopeTrigger().click();
}

test.beforeAll(async () => {
  test.setTimeout(90_000);
  context = await launchExtensionContext('', extensionPath, [
    `--host-resolver-rules=MAP *.${SITE} 127.0.0.1`,
    // Cache Storage needs a secure context; the mapped hosts are plain http.
    `--unsafely-treat-insecure-origin-as-secure=${APP},${AUTH},${BOX}`,
    STORAGE_PARTITIONING_ON,
    // Suppress the debugging infobar so attach commits without layout shifts.
    '--silent-debugger-extension-api',
  ]);
  const sw = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const extensionId = sw.url().split('/')[2]!;

  workbenchPage = await context.newPage();
  workbench = await WorkbenchPage.open(workbenchPage, extensionId);

  // Seed flags from the PAGE context (shared extension-origin storage).
  // `inspection.cdpEnabled` defaults OFF — the attach must be an explicit
  // user choice — so the spec opts in through the persisted user-settings
  // dict, the same write any settings surface makes.
  await workbenchPage.evaluate(
    () =>
      new Promise<void>((resolve) => {
        chrome.storage.local.set(
          {
            'oh.settings.user': { 'inspection.cdpEnabled': true },
          },
          () => resolve(),
        );
      }),
  );

  sitePage = await context.newPage();
  await sitePage.goto(PAGE_URL);
  // Every frame has seeded what it can before the panel reads.
  await expect(async () => {
    expect(sitePage.frames()).toHaveLength(5);
    for (const frame of sitePage.frames()) {
      await frame.evaluate(() => (window as unknown as { ohFrame: Promise<unknown> }).ohFrame);
    }
  }).toPass({ timeout: 10_000 });
  const tabId = await workbench.tabIdForUrl(`${APP}${FRAME_PATH}?mark=top`);

  // A pin sent while the background is still starting is dropped — pin
  // until the tab shows in the attach roster, and only then open the panel.
  await expect(async () => {
    await workbench.rpc('setCdpTabPin', { tabId, pinned: true });
    expect((await cdpStatus()).context?.tabs?.some((t) => t.tabId === tabId)).toBe(true);
  }).toPass({ timeout: 20_000 });

  panelPage = await context.newPage();
  // A crashed panel fails every locator with a bare not-found — surface
  // the page error itself.
  panelPage.on('pageerror', (err) => console.error('[panel pageerror]', err.stack ?? err.message));
  await panelPage.goto(`chrome-extension://${extensionId}/panel.html?ohInspectTabId=${tabId}`);
  await panelPage.locator('.dt-panel-root').waitFor({ state: 'visible', timeout: 5_000 });

  const storageTab = panelPage.locator('[data-tool-window="storage"]').first();
  if ((await storageTab.getAttribute('aria-selected')) !== 'true') {
    await storageTab.click();
  }
});

test.afterAll(async () => {
  await context.close();
});

test('the browser keeps the embedded frames’ stores apart, and the sandboxed frame has none', async () => {
  expect(await localItem(frameAt(`${APP}${FRAME_PATH}?mark=top`), 'oh_frame_token')).toBe('app/top-token');
  expect(await localItem(frameAt(NESTED_URL), 'oh_frame_token')).toBe('app/nested-token');
  expect(await localItem(frameAt(`${AUTH}${FRAME_PATH}`), 'oh_frame_token')).toBe('auth-token');
  expect(await localItem(frameAt(`${OTHER}${FRAME_PATH}`), 'oh_frame_token')).toBe('127-token');
  expect(await frameAt(`${BOX}${FRAME_PATH}`).evaluate(() => self.origin)).toBe('null');
});

test('Storage → Local storage lists every store’s entries as one list, each row saying its origin', async () => {
  await openSection('Local storage');

  await expect(scopeTrigger()).toContainText('All origins');
  // Two entries a store: the shared key and one named after the host.
  await expect(storageRows()).toHaveCount(8);
  await expect(panelPage.getByRole('columnheader', { name: 'Origin' })).toBeVisible();
  await expect(row('oh_frame_token', APP, 0).locator('.dt-storage-value')).toContainText('app/top-token');
  await expect(row('oh_frame_token', APP, 1).locator('.dt-storage-value')).toContainText('app/nested-token');
  await expect(row('oh_frame_token', AUTH).locator('.dt-storage-value')).toContainText('auth-token');
  await expect(row('oh_frame_token', OTHER).locator('.dt-storage-value')).toContainText('127-token');
  // The page's own store is not marked; the nested frame's is.
  await expect(row('oh_frame_token', APP, 0).locator('.dt-storage-partition-chip')).toHaveCount(0);
  await expect(row('oh_frame_token', APP, 1).locator('.dt-storage-partition-chip')).toHaveText('partitioned');
  await expect(row('oh_frame_token', OTHER).locator('.dt-storage-partition-chip')).toHaveText('partitioned');

  // The menu names the stores; the sandboxed frame is not one.
  await scopeTrigger().click();
  const menu = panelPage.locator('.dt-scope-menu');
  await expect(menu.locator('.dt-scope-menu-group')).toHaveText(['This page', 'Frames']);
  await expect(menu.locator('.dt-scope-menu-name')).toHaveText([APP, AUTH, OTHER, APP]);
  await expect(menu.locator('.dt-scope-menu-count')).toHaveText(['2', '2', '2', '2']);
  await expect(menu.locator('.dt-storage-partition-chip')).toHaveCount(2);
  await scopeTrigger().click();
});

test('the origins menu narrows the list to the page, then to the stores ticked by name; Session storage follows', async () => {
  // The picker reads at the rows' text size: its trigger as tall as the Clear button beside it, its menu a row's line.
  const rowText = storageRows().first().locator('.dt-storage-key');
  const rowSize = await rowText.evaluate((node) => getComputedStyle(node).fontSize);
  const rowLine = await rowText.evaluate((node) => getComputedStyle(node).lineHeight);
  const height = (control: Locator): Promise<number> => control.evaluate((node) => node.getBoundingClientRect().height);
  await expect(scopeTrigger()).toHaveCSS('font-size', rowSize);
  expect(await height(scopeTrigger())).toBe(await height(clearButton()));
  await scopeTrigger().click();
  const menuItem = panelPage.locator('.dt-scope-menu .dt-morefilters-item').first();
  await expect(menuItem).toHaveCSS('font-size', rowSize);
  await expect(menuItem).toHaveCSS('line-height', rowLine);
  expect(await height(menuItem)).toBeLessThanOrEqual(await height(storageRows().first()));
  await panelPage.locator('.dt-scope-menu').getByLabel('All origins').setChecked(false);
  await expect(scopeTrigger()).toContainText(APP);
  await expect(storageRows()).toHaveCount(2);
  // One store listed: no Origin column to read past.
  await expect(panelPage.getByRole('columnheader', { name: 'Origin' })).toHaveCount(0);

  // One listed is named, with no badge; the trigger is a bordered picker, as the toolbar's menus are.
  await expect(listedCount()).toHaveCount(0);
  await expect(scopeTrigger()).toHaveCSS('border-top-style', 'solid');
  await expect(scopeTrigger()).toHaveCSS('border-top-width', '1px');

  await storeCheckbox(AUTH).setChecked(true);
  await expect(scopeTrigger()).toContainText('Origins');
  await expect(listedCount()).toHaveText('2');
  await expect(storageRows()).toHaveCount(4);
  await expect(row('oh_frame_auth', AUTH)).toHaveCount(1);
  await expect(row('oh_frame_token', OTHER)).toHaveCount(0);
  await scopeTrigger().click();

  // The choice is the stores', not the section's.
  await openSection('Session storage');
  await expect(scopeTrigger()).toContainText('Origins');
  await expect(listedCount()).toHaveText('2');
  await expect(storageRows()).toHaveCount(2);
  await expect(row('oh_frame_session', APP).locator('.dt-storage-value')).toContainText('app/top-session');
  await expect(row('oh_frame_session', AUTH).locator('.dt-storage-value')).toContainText('auth-session');

  await scopeTrigger().click();
  await panelPage.locator('.dt-scope-menu').getByLabel('All origins').setChecked(true);
  await scopeTrigger().click();
  await expect(storageRows()).toHaveCount(4);
  await openSection('Local storage');
  await expect(storageRows()).toHaveCount(8);
});

test('an edit, a new item and a delete each land in the row’s own store', async () => {
  const top = frameAt(`${APP}${FRAME_PATH}?mark=top`);
  const nested = frameAt(NESTED_URL);
  const auth = frameAt(`${AUTH}${FRAME_PATH}`);

  // Edit the nested frame's token — the page's own, under the same key, stays.
  await row('oh_frame_token', APP, 1).dblclick();
  const value = panelPage.getByLabel('Entry value');
  await value.fill('rotated');
  await value.press('Enter');
  await expect.poll(() => localItem(nested, 'oh_frame_token')).toBe('rotated');
  expect(await localItem(top, 'oh_frame_token')).toBe('app/top-token');
  await expect(row('oh_frame_token', APP, 1).locator('.dt-storage-value')).toContainText('rotated');

  // A new item asks which store it goes to.
  await panelPage.getByRole('button', { name: 'Add item' }).click();
  await panelPage.getByLabel('Origin of the new entry').selectOption({ label: AUTH });
  await panelPage.getByLabel('New entry key').fill('oh_added');
  await panelPage.getByLabel('New entry value').fill('by-panel');
  await panelPage.getByLabel('New entry value').press('Enter');
  await expect.poll(() => localItem(auth, 'oh_added')).toBe('by-panel');
  expect(await localItem(top, 'oh_added')).toBeNull();
  await expect(row('oh_added', AUTH)).toHaveCount(1);

  // Delete it again from its row.
  await row('oh_added', AUTH).hover();
  await row('oh_added', AUTH).getByRole('button', { name: 'Delete oh_added' }).click();
  await expect.poll(() => localItem(auth, 'oh_added')).toBeNull();
  await expect(row('oh_added', AUTH)).toHaveCount(0);
});

test('IndexedDB lists every store’s database, each saying its origin; the nested store’s opens its own records', async () => {
  await openSection('IndexedDB');

  await expect(scopeTrigger()).toContainText('All origins');
  // Every store holds a database of the same name — four rows.
  const databases = panelPage.locator('.dt-storage-idb-db');
  await expect(databases.locator('.dt-storage-idb-db-name')).toHaveText(Array(4).fill('oh-frame-db'));
  await expect(databases.locator('.dt-storage-origin-name')).toHaveText([APP, AUTH, OTHER, APP]);
  await expect(databases.nth(0).locator('.dt-storage-partition-chip')).toHaveCount(0);
  await expect(databases.nth(2).locator('.dt-storage-partition-chip')).toHaveText('partitioned');
  await expect(databases.nth(3).locator('.dt-storage-partition-chip')).toHaveText('partitioned');

  await scopeTrigger().click();
  await expect(panelPage.locator('.dt-scope-menu .dt-scope-menu-count')).toHaveText(['1', '1', '1', '1']);
  await scopeTrigger().click();

  // The page's origin inside the other site's frame — its own record, and
  // the crumb says where the object store lives.
  await databases.nth(3).locator('.dt-storage-idb-store', { hasText: 'kv' }).click();
  await expect(storageRows().filter({ hasText: 'app/nested' })).toHaveCount(1);
  await expect(storageRows().filter({ hasText: 'app/top' })).toHaveCount(0);
  const crumb = panelPage.locator('.dt-storage-crumb');
  await expect(crumb.locator('.dt-storage-origin-name')).toHaveText(APP);
  await expect(crumb.locator('.dt-storage-partition-chip')).toHaveText('partitioned');

  // The page's own, under the same names.
  await panelPage.getByRole('button', { name: 'Back to databases' }).click();
  await databases.nth(0).locator('.dt-storage-idb-store', { hasText: 'kv' }).click();
  await expect(storageRows().filter({ hasText: 'app/top' })).toHaveCount(1);
  await expect(storageRows().filter({ hasText: 'app/nested' })).toHaveCount(0);
  await expect(crumb.locator('.dt-storage-partition-chip')).toHaveCount(0);
  await panelPage.getByRole('button', { name: 'Back to databases' }).click();
});

test('with the debugger attached, Cache Storage lists every store’s cache and opens an embedded store’s own', async () => {
  await openSection('Cache Storage');

  await expect(scopeTrigger()).toContainText('All origins');
  const caches = panelPage.locator('.dt-storage-cache-row');
  await expect(caches.locator('.dt-storage-cache-open')).toHaveText(Array(4).fill('oh-frame-cache'));
  await expect(caches.locator('.dt-storage-origin-name')).toHaveText([APP, AUTH, OTHER, APP]);
  await expect(caches.nth(3).locator('.dt-storage-partition-chip')).toHaveText('partitioned');

  // The page's own store first: the entry its own frame wrote.
  await caches.nth(0).locator('.dt-storage-cache-open').click();
  await expect(storageRows().filter({ hasText: 'who=app%2Ftop' })).toHaveCount(1);
  await expect(storageRows().filter({ hasText: 'who=app%2Fnested' })).toHaveCount(0);
  await panelPage.getByRole('button', { name: 'Back to caches' }).click();

  // The page's origin again, inside the other site's frame — its own cache.
  await caches.nth(3).locator('.dt-storage-cache-open').click();
  await expect(storageRows().filter({ hasText: 'who=app%2Fnested' })).toHaveCount(1);
  await expect(storageRows().filter({ hasText: 'who=app%2Ftop' })).toHaveCount(0);
  await expect(panelPage.locator('.dt-storage-crumb .dt-storage-partition-chip')).toHaveText('partitioned');

  // Unticked in the menu, the opened cache's store leaves the list and its view closes.
  await scopeTrigger().click();
  await storeCheckbox(APP, 1).setChecked(false);
  await scopeTrigger().click();
  await expect(panelPage.locator('.dt-storage-crumb')).toHaveCount(0);
  await expect(caches.locator('.dt-storage-origin-name')).toHaveText([APP, AUTH, OTHER]);
  await scopeTrigger().click();
  await panelPage.locator('.dt-scope-menu').getByLabel('All origins').setChecked(true);
  await scopeTrigger().click();
  await expect(caches).toHaveCount(4);
});

test('Usage lists every store under one total, each row saying what its own store uses', async () => {
  // The page's own store is made far larger than the one its origin holds in the nested frame.
  await frameAt(`${APP}${FRAME_PATH}?mark=top`).evaluate(async () => {
    const cache = await caches.open('oh-frame-cache');
    await cache.put(new Request('/storage/frame-asset?who=padding'), new Response('x'.repeat(300_000)));
  });
  await openSection('Usage');

  await expect(scopeTrigger()).toContainText('All origins');
  const rows = panelPage.locator('.dt-storage-quota-store-row');
  await expect(rows.locator('.dt-storage-origin-name')).toHaveText([APP, AUTH, OTHER, APP]);
  await expect(rows.nth(0).locator('.dt-storage-partition-chip')).toHaveCount(0);
  await expect(rows.nth(2).locator('.dt-storage-partition-chip')).toHaveText('partitioned');
  await expect(rows.nth(3).locator('.dt-storage-partition-chip')).toHaveText('partitioned');
  await expect(panelPage.locator('.dt-storage-quota-total')).toContainText('by 4 origins');

  // One origin, two stores, two figures: the page's holds the padding, the nested frame's does not.
  // (The browser takes a moment to count a write; usage is re-read every ten seconds.)
  await expect(async () => {
    await panelPage.getByRole('button', { name: 'Refresh storage' }).click();
    await expect(rows.nth(0).locator('.dt-storage-quota-row-size')).toHaveText(/^3\d\d kB$/, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await expect(rows.nth(3).locator('.dt-storage-quota-row-size')).toHaveText(/^\d+(\.\d)? kB$/);
  await expect(rows.nth(3).locator('.dt-storage-quota-row-size')).not.toHaveText(/^3\d\d kB$/);

  // The page's row is open on its own breakdown, with the simulation the debugger gives it.
  await expect(rows.nth(0)).toHaveAttribute('aria-expanded', 'true');
  for (const closed of [1, 2, 3]) await expect(rows.nth(closed)).toHaveAttribute('aria-expanded', 'false');
  const details = panelPage.locator('.dt-storage-quota-store-detail');
  await expect(details).toHaveCount(1);
  await expect(details.locator('.dt-storage-quota-row-label', { hasText: 'Cache Storage' })).toHaveCount(1);
  await expect(details.getByLabel('Simulate custom quota')).toBeVisible();

  // An embedded store opens in place: no breakdown, no simulation, and the page's row stays open.
  await rows.nth(3).click();
  await expect(details).toHaveCount(2);
  await expect(details.nth(1)).toContainText(
    'The browser gives no breakdown and no simulated quota for partitioned storage.',
  );
  await expect(details.nth(1).getByLabel('Simulate custom quota')).toHaveCount(0);
  await rows.nth(3).click();
  await expect(details).toHaveCount(1);

  await scopeTrigger().click();
  const counts = panelPage.locator('.dt-scope-menu .dt-scope-menu-count');
  await expect(counts).toHaveCount(4);
  await expect(counts.first()).toHaveText(/^3\d\d kB$/);
  await scopeTrigger().click();
});

test('Search finds one key in four stores, each result saying its store; a jump lands on its own store’s row', async () => {
  const results = await searchStorage('oh_frame_token');
  await expect(results).toHaveCount(4);
  await expect(results.locator('.dt-search-group-file')).toHaveText(Array(4).fill('Local storage'));
  await expect(results.locator('.dt-search-group-origin')).toHaveText([APP, AUTH, OTHER, APP]);
  // The page's own store is not marked; the two under the other site are.
  await expect(results.nth(0).locator('.dt-storage-partition-chip')).toHaveCount(0);
  await expect(results.nth(1).locator('.dt-storage-partition-chip')).toHaveCount(0);
  await expect(results.nth(2).locator('.dt-storage-partition-chip')).toHaveText('partitioned');
  await expect(results.nth(3).locator('.dt-storage-partition-chip')).toHaveText('partitioned');
  // The nested store's token was rotated by the edit leg; the page's own was not.
  await expect(results.nth(3).locator('.dt-search-match-text')).toHaveText('oh_frame_token: rotated');
  await expect(results.nth(0).locator('.dt-search-match-text')).toHaveText('oh_frame_token: app/top-token');

  // The nested store's result: its own row is the open document, not the page's of the same key.
  await results.nth(3).locator('.dt-search-match').click();
  await expect(toolWindowTab('storage')).toHaveAttribute('aria-selected', 'true');
  await expect(storageRows()).toHaveCount(8);
  await expect(row('oh_frame_token', APP, 1)).toHaveClass(/dt-storage-row--active/);
  await expect(row('oh_frame_token', APP, 1).locator('.dt-storage-value')).toContainText('rotated');
  await expect(row('oh_frame_token', APP, 0)).not.toHaveClass(/dt-storage-row--active/);

  // The results are still there: the other site's, then the page's own of the same key.
  await showToolWindow('search');
  await results.nth(2).locator('.dt-search-match').click();
  await expect(row('oh_frame_token', OTHER)).toHaveClass(/dt-storage-row--active/);
  await showToolWindow('search');
  await results.nth(0).locator('.dt-search-match').click();
  await expect(row('oh_frame_token', APP, 0)).toHaveClass(/dt-storage-row--active/);
  await expect(row('oh_frame_token', APP, 1)).not.toHaveClass(/dt-storage-row--active/);
  await expect(scopeTrigger()).toContainText('All origins');
});

test('a record’s result opens the object store of its own store, and its editor tab reveals back into it', async () => {
  // The nested frame's record alone says who it is.
  const results = await searchStorage('app/nested');
  const record = results.filter({ has: panelPage.locator('.dt-search-group-file', { hasText: 'oh-frame-db › kv' }) });
  await expect(record).toHaveCount(1);
  await expect(record.locator('.dt-search-group-origin')).toHaveText(APP);
  await expect(record.locator('.dt-storage-partition-chip')).toHaveText('partitioned');

  await record.locator('.dt-search-match').click();
  await expect(toolWindowTab('storage')).toHaveAttribute('aria-selected', 'true');
  const crumb = panelPage.locator('.dt-storage-crumb');
  await expect(crumb.locator('.dt-storage-origin-name')).toHaveText(APP);
  await expect(crumb.locator('.dt-storage-partition-chip')).toHaveText('partitioned');
  await expect(storageRows().filter({ hasText: 'app/nested' })).toHaveClass(/dt-storage-row--active/);
  await expect(storageRows().filter({ hasText: 'app/top' })).toHaveCount(0);

  // Narrowed to the page alone, the opened object store's store leaves the list and its view closes…
  await listAllOrigins(false);
  await expect(crumb).toHaveCount(0);
  await expect(panelPage.locator('.dt-storage-idb-db')).toHaveCount(1);

  // …and the record's own editor tab brings it back: its store, not the page's of the same names.
  await panelPage.locator('.dt-storagedoc-reveal').locator('visible=true').click();
  await expect(scopeTrigger()).toContainText('Origins');
  await expect(listedCount()).toHaveText('2');
  await expect(crumb.locator('.dt-storage-partition-chip')).toHaveText('partitioned');
  await expect(storageRows().filter({ hasText: 'app/nested' })).toHaveClass(/dt-storage-row--active/);

  await panelPage.getByRole('button', { name: 'Back to databases' }).click();
  await listAllOrigins(true);
  await expect(panelPage.locator('.dt-storage-idb-db')).toHaveCount(4);
});

test('an open document outlives its frame: after a reload its row is still lit, and the same tab reads the new frame', async () => {
  await openSection('Local storage');
  // The nested store's token is the open document (its tab is from the search leg).
  await row('oh_frame_token', APP, 1).click();
  await expect(row('oh_frame_token', APP, 1)).toHaveClass(/dt-storage-row--active/);
  const tabs = panelPage.locator('.dt-editor-tab');
  const openTabs = await tabs.count();
  const frameBefore = await browserFrameId(NESTED_URL);
  expect(frameBefore).not.toBeNull();

  // Every frame of the page is made again; each seeds its store anew.
  await sitePage.reload();
  await expect(async () => {
    expect(sitePage.frames()).toHaveLength(5);
    for (const frame of sitePage.frames()) {
      await frame.evaluate(() => (window as unknown as { ohFrame: Promise<unknown> }).ohFrame);
    }
  }).toPass({ timeout: 10_000 });
  const frameAfter = await browserFrameId(NESTED_URL);
  expect(frameAfter).not.toBeNull();
  expect(frameAfter).not.toBe(frameBefore);

  // The row of the open document is the nested store's still — and only it.
  await expect(async () => {
    await panelPage.getByRole('button', { name: 'Refresh storage' }).click();
    await expect(row('oh_frame_token', APP, 1).locator('.dt-storage-value')).toContainText('app/nested-token', {
      timeout: 1_000,
    });
  }).toPass({ timeout: 15_000 });
  await expect(storageRows()).toHaveCount(8);
  await expect(row('oh_frame_token', APP, 1)).toHaveClass(/dt-storage-row--active/);
  await expect(row('oh_frame_token', APP, 0)).not.toHaveClass(/dt-storage-row--active/);

  // A document left behind another tab is its store's too. Pressed from its row, the other site's
  // entry is shown — the document does not go on waiting for an answer it was given…
  await row('oh_frame_token', OTHER).click();
  await expect(tabs).toHaveCount(openTabs);
  await expect(shownDocument()).toContainText('127-token');
  // …and the nested store's record (its tab is from the record leg), shown by its tab alone, is
  // read through the frame that store has now.
  await panelPage.locator(`.dt-editor-tab[title^="${APP} › oh-frame-db › kv › "]`).click();
  await expect(shownDocument()).toContainText('app/nested');

  // Opened again from its row: the same tab, now reading through the new frame — what it shows
  // follows a write to that frame's store.
  await row('oh_frame_token', APP, 1).click();
  await expect(tabs).toHaveCount(openTabs);
  const editor = panelPage.locator('.dt-storagedoc').locator('visible=true').first();
  await expect(editor).toContainText('app/nested-token');
  await row('oh_frame_token', APP, 1).dblclick();
  const value = panelPage.getByLabel('Entry value');
  await value.fill('after-reload');
  await value.press('Enter');
  await expect.poll(() => localItem(frameAt(NESTED_URL), 'oh_frame_token')).toBe('after-reload');
  await expect(editor).toContainText('after-reload');
  expect(await localItem(frameAt(`${APP}${FRAME_PATH}?mark=top`), 'oh_frame_token')).toBe('app/top-token');
});

test('a document whose store leaves the page says so, never shows another site’s entry of its name, and reads again once the page is back', async () => {
  await openSection('Local storage');
  // The page's own token: its store is read through the main frame, whose id outlives a navigation.
  await row('oh_frame_token', APP, 0).click();
  const doc = shownDocument();
  await expect(doc).toContainText('app/top-token');
  const key = doc.getByLabel('Entry key');
  const save = doc.getByRole('button', { name: 'Save' });
  await key.fill('oh_frame_token_typed');
  await expect(save).toBeEnabled();

  // The tab goes to the other site, whose own store holds a token of the same name.
  await sitePage.goto(`${OTHER}${FRAME_PATH}?mark=away`);
  await sitePage.evaluate(() => (window as unknown as { ohFrame: Promise<unknown> }).ohFrame);
  expect(await localItem(sitePage.mainFrame(), 'oh_frame_token')).toBe('127/away-token');

  const away = doc.locator('.dt-storagedoc-note', { hasText: `${APP} can’t be read on this page right now` });
  await expect(away).toBeVisible({ timeout: 10_000 });
  await expect(doc).toContainText('app/top-token');
  await expect(doc).not.toContainText('127/away-token');
  await expect(doc).not.toContainText('Entry no longer available');
  await expect(key).toHaveValue('oh_frame_token_typed');
  await expect(save).toBeDisabled();

  // A write that names the page's store is refused by the frame, which holds the other site's now.
  const awayTab = await workbench.tabIdForUrl(`${OTHER}${FRAME_PATH}?mark=away`);
  const stray = { tabId: awayTab, frameId: 0, area: 'local', key: 'oh_frame_token', value: 'stray' };
  expect(await workbench.rpc('setDomStorageItem', { ...stray, origin: APP })).toEqual({ ok: false });
  expect(await localItem(sitePage.mainFrame(), 'oh_frame_token')).toBe('127/away-token');

  // Back on the page: the document reads its store again by itself, the typing still there.
  await sitePage.goto(PAGE_URL);
  await expect(async () => {
    expect(sitePage.frames()).toHaveLength(5);
    for (const frame of sitePage.frames()) {
      await frame.evaluate(() => (window as unknown as { ohFrame: Promise<unknown> }).ohFrame);
    }
  }).toPass({ timeout: 10_000 });
  await expect(away).toHaveCount(0, { timeout: 15_000 });
  await expect(doc).toContainText('app/top-token');
  await expect(key).toHaveValue('oh_frame_token_typed');
  await expect(save).toBeEnabled();
  await key.fill('oh_frame_token');
  await expect(save).toBeDisabled();

  // The Storage window lists the page's stores again before the next leg reads it.
  await expect(async () => {
    await panelPage.getByRole('button', { name: 'Refresh storage' }).click();
    await expect(storageRows()).toHaveCount(8, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
});

test('a list never shows another site’s entries under the page’s origin, a call for the page’s store changes nothing there, and the stores are listed again by themselves', async () => {
  await openSection('Local storage');
  await expect(row('oh_frame_token', APP, 0).locator('.dt-storage-value')).toContainText('app/top-token');

  // The tab goes to the other site: the page's frame keeps its id and holds that site's store now.
  await sitePage.goto(`${OTHER}${FRAME_PATH}?mark=away`);
  await sitePage.evaluate(() => (window as unknown as { ohFrame: Promise<unknown> }).ohFrame);
  expect(await localItem(sitePage.mainFrame(), 'oh_frame_token')).toBe('127/away-token');

  // For longer than the list takes to read again, no row of the page's origin holds the other site's token.
  const strayRows = storageRows()
    .filter({ has: panelPage.locator(`.dt-storage-origin[title="${APP}"]`) })
    .filter({ hasText: '127/away-token' });
  const watchedUntil = Date.now() + 3_000;
  while (Date.now() < watchedUntil) {
    expect(await strayRows.count()).toBe(0);
    await panelPage.waitForTimeout(100);
  }
  // The list is the other site's own by now — its one store, asked for without the listing's own wait.
  await expect(storageRows()).toHaveCount(2);
  await expect(panelPage.locator('.dt-storage-value', { hasText: '127/away-token' })).toBeVisible();

  // A call that names the page's store gets nothing from the frame and changes nothing in it.
  const awayTab = await workbench.tabIdForUrl(`${OTHER}${FRAME_PATH}?mark=away`);
  const through = { tabId: awayTab, frameId: 0, area: 'local', origin: APP };
  expect(await workbench.rpc('getDomStorageEntries', through)).toEqual({ entries: null });
  expect(await workbench.rpc('removeDomStorageItem', { ...through, key: 'oh_frame_token' })).toEqual({ ok: false });
  expect(await workbench.rpc('clearDomStorage', through)).toEqual({ ok: false });
  expect(await workbench.rpc('clearSiteData', { ...through, types: ['localStorage'] })).toEqual({ ok: false });
  expect(await workbench.rpc('listIndexedDbDatabases', through)).toEqual({ databases: null });
  expect(await workbench.rpc('getStorageQuota', through)).toEqual({ quota: null });
  expect(await localItem(sitePage.mainFrame(), 'oh_frame_token')).toBe('127/away-token');

  // Back on the page: its four stores are listed again with no Refresh pressed.
  await sitePage.goto(PAGE_URL);
  await expect(async () => {
    expect(sitePage.frames()).toHaveLength(5);
    for (const frame of sitePage.frames()) {
      await frame.evaluate(() => (window as unknown as { ohFrame: Promise<unknown> }).ohFrame);
    }
  }).toPass({ timeout: 10_000 });
  await expect(storageRows()).toHaveCount(8, { timeout: 8_000 });
  await expect(row('oh_frame_token', APP, 0).locator('.dt-storage-value')).toContainText('app/top-token');
});

test('the origins choice stays while Search is shown, a jump’s store joins it, and pills of one key say their stores', async () => {
  await openSection('Local storage');
  await listAllOrigins(false);
  await expect(scopeTrigger()).toContainText(APP);
  await expect(storageRows()).toHaveCount(2);

  // Search takes the Storage window's place in the dock; shown again, the window lists what it listed.
  await showToolWindow('search');
  await expect(toolWindowTab('storage')).toHaveAttribute('aria-selected', 'false');
  await expect(storageRows().first()).toBeHidden();
  await showToolWindow('storage');
  await expect(scopeTrigger()).toContainText(APP);
  await expect(storageRows()).toHaveCount(2);

  // A jump from Search names its store, which joins the page's.
  const results = await searchStorage('oh_frame_token');
  await expect(results).toHaveCount(4);
  await results.nth(1).locator('.dt-search-match').click();
  await expect(toolWindowTab('storage')).toHaveAttribute('aria-selected', 'true');
  await expect(scopeTrigger()).toContainText('Origins');
  await expect(listedCount()).toHaveText('2');
  await expect(storageRows()).toHaveCount(4);
  await expect(row('oh_frame_token', AUTH)).toHaveClass(/dt-storage-row--active/);

  // Four stores' documents of the one key are open by now (three from the search leg): each pill
  // says its store, and a document alone in its name says none.
  const pills = panelPage.locator('.dt-editor-tab');
  const tokenPills = pills.filter({ hasText: 'oh_frame_token' });
  await expect(tokenPills.locator('.dt-editor-tab-store')).toHaveText([
    `${new URL(APP).host}partitioned`,
    `${new URL(OTHER).host}partitioned`,
    new URL(APP).host,
    new URL(AUTH).host,
  ]);
  await expect(pills.filter({ hasNotText: 'oh_frame_token' }).locator('.dt-editor-tab-store')).toHaveCount(0);
  await expect(tokenPills.last()).toHaveAttribute('title', `${AUTH} › localStorage › oh_frame_token`);

  await listAllOrigins(true);
  await expect(storageRows()).toHaveCount(8);
});

test('in a narrow pane a hovered row’s actions leave the "partitioned" mark readable', async () => {
  await openSection('Local storage');
  // The window is never resized: the panel page alone is laid out narrow — wide enough for the
  // grid's own columns, narrow enough that the Origin column is at its least.
  const cdp = await context.newCDPSession(panelPage);
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 900,
    height: 720,
    deviceScaleFactor: 0,
    mobile: false,
  });
  try {
    const nested = row('oh_frame_token', APP, 1);
    const name = nested.locator('.dt-storage-origin-name');
    // The origin no longer fits its column: the name is cut and the mark sits at the cell's end.
    await expect.poll(() => name.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);

    await nested.hover();
    const lane = nested.locator('.dt-storage-row-actions');
    await expect(lane).toBeVisible();
    const mark = await nested.locator('.dt-storage-partition-chip').boundingBox();
    const actions = await lane.boundingBox();
    expect(mark).not.toBeNull();
    expect(actions).not.toBeNull();
    expect((mark?.x ?? 0) + (mark?.width ?? 0)).toBeLessThanOrEqual(actions?.x ?? 0);
  } finally {
    await cdp.send('Emulation.clearDeviceMetricsOverride');
    await cdp.detach();
  }
});

test('Clear everything empties the one embedded store listed, in its own frame, and no other', async () => {
  await openSection('Usage');
  const top = frameAt(`${APP}${FRAME_PATH}?mark=top`);
  const nested = frameAt(NESTED_URL);
  const other = frameAt(`${OTHER}${FRAME_PATH}`);
  const held = (frame: Frame) =>
    frame.evaluate(async () => ({
      token: localStorage.getItem('oh_frame_token') !== null,
      session: sessionStorage.getItem('oh_frame_session') !== null,
      databases: (await indexedDB.databases()).length,
      caches: (await caches.keys()).length,
    }));
  const FULL = { token: true, session: true, databases: 1, caches: 1 };
  expect(await held(nested)).toEqual(FULL);

  // The nested frame's store alone: the page's origin, kept apart by the browser.
  await scopeTrigger().click();
  await panelPage.locator('.dt-scope-menu').getByLabel('All origins').setChecked(false);
  await storeCheckbox(APP, 1).setChecked(true);
  await storeCheckbox(APP, 0).setChecked(false);
  await scopeTrigger().click();
  await expect(scopeTrigger()).toContainText(APP);
  await expect(panelPage.locator('.dt-storage-scope-bar .dt-storage-partition-chip')).toHaveText('partitioned');
  // One store listed is that store's own card — no list to read past.
  await expect(panelPage.locator('.dt-storage-quota-store-row')).toHaveCount(0);

  await clearAndConfirm('Clear everything');
  await expect(panelPage.locator('.dt-storage-quota-clear-done')).toHaveText('✓ cleared');

  expect(await held(nested)).toEqual({ token: false, session: false, databases: 0, caches: 0 });
  // Same origin, the page's own store — untouched; so is the other site's frame the nested one sits in.
  expect(await held(top)).toEqual(FULL);
  expect(await held(other)).toEqual(FULL);
  expect(await localItem(frameAt(`${AUTH}${FRAME_PATH}`), 'oh_frame_token')).toBe('auth-token');

  await scopeTrigger().click();
  await panelPage.locator('.dt-scope-menu').getByLabel('All origins').setChecked(true);
  await scopeTrigger().click();
  await expect(panelPage.locator('.dt-storage-quota-store-row')).toHaveCount(4);
});

test('Cookies lists a cookie kept under the page’s site beside the unpartitioned one of its name', async () => {
  const site = await seedTwinCookies();
  expect(site).not.toBe('');
  expect(await twinCookies(OTHER_HOST)).toEqual(
    expect.arrayContaining([
      { value: 'plain', site: null },
      { value: 'kept', site },
    ]),
  );

  await openSection('Cookies');
  await expect(twinRows(OTHER_HOST)).toHaveCount(2);
  await expect(twinRows(OTHER_HOST).filter({ hasText: 'plain' })).toHaveCount(1);
  await expect(twinRows(OTHER_HOST).filter({ hasText: 'kept' })).toHaveCount(1);
  // One of the two names the site the browser keeps it under, in a column of its own.
  await expect(partitionCell(twinRows(OTHER_HOST).filter({ hasText: 'kept' }))).toHaveText(site);
  await expect(partitionCell(twinRows(OTHER_HOST).filter({ hasText: 'kept' }))).toHaveAttribute(
    'title',
    `Partitioned under ${site}`,
  );
  await expect(partitionCell(twinRows(OTHER_HOST).filter({ hasText: 'plain' }))).toHaveText('');
  // The Domain · Path cell holds its text alone.
  await expect(twinRows(OTHER_HOST).filter({ hasText: 'kept' }).locator('.dt-storage-cookie-scope')).toHaveText(
    OTHER_HOST,
  );
  await expect(twinRows(APP_HOST)).toHaveCount(1);

  // The column's (i) says what a partition is, on the grid's own example.
  const head = panelPage.getByRole('columnheader', { name: /Partition/ });
  await head.hover();
  await head.locator('.dt-col-info-trigger').click();
  const card = panelPage.locator('.oh-info-popover').locator('visible=true');
  await expect(card.locator('.dt-col-eg-hl')).toHaveText('Partitioned');
  await expect(card).toContainText('The top-level site this cookie is kept under');
  await panelPage.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
});

test('Clear everything on the other site’s store empties its cookies, the partitioned one too', async () => {
  await seedTwinCookies();
  expect(await twinCookies(OTHER_HOST)).toHaveLength(2);

  await openSection('Usage');
  await scopeTrigger().click();
  await panelPage.locator('.dt-scope-menu').getByLabel('All origins').setChecked(false);
  await storeCheckbox(OTHER).setChecked(true);
  await storeCheckbox(APP, 0).setChecked(false);
  await scopeTrigger().click();
  await expect(scopeTrigger()).toContainText(OTHER);

  await clearAndConfirm('Clear everything');
  await expect(panelPage.locator('.dt-storage-quota-clear-done')).toHaveText('✓ cleared');

  expect(await twinCookies(OTHER_HOST)).toEqual([]);
  // The page's own host was not the one cleared.
  expect(await twinCookies(APP_HOST)).toEqual([{ value: 'page', site: null }]);

  await openSection('Cookies');
  await expect(twinRows(OTHER_HOST)).toHaveCount(0);
  await expect(twinRows(APP_HOST)).toHaveCount(1);

  await openSection('Usage');
  await scopeTrigger().click();
  await panelPage.locator('.dt-scope-menu').getByLabel('All origins').setChecked(true);
  await scopeTrigger().click();
});

test('a partitioned cookie’s own Delete removes that cookie alone, the unpartitioned one of its name stays', async () => {
  await seedTwinCookies();
  expect(await twinCookies(OTHER_HOST)).toHaveLength(2);

  await openSection('Cookies');
  const kept = twinRows(OTHER_HOST).filter({ hasText: 'kept' });
  await expect(kept).toHaveCount(1);
  await pressRowAction(kept, kept.getByRole('button', { name: `Delete cookie ${TWIN}` }));
  // The bin asks first, in a popover of its own; the press alone removed nothing.
  const ask = panelPage.locator('.dt-cookie-delete-confirm:visible');
  await expect(ask).toContainText(`Delete cookie “${TWIN}”?`);
  expect(await twinCookies(OTHER_HOST)).toHaveLength(2);
  // A press inside the question takes the hover and the focus off the row: the bin it hangs from stays.
  await ask.getByText(`Delete cookie “${TWIN}”?`).click();
  await expect(kept.getByRole('button', { name: `Delete cookie ${TWIN}` })).toBeVisible();
  await ask.getByRole('button', { name: 'Delete' }).click();

  await expect(twinRows(OTHER_HOST)).toHaveCount(1);
  expect(await twinCookies(OTHER_HOST)).toEqual([{ value: 'plain', site: null }]);
  await expect(twinRows(OTHER_HOST).filter({ hasText: 'plain' })).toHaveCount(1);
  expect(await twinCookies(APP_HOST)).toEqual([{ value: 'page', site: null }]);
});

test('an edit from a partitioned cookie’s row writes that cookie alone, under the key it had', async () => {
  const site = await seedTwinCookies();
  expect(await twinCookies(OTHER_HOST)).toHaveLength(2);

  await openSection('Cookies');
  const kept = twinRows(OTHER_HOST).filter({ hasText: 'kept' });
  await expect(kept).toHaveCount(1);
  await kept.hover();
  await kept.getByRole('button', { name: `Edit cookie ${TWIN}` }).click();
  const form = panelPage.locator('.dt-cookie-edit-popover');
  await retypeCookieField(form, 'Value', 'kept-by-row');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toHaveCount(0);

  // Two of the name still — a write under another key would leave a third.
  await expect
    .poll(() => twinCookies(OTHER_HOST))
    .toEqual(
      expect.arrayContaining([
        { value: 'plain', site: null },
        { value: 'kept-by-row', site },
      ]),
    );
  expect(await twinCookies(OTHER_HOST)).toHaveLength(2);
  expect(await twinCookies(APP_HOST)).toEqual([{ value: 'page', site: null }]);
  await expect(twinRows(OTHER_HOST).filter({ hasText: 'kept-by-row' })).toHaveCount(1);
  await expect(twinRows(OTHER_HOST).filter({ hasText: 'plain' })).toHaveCount(1);
});

test('a partitioned cookie’s editor tab writes it alone and stays the one tab; a rename moves that cookie alone', async () => {
  const site = await seedTwinCookies();
  expect(await twinCookies(OTHER_HOST)).toHaveLength(2);

  await openSection('Cookies');
  const kept = twinRows(OTHER_HOST).filter({ hasText: 'kept' });
  const plain = twinRows(OTHER_HOST).filter({ hasText: 'plain' });
  await kept.locator('.dt-storage-key').click();
  await expect(kept).toHaveClass(/dt-storage-row--active/);
  await expect(plain).not.toHaveClass(/dt-storage-row--active/);
  const tabs = panelPage.locator('.dt-editor-tab');
  const openTabs = await tabs.count();
  await expect(shownDocument().locator('.dt-storagedoc-crumb-key')).toHaveText(TWIN);

  // A new value, saved from the tab: the same cookie, the same tab.
  const save = shownDocument().locator('.dt-storagedoc-save');
  await retypeCookieField(shownDocument(), 'Value', 'kept-by-tab');
  await expect(save).toBeEnabled();
  await save.click();
  await expect
    .poll(() => twinCookies(OTHER_HOST))
    .toEqual(
      expect.arrayContaining([
        { value: 'plain', site: null },
        { value: 'kept-by-tab', site },
      ]),
    );
  expect(await twinCookies(OTHER_HOST)).toHaveLength(2);
  await expect(save).toBeDisabled();
  await expect(tabs).toHaveCount(openTabs);
  await expect(kept).toHaveClass(/dt-storage-row--active/);

  // A new name: that cookie alone moves, still kept under the page's site, and the tab follows it.
  await retypeCookieField(shownDocument(), 'Name', MOVED);
  await expect(save).toBeEnabled();
  await save.click();
  await expect.poll(() => twinCookies(OTHER_HOST, MOVED)).toEqual([{ value: 'kept-by-tab', site }]);
  await expect.poll(() => twinCookies(OTHER_HOST)).toEqual([{ value: 'plain', site: null }]);
  expect(await twinCookies(APP_HOST)).toEqual([{ value: 'page', site: null }]);
  await expect(tabs).toHaveCount(openTabs);
  await expect(shownDocument().locator('.dt-storagedoc-crumb-key')).toHaveText(MOVED);
  await expect(twinRows(OTHER_HOST, MOVED)).toHaveClass(/dt-storage-row--active/);
  await expect(partitionCell(twinRows(OTHER_HOST, MOVED))).toHaveText(site);
  await expect(twinRows(OTHER_HOST)).toHaveCount(1);
  await expect(plain).not.toHaveClass(/dt-storage-row--active/);
});

test('a request’s Cookies tab shows the sent cookie kept under the page’s site as such', async () => {
  // The panel says "3rd-party" once it has seen the page's own document: load it under the panel.
  await sitePage.reload();
  await expect(async () => {
    expect(sitePage.frames()).toHaveLength(5);
    for (const frame of sitePage.frames()) {
      await frame.evaluate(() => (window as unknown as { ohFrame: Promise<unknown> }).ohFrame);
    }
  }).toPass({ timeout: 10_000 });
  const site = await seedTwinCookies();
  // The page reads the other site: the browser sends both cookies of the name.
  const answer = JSON.parse(await readOtherSite('/storage/site-cookies', 'twin')) as { cookie: string };
  expect(answer.cookie).toContain(`${TWIN}=plain`);
  expect(answer.cookie).toContain(`${TWIN}=kept`);

  const sent = await requestCookieRows('twin', 'request', TWIN);
  await expect(sent).toHaveCount(2);
  // Both carry the jar's facts, not a bare name and value.
  await expect(sent.locator('.dt-cookie-scope')).toHaveText([`${OTHER_HOST} /`, `${OTHER_HOST} /`]);
  const valued = (value: string): Locator =>
    sent.filter({ has: panelPage.locator('.dt-cookie-value-text', { hasText: new RegExp(`^${value}$`) }) });
  await expect(valued('kept').locator('.dt-cookie-chip', { hasText: 'partitioned' })).toHaveAttribute(
    'title',
    `Isolated to top-level site: ${site}`,
  );
  await expect(valued('plain')).toHaveCount(1);
  await expect(valued('plain').locator('.dt-cookie-chip', { hasText: 'partitioned' })).toHaveCount(0);

  // The name keeps its room: the chips beside it shorten instead, each still drawn inside the cell
  // and answering a hover.
  const nameCell = valued('kept').locator('.dt-cookie-name');
  expect(await nameCell.locator('.dt-cookie-name-text').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  const cellBox = await nameCell.boundingBox();
  const chips = await nameCell.locator('.dt-cookie-chip').all();
  expect(chips).toHaveLength(2);
  for (const chip of chips) {
    const box = await chip.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual((cellBox?.x ?? 0) + (cellBox?.width ?? 0) + 1);
  }
  const thirdParty = nameCell.locator('.dt-cookie-chip', { hasText: '3rd-party' });
  await expect(thirdParty).toHaveAttribute('title', '3rd-party');
  // The chip has a colour of its own in each theme — never the plain text colour.
  await panelPage.emulateMedia({ colorScheme: 'light' });
  await expect(thirdParty).toHaveCSS('color', 'rgb(133, 91, 0)');
  await panelPage.emulateMedia({ colorScheme: 'dark' });
  await expect(thirdParty).toHaveCSS('color', 'rgb(227, 179, 65)');
  await panelPage.emulateMedia({ colorScheme: null });
});

test('a Set-Cookie row whose name the jar holds both ways keeps its Edit, which writes the cookie its line names', async () => {
  const site = await seedTwinCookies(LINE);
  await readOtherSite('/api/set-cookie', 'line');
  expect(await twinCookies(OTHER_HOST, LINE)).toHaveLength(2);

  const set = await requestCookieRows('line', 'response', LINE);
  await expect(set).toHaveCount(1);
  await set.hover();
  await set.getByRole('button', { name: 'Edit cookie', exact: true }).click();
  const form = panelPage.locator('.dt-cookie-edit-popover');
  await retypeCookieField(form, 'Value', 'by-line');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toHaveCount(0);

  // The line says no `Partitioned`: the unpartitioned cookie is the one written.
  await expect
    .poll(() => twinCookies(OTHER_HOST, LINE))
    .toEqual(
      expect.arrayContaining([
        { value: 'by-line', site: null },
        { value: 'kept', site },
      ]),
    );
  expect(await twinCookies(OTHER_HOST, LINE)).toHaveLength(2);
});

test('a grid’s dividers drag — the dragged one follows the pointer, and the widths outlive a section switch', async () => {
  await seedTwinCookies();
  await showToolWindow('storage');
  await openSection('Cookies');
  await expect(twinRows(OTHER_HOST)).toHaveCount(2);

  // The Storage grid's own grips — the Network table above has a Name column too.
  const grip = (column: string): Locator =>
    panelPage.locator('.dt-storage-grid-header').getByRole('button', { name: `Resize ${column} column` });
  /** A column's header cell: where it starts and how wide it is. */
  const cell = async (column: string): Promise<{ x: number; width: number }> => {
    const box = await grip(column).locator('xpath=..').boundingBox();
    if (!box) throw new Error(`no header cell for ${column}`);
    return { x: box.x, width: box.width };
  };
  const drag = async (column: string, dx: number): Promise<void> => {
    const box = await grip(column).boundingBox();
    if (!box) throw new Error(`no grip for ${column}`);
    const y = box.y + box.height / 2;
    await panelPage.mouse.move(box.x + box.width / 2, y);
    await panelPage.mouse.down();
    await panelPage.mouse.move(box.x + box.width / 2 + dx, y, { steps: 4 });
    await panelPage.mouse.up();
  };
  const near = (actual: number, expected: number): void => expect(Math.abs(actual - expected)).toBeLessThanOrEqual(2);

  // The column that takes the spare room has no grip of its own.
  await expect(grip('Value')).toHaveCount(0);
  const valueWidth = async (): Promise<number> => {
    const box = await panelPage
      .locator('.dt-storage-grid-header')
      .getByRole('columnheader', { name: /Value/ })
      .boundingBox();
    if (!box) throw new Error('no Value header cell');
    return box.width;
  };

  // Before the Value column: the divider AFTER Name is the one dragged.
  const name = await cell('Name');
  await drag('Name', -30);
  const shorter = await cell('Name');
  near(shorter.width, name.width - 30);
  near(shorter.x, name.x);

  // After the Value column: the divider BEFORE Domain · Path is the one dragged, and it follows the pointer.
  const scope = await cell('Domain · Path');
  await drag('Domain · Path', -25);
  const wider = await cell('Domain · Path');
  near(wider.width, scope.width + 25);
  near(wider.x, scope.x - 25);
  // The kept cookie's domain is whole.
  const domain = twinRows(OTHER_HOST).filter({ hasText: 'kept' }).locator('.dt-storage-cookie-scope');
  expect(await domain.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

  // Another section shown and back: the columns are as they were left.
  await openSection('Local storage');
  await expect(grip('Origin')).toBeVisible();
  const origin = await cell('Origin');
  await drag('Origin', -30);
  near((await cell('Origin')).width, origin.width + 30);
  await grip('Origin').dblclick();
  near((await cell('Origin')).width, origin.width);
  await openSection('Cookies');
  near((await cell('Domain · Path')).width, scope.width + 25);
  near((await cell('Name')).width, name.width - 30);

  // A column grows only as far as the Value column can give: dragged far past, it stops there
  // and the columns beside it keep their place.
  const room = (await valueWidth()) - 60;
  const partition = await cell('Partition');
  await drag('Domain · Path', -400);
  near(await valueWidth(), 60);
  near((await cell('Domain · Path')).width, scope.width + 25 + room);
  near((await cell('Partition')).x, partition.x);
  near((await cell('Name')).width, name.width - 30);

  // A double-click puts a column back.
  await grip('Domain · Path').dblclick();
  await grip('Name').dblclick();
  near((await cell('Domain · Path')).width, scope.width);
  near((await cell('Name')).width, name.width);
});

test('a request’s two Cookies tables drag as one, hold the Value column’s floor, and every request’s tab keeps the widths', async () => {
  await seedTwinCookies(LINE);
  // A request that both sends cookies and sets one: its tab draws the two tables.
  await readOtherSite('/api/set-cookie', 'cols-a');
  await expect(await requestCookieRows('cols-a', 'request', LINE)).toHaveCount(2);

  type Direction = 'request' | 'response';
  const table = (direction: Direction): Locator =>
    panelPage.locator(`.dt-cookie-section[data-direction="${direction}"]:visible table`);
  const grip = (direction: Direction, column: string): Locator =>
    table(direction).getByRole('button', { name: `Resize ${column} column` });
  // Status · Name · Value · Scope · Expires · Size · Sec.
  const HEADS = { name: 1, value: 2, scope: 3, sec: 6 } as const;
  /** A column's head cell: where it starts and how wide it is. */
  const head = async (direction: Direction, column: keyof typeof HEADS): Promise<{ x: number; width: number }> => {
    const box = await table(direction).locator('thead th').nth(HEADS[column]).boundingBox();
    if (!box) throw new Error(`no ${column} head in the ${direction} table`);
    return { x: box.x, width: box.width };
  };
  const drag = async (handle: Locator, dx: number): Promise<void> => {
    const box = await handle.boundingBox();
    if (!box) throw new Error('no grip');
    const y = box.y + box.height / 2;
    await panelPage.mouse.move(box.x + box.width / 2, y);
    await panelPage.mouse.down();
    await panelPage.mouse.move(box.x + box.width / 2 + dx, y, { steps: 4 });
    await panelPage.mouse.up();
  };
  const near = (actual: number, expected: number): void => expect(Math.abs(actual - expected)).toBeLessThanOrEqual(2);
  /** One column's head reads the same in both tables. */
  const both = async (column: keyof typeof HEADS): Promise<{ x: number; width: number }> => {
    const response = await head('response', column);
    const request = await head('request', column);
    near(response.x, request.x);
    near(response.width, request.width);
    return request;
  };

  // The status rail and the column that takes the spare room have no grip.
  await expect(table('response')).toBeVisible();
  for (const direction of ['response', 'request'] as const) {
    await expect(table(direction).getByRole('button', { name: /^Resize .* column$/ })).toHaveCount(5);
    await expect(grip(direction, 'Value')).toHaveCount(0);
  }
  const name = await both('name');
  const scope = await both('scope');
  const sec = await both('sec');

  // Before the Value column, from the Request table: the divider AFTER Name follows the pointer — in both tables.
  await drag(grip('request', 'Name'), -40);
  const shorter = await both('name');
  near(shorter.width, name.width - 40);
  near(shorter.x, name.x);
  near((await both('value')).x, name.x + name.width - 40);

  // After it, from the Response table: the divider BEFORE Scope follows the pointer — in both tables.
  await drag(grip('response', 'Scope'), -30);
  const wider = await both('scope');
  near(wider.width, scope.width + 30);
  near(wider.x, scope.x - 30);

  // A column grows only as far as the Value column can give: the table still ends where it did.
  await drag(grip('request', 'Name'), 2000);
  near((await both('value')).width, 64);
  near((await both('sec')).x, sec.x);
  near((await both('scope')).width, scope.width + 30);
  const grown = await both('name');

  // Another tab of the request and back, then another request's Cookies tab: the columns are as they were left.
  await panelPage.getByRole('tab', { name: 'Headers', exact: true }).click();
  await panelPage.getByRole('tab', { name: 'Cookies', exact: true }).click();
  near((await both('name')).width, grown.width);
  await readOtherSite('/storage/site-cookies', 'cols-b');
  await expect(await requestCookieRows('cols-b', 'request', LINE)).toHaveCount(2);
  near((await head('request', 'name')).width, grown.width);
  near((await head('request', 'scope')).width, scope.width + 30);

  // A double-click puts a column back — here, and in the first request's tab.
  await grip('request', 'Name').dblclick();
  await grip('request', 'Scope').dblclick();
  near((await head('request', 'name')).width, name.width);
  near((await head('request', 'scope')).width, scope.width);
  await requestCookieRows('cols-a', 'request', LINE);
  near((await both('name')).width, name.width);
  near((await both('scope')).width, scope.width);
});

test('a request row’s bin asks in a small popover at the bin: Cancel leaves the cookie, Delete removes it alone', async () => {
  await seedTwinCookies(LINE);
  await readOtherSite('/storage/site-cookies', 'bin');
  const sent = await requestCookieRows('bin', 'request', LINE);
  await expect(sent).toHaveCount(2);
  const kept = sent.filter({ has: panelPage.locator('.dt-cookie-value-text', { hasText: /^kept$/ }) });
  const bin = kept.getByRole('button', { name: 'Delete cookie', exact: true });
  const ask = panelPage.locator('.dt-cookie-delete-confirm:visible');

  await pressRowAction(kept, bin);
  await expect(ask).toContainText(`Delete cookie “${LINE}”?`);
  await expect(panelPage.locator('.ant-modal-root')).toHaveCount(0);
  // Small, and hung from the bin: under it, their right edges together.
  const binBox = await bin.boundingBox();
  const askBox = await ask.boundingBox();
  if (!binBox || !askBox) throw new Error('no bin or no question');
  expect(askBox.width).toBeLessThanOrEqual(300);
  expect(askBox.y).toBeGreaterThanOrEqual(binBox.y + binBox.height - 1);
  expect(askBox.y - (binBox.y + binBox.height)).toBeLessThanOrEqual(16);
  expect(Math.abs(askBox.x + askBox.width - (binBox.x + binBox.width))).toBeLessThanOrEqual(16);
  // A press inside the question takes the hover and the focus off the row: its actions stay under it.
  await ask.getByText(`Delete cookie “${LINE}”?`).click();
  await expect(kept.locator('.dt-cookie-row-actions')).toHaveCSS('opacity', '1');

  await ask.getByRole('button', { name: 'Cancel' }).click();
  await expect(ask).toHaveCount(0);
  expect(await twinCookies(OTHER_HOST, LINE)).toHaveLength(2);

  await pressRowAction(kept, bin);
  await ask.getByRole('button', { name: 'Delete' }).click();
  await expect.poll(() => twinCookies(OTHER_HOST, LINE)).toEqual([{ value: 'plain', site: null }]);
  expect(await twinCookies(APP_HOST, LINE)).toEqual([{ value: 'page', site: null }]);
});

test('a row’s hover buttons say their names in one quick tooltip — a cookie row, a header row and a Storage row', async () => {
  await seedTwinCookies(LINE);
  await readOtherSite('/storage/site-cookies', 'names');
  const sent = await requestCookieRows('names', 'request', LINE);
  await expect(sent).toHaveCount(2);
  const kept = sent.filter({ has: panelPage.locator('.dt-cookie-value-text', { hasText: /^kept$/ }) });
  const tip = panelPage.locator('.ant-tooltip:visible');

  // A request's cookie row: the name is the tooltip's, not the browser's own slow hover text.
  await kept.hover();
  const copy = kept.getByRole('button', { name: 'Copy value' });
  expect(await copy.getAttribute('title')).toBeNull();
  await copy.hover();
  await expect(tip).toHaveText('Copy value');
  // The next button answers in the same tooltip — one at a time.
  await kept.getByRole('button', { name: 'Edit cookie', exact: true }).hover();
  await expect(tip).toHaveText('Edit this cookie in the browser jar');
  await expect(tip).toHaveCount(1);
  await kept.getByRole('button', { name: 'Delete cookie', exact: true }).hover();
  await expect(tip).toHaveText('Delete this cookie from the browser jar');
  // Off the buttons it goes.
  await kept.locator('.dt-cookie-name-text').hover();
  await expect(tip).toHaveCount(0);
  // A press renames the button under the pointer: the tooltip says the new word.
  await kept.hover();
  await copy.click();
  await expect(tip).toHaveText('Copied');

  // A header row: the arrow says where it leads.
  await panelPage.getByRole('tab', { name: 'Headers', exact: true }).click();
  const cookieHeader = panelPage
    .locator('.dt-kv-row:visible')
    .filter({ hasText: `${LINE}=kept` })
    .first();
  await cookieHeader.hover();
  await cookieHeader.getByRole('button', { name: 'Show in Storage' }).hover();
  await expect(tip).toHaveText('Show in Storage');

  // A Storage row.
  await showToolWindow('storage');
  await openSection('Cookies');
  const stored = twinRows(OTHER_HOST, LINE).filter({ hasText: 'kept' });
  await stored.hover();
  await stored.getByRole('button', { name: `Delete cookie ${LINE}` }).hover();
  await expect(tip).toHaveText('Delete this cookie from the browser jar');
  await expect(tip).toHaveCount(1);

  // A filter box's inner buttons — glyphs, named the same way.
  const storageFilter = panelPage.locator('.dt-panel:has([aria-label="Refresh storage"]) .dt-filter-input-wrap');
  const regex = storageFilter.getByRole('button', { name: `Use Regular Expression (${altChord('R')})` });
  expect(await regex.getAttribute('title')).toBeNull();
  await regex.hover();
  await expect(tip).toHaveText(`Use Regular Expression (${altChord('R')})`);
  const matchCase = storageFilter.getByRole('button', { name: `Match Case (${altChord('C')})` });
  await matchCase.hover();
  await expect(tip).toHaveText(`Match Case (${altChord('C')})`);
  await expect(tip).toHaveCount(1);

  // The chord the name says flips the toggle from the box, and types nothing into it.
  const box = storageFilter.locator('input');
  await box.focus();
  await pressAltC();
  await expect(matchCase).toHaveAttribute('aria-pressed', 'true');
  await expect(box).toHaveValue('');
  await pressAltC();
  await expect(matchCase).toHaveAttribute('aria-pressed', 'false');
});

test('a cookie form keeps what was typed through a click outside, until Discard — a clean one is gone on close', async () => {
  await seedTwinCookies();
  await showToolWindow('storage');
  await openSection('Cookies');
  const form = panelPage.locator('.dt-cookie-edit-popover:visible');
  const field = (label: 'Name' | 'Value'): Locator =>
    form
      .locator('.dt-cookie-edit-field')
      .filter({ has: panelPage.locator('.dt-cookie-edit-label', { hasText: label }) })
      .locator('.oh-template-input-editable');
  const outside = panelPage.getByText(/^\d+ of \d+ cookies$/);
  const add = panelPage.getByRole('button', { name: 'Add cookie' }).last();

  // A new cookie, half filled, then a click somewhere else: the popover closes, the fields are kept.
  await add.click();
  await retypeCookieField(form, 'Name', 'oh_half_typed');
  await retypeCookieField(form, 'Value', 'not-lost');
  await outside.click();
  await expect(form).toHaveCount(0);
  await add.click();
  await expect(field('Name')).toHaveText('oh_half_typed');
  await expect(field('Value')).toHaveText('not-lost');
  // Nothing was written by any of it.
  expect(await twinCookies(APP_HOST, 'oh_half_typed')).toEqual([]);

  // Discard empties it; a form with nothing of its own is gone once closed.
  await form.getByRole('button', { name: 'Discard' }).click();
  await expect(field('Name')).toHaveText('');
  await expect(form.getByRole('button', { name: 'Discard' })).toHaveCount(0);
  await outside.click();
  await expect(panelPage.locator('.dt-cookie-edit-popover')).toHaveCount(0);

  // A row's edit: the changed value outlives the click outside, and Discard puts the jar's back.
  const kept = twinRows(OTHER_HOST).filter({ hasText: 'kept' });
  await pressRowAction(kept, kept.getByRole('button', { name: `Edit cookie ${TWIN}` }));
  await retypeCookieField(form, 'Value', 'kept-as-draft');
  await outside.click();
  await expect(form).toHaveCount(0);
  await pressRowAction(kept, kept.getByRole('button', { name: `Edit cookie ${TWIN}` }));
  await expect(field('Value')).toHaveText('kept-as-draft');
  await form.getByRole('button', { name: 'Discard' }).click();
  await expect(field('Value')).toHaveText('kept');
  expect(await twinCookies(OTHER_HOST)).toHaveLength(2);
  await outside.click();
});

test('the Highlighted chip is drawn as its rows; Refresh and a document’s re-read play the working line once', async () => {
  await seedTwinCookies(LINE);
  await readOtherSite('/storage/site-cookies', 'marked');
  await requestCookieRows('marked', 'request', LINE);
  await panelPage.getByRole('tab', { name: 'Headers', exact: true }).click();
  const cookieHeader = panelPage
    .locator('.dt-kv-row:visible')
    .filter({ hasText: `${LINE}=kept` })
    .first();
  await pressRowAction(cookieHeader, cookieHeader.getByRole('button', { name: 'Show in Storage' }));

  // The chip that counts the marked rows wears their wash and their bar.
  const chip = panelPage.locator('.dt-storage-highlight-chip');
  const marked = panelPage.locator('.dt-storage-row--highlighted').first();
  await expect(chip).toBeVisible();
  await expect(marked).toBeVisible();
  const drawn = (mark: Locator): Promise<string> =>
    mark.evaluate((node) => {
      const style = getComputedStyle(node);
      return `${style.backgroundColor} | ${style.boxShadow}`;
    });
  for (const colorScheme of ['light', 'dark'] as const) {
    await panelPage.emulateMedia({ colorScheme });
    await expect.poll(() => drawn(chip)).toContain('253, 216, 53');
    expect(await drawn(chip)).toBe(await drawn(marked));
    expect(await chip.evaluate((node) => getComputedStyle(node).color)).toBe(
      await marked.locator('.dt-storage-key').evaluate((node) => getComputedStyle(node).color),
    );
    // The chip is a button: under the pointer its wash deepens, its rows' does not.
    const atRest = await drawn(chip);
    await chip.hover();
    await expect.poll(() => drawn(chip)).not.toBe(atRest);
    expect(await drawn(chip)).toContain('253, 216, 53');
    await marked.hover();
    expect(await drawn(marked)).toBe(atRest);
  }
  await panelPage.emulateMedia({ colorScheme: null });

  // A Set-Cookie line the browser dropped (another site's, SameSite=Lax) names no cookie the jar
  // holds: the jump says so in the chip, and marks no row.
  const dropped = panelPage.locator('.dt-kv-row:visible').filter({ hasText: 'oh_host_127=' }).first();
  await pressRowAction(dropped, dropped.getByRole('button', { name: 'Show in Storage' }));
  await expect(chip).toHaveText(/^Not in the jar/);
  await expect(panelPage.locator('.dt-storage-row--highlighted')).toHaveCount(0);
  expect(await twinCookies(OTHER_HOST, 'oh_host_127')).toEqual([]);

  // Storage's Refresh: the app's refresh icon, and one pass of the line under the header.
  const refresh = panelPage.getByRole('button', { name: 'Refresh storage' });
  const line = panelPage.locator('.dt-panel:has([aria-label="Refresh storage"]) [data-testid="oh-send-pulse"]');
  await expect(refresh.locator('svg[viewBox="0 0 16 16"]')).toHaveCount(1);
  // It says its name in the app's quick tooltip, not the browser's slow hover text.
  expect(await refresh.getAttribute('title')).toBeNull();
  await refresh.hover();
  await expect(panelPage.locator('.ant-tooltip:visible')).toHaveText('Refresh');
  await expect(line).toHaveCount(0);
  await refresh.click();
  await expect(line).toHaveAttribute('data-phase', 'inflight');
  await expect(line).toHaveCount(0);
  await expect(twinRows(APP_HOST, LINE)).toHaveCount(1);

  // A cookie's document: the same icon, the same line under its own toolbar.
  await twinRows(APP_HOST, LINE).locator('.dt-storage-key').click();
  await expect(shownDocument().locator('.dt-storagedoc-crumb-key')).toHaveText(LINE);
  const reread = shownDocument().getByRole('button', { name: 'Refresh cookie' });
  const documentLine = shownDocument().getByTestId('oh-send-pulse');
  await expect(reread.locator('svg[viewBox="0 0 16 16"]')).toHaveCount(1);
  expect(await reread.getAttribute('title')).toBeNull();
  await reread.hover();
  await expect(panelPage.locator('.ant-tooltip:visible')).toHaveText('Re-read the cookie');
  await expect(documentLine).toHaveCount(0);
  await reread.click();
  await expect(documentLine).toHaveAttribute('data-phase', 'inflight');
  await expect(documentLine).toHaveCount(0);
  await expect(shownDocument().locator('.dt-storagedoc-crumb-key')).toHaveText(LINE);
});

test('a section’s Clear asks in the panel’s small question, drawn in the rows’ text size — Cancel leaves the cookies', async () => {
  await seedTwinCookies();
  await showToolWindow('storage');
  await openSection('Cookies');
  await expect(twinRows(OTHER_HOST)).toHaveCount(2);
  const rowSize = await twinRows(OTHER_HOST)
    .first()
    .locator('.dt-storage-key')
    .evaluate((node) => getComputedStyle(node).fontSize);

  // The press asks, and the button keeps its word — nothing is armed on it.
  await clearButton().click();
  await expect(question().locator('.ant-popconfirm-title')).toHaveText('Confirm clear?');
  await expect(clearButton()).toHaveText('Clear cookies');
  for (const part of ['.ant-popconfirm-title', '.ant-popconfirm-description', '.ant-btn']) {
    await expect(question().locator(part).first()).toHaveCSS('font-size', rowSize);
  }
  await question().getByRole('button', { name: 'Cancel' }).click();
  await expect(question()).toHaveCount(0);
  expect(await twinCookies(OTHER_HOST)).toHaveLength(2);

  // The question's own button clears what is listed.
  await clearAndConfirm('Clear cookies');
  await expect.poll(() => twinCookies(OTHER_HOST)).toEqual([]);
  await expect(twinRows(OTHER_HOST)).toHaveCount(0);

  // A cookie's bin asks in the same question, the same size.
  await seedTwinCookies();
  const stored = twinRows(OTHER_HOST).filter({ hasText: 'kept' });
  await pressRowAction(stored, stored.getByRole('button', { name: `Delete cookie ${TWIN}` }));
  const binAsks = panelPage.locator('.dt-cookie-delete-confirm.dt-confirm-popover:visible');
  await expect(binAsks.locator('.ant-popconfirm-title')).toHaveCSS('font-size', rowSize);
  await expect(binAsks.locator('.ant-popconfirm-description')).toHaveCSS('font-size', rowSize);
  await binAsks.getByRole('button', { name: 'Cancel' }).click();
  expect(await twinCookies(OTHER_HOST)).toHaveLength(2);
});

test('“Open in new tab” moves a cookie form into a tab — a new cookie’s as a draft, an edit’s with what was typed', async () => {
  const NEW = 'oh_draft_cookie';
  await seedTwinCookies();
  await showToolWindow('storage');
  await openSection('Cookies');
  const form = panelPage.locator('.dt-cookie-edit-popover:visible');
  const link = form.getByRole('button', { name: 'Open in new tab →' });
  const tabs = panelPage.locator('.dt-editor-tab');
  const documentField = (label: 'Name' | 'Value'): Locator =>
    shownDocument()
      .locator('.dt-cookie-edit-field')
      .filter({ has: panelPage.locator('.dt-cookie-edit-label', { hasText: label }) })
      .locator('.oh-template-input-editable');
  const save = (): Locator => shownDocument().locator('.dt-storagedoc-save');

  // Add: the form as typed becomes a draft tab, and nothing is written by the move.
  await panelPage.getByRole('button', { name: 'Add cookie' }).last().click();
  await retypeCookieField(form, 'Name', NEW);
  await retypeCookieField(form, 'Value', 'typed');
  const openTabs = await tabs.count();
  await link.click();
  await expect(form).toHaveCount(0);
  await expect(tabs).toHaveCount(openTabs + 1);
  await expect(shownDocument().locator('.dt-storagedoc-crumb-key')).toHaveText(NEW);
  await expect(documentField('Name')).toHaveText(NEW);
  await expect(documentField('Value')).toHaveText('typed');
  expect(await twinCookies(APP_HOST, NEW)).toEqual([]);

  // Its Save writes the cookie; the same tab is that cookie's document from then on.
  await expect(save()).toBeEnabled();
  await save().click();
  await expect.poll(() => twinCookies(APP_HOST, NEW)).toEqual([{ value: 'typed', site: null }]);
  await expect(tabs).toHaveCount(openTabs + 1);
  await expect(save()).toBeDisabled();
  await expect(twinRows(APP_HOST, NEW)).toHaveClass(/dt-storage-row--active/);
  // The Add form the tab came from starts empty again.
  await panelPage.getByRole('button', { name: 'Add cookie' }).last().click();
  await expect(form.locator('.oh-template-input-editable').first()).toHaveText('');
  await panelPage.keyboard.press('Escape');
  await panelPage.getByText(/^\d+ of \d+ cookies$/).click();
  await expect(form).toHaveCount(0);

  // Edit: the changed field rides into the cookie's tab; the jar keeps its value until the tab's Save.
  const page = twinRows(APP_HOST);
  await pressRowAction(page, page.getByRole('button', { name: `Edit cookie ${TWIN}` }));
  await retypeCookieField(form, 'Value', 'mid-edit');
  await expect(link).toBeEnabled();
  await link.click();
  await expect(form).toHaveCount(0);
  await expect(shownDocument().locator('.dt-storagedoc-crumb-key')).toHaveText(TWIN);
  await expect(documentField('Value')).toHaveText('mid-edit');
  expect(await twinCookies(APP_HOST)).toEqual([{ value: 'page', site: null }]);
  await expect(save()).toBeEnabled();
  await save().click();
  await expect.poll(() => twinCookies(APP_HOST)).toEqual([{ value: 'mid-edit', site: null }]);
  await expect(save()).toBeDisabled();
  await expect(documentField('Value')).toHaveText('mid-edit');
});

test('a write the person pressed for plays the working line and lands on it — an added cookie, a document’s Save, a bin, a Clear', async () => {
  const NEW = 'oh_line_cookie';
  await seedTwinCookies();
  await showToolWindow('storage');
  await openSection('Cookies');
  const form = panelPage.locator('.dt-cookie-edit-popover:visible');
  const windowLine = panelPage.locator('.dt-panel:has([aria-label="Refresh storage"]) [data-testid="oh-send-pulse"]');
  // The sweep ends in a line of the success tone, which fades to nothing.
  const landsOn = async (line: Locator): Promise<void> => {
    await expect(line).toHaveAttribute('data-tone', 'success');
    await expect(line).toHaveAttribute('data-phase', 'settled');
    await expect(line).toHaveCount(0);
  };
  await expect(windowLine).toHaveCount(0);
  // A write that went in also says its word in the bar, left of Clear — a colour an act, by the panel's own tokens.
  const word = panelPage.locator('.dt-storage-write-word');
  const clear = panelPage.locator('button.dt-storage-clear');
  const tokenColour = (token: string): Promise<string> =>
    panelPage
      .locator('.dt-panel-root')
      .first()
      .evaluate((root, name) => {
        const probe = document.createElement('span');
        probe.style.color = `var(${name})`;
        root.append(probe);
        const colour = getComputedStyle(probe).color;
        probe.remove();
        return colour;
      }, token);
  const says = async (text: string, token: string): Promise<void> => {
    await expect(word).toHaveText(text);
    await expect(word).toHaveCSS('color', await tokenColour(token));
  };
  await expect(word).toHaveCount(0);

  // Add: the popover's Save.
  await panelPage.getByRole('button', { name: 'Add cookie' }).last().click();
  await retypeCookieField(form, 'Name', NEW);
  await retypeCookieField(form, 'Value', 'added');
  await form.getByRole('button', { name: 'Save' }).click();
  await says('✓ added', '--dt-status-green');
  // The word replaces nothing and stands left of Clear.
  const wordBox = await word.boundingBox();
  const clearBox = await clear.boundingBox();
  if (!wordBox || !clearBox) throw new Error('no word or no Clear button');
  expect(wordBox.x + wordBox.width).toBeLessThanOrEqual(clearBox.x);
  await expect(panelPage.getByRole('button', { name: 'Add cookie' }).last()).toBeVisible();
  await landsOn(windowLine);
  expect(await twinCookies(APP_HOST, NEW)).toEqual([{ value: 'added', site: null }]);

  // A row's form: its Save.
  const edited = twinRows(APP_HOST, NEW);
  await pressRowAction(edited, edited.getByRole('button', { name: `Edit cookie ${NEW}` }));
  await retypeCookieField(form, 'Value', 'edited');
  await form.getByRole('button', { name: 'Save' }).click();
  await says('✓ saved', '--dt-link');
  await landsOn(windowLine);
  expect(await twinCookies(APP_HOST, NEW)).toEqual([{ value: 'edited', site: null }]);

  // The cookie's document: its Save lands on the document's own line.
  await twinRows(APP_HOST, NEW).locator('.dt-storage-key').click();
  await expect(shownDocument().locator('.dt-storagedoc-crumb-key')).toHaveText(NEW);
  await retypeCookieField(shownDocument(), 'Value', 'saved');
  await shownDocument().locator('.dt-storagedoc-save').click();
  await landsOn(shownDocument().getByTestId('oh-send-pulse'));
  expect(await twinCookies(APP_HOST, NEW)).toEqual([{ value: 'saved', site: null }]);

  // A row's bin, answered.
  const added = twinRows(APP_HOST, NEW);
  await pressRowAction(added, added.getByRole('button', { name: `Delete cookie ${NEW}` }));
  await panelPage.locator('.dt-cookie-delete-confirm:visible').getByRole('button', { name: 'Delete' }).click();
  await says('✓ deleted', '--dt-status-red');
  await landsOn(windowLine);
  expect(await twinCookies(APP_HOST, NEW)).toEqual([]);

  // The section's Clear: its own word in the Clear button's place, a delete's colour, and the write's word gone.
  await clearAndConfirm('Clear cookies');
  const cleared = panelPage.locator('.dt-storage-quota-clear-done');
  await expect(cleared).toHaveText('✓ cleared');
  await expect(cleared).toHaveCSS('color', await tokenColour('--dt-status-red'));
  await expect(word).toHaveCount(0);
  await landsOn(windowLine);
  await expect.poll(() => twinCookies(OTHER_HOST)).toEqual([]);

  // In a pane too narrow for it the word is not drawn: the bar never wraps for a word, so the rows stay put.
  const NARROW = 'oh_line_narrow';
  const body = panelPage.locator('.dt-storage-body');
  const page = await panelPage.evaluate(() => ({ height: window.innerHeight }));
  const cdp = await context.newCDPSession(panelPage);
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 760,
    height: page.height,
    deviceScaleFactor: 0,
    mobile: false,
  });
  try {
    await panelPage.getByRole('button', { name: 'Add cookie' }).last().click();
    await retypeCookieField(form, 'Name', NARROW);
    const bodyTop = (await body.boundingBox())?.y;
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(word).toHaveText('✓ added');
    await expect(word).toBeHidden();
    expect((await body.boundingBox())?.y).toBe(bodyTop);
    await landsOn(windowLine);
  } finally {
    await cdp.send('Emulation.clearDeviceMetricsOverride');
    await cdp.detach();
  }
  await workbenchPage.evaluate(
    ({ host, name }: { host: string; name: string }) => chrome.cookies.remove({ url: `http://${host}/`, name }),
    { host: APP_HOST, name: NARROW },
  );

  // A draft tab's first Save makes the tab that cookie's document: the line lands on the document it became.
  const DRAFT = 'oh_line_draft';
  await panelPage.getByRole('button', { name: 'Add cookie' }).last().click();
  await retypeCookieField(form, 'Name', DRAFT);
  await form.getByRole('button', { name: 'Open in new tab →' }).click();
  await shownDocument().locator('.dt-storagedoc-save').click();
  await landsOn(shownDocument().getByTestId('oh-send-pulse'));
  await expect(shownDocument().locator('.dt-storagedoc-crumb-key')).toHaveText(DRAFT);
  expect(await twinCookies(APP_HOST, DRAFT)).toHaveLength(1);
});

test('Secure turned off is saved on a host read through https; on a plain http host the form says why, as the browser refuses that write', async () => {
  const NAME = 'oh_secure_off';
  const HTTPS_HOST = `secure.${SITE}`;
  const RULE_HOST = `rule.${SITE}`;
  /** The jar's cookies of the name at `host` — each one's Secure, the browser's own answer. */
  const secureFlags = (host: string): Promise<boolean[]> =>
    workbenchPage.evaluate(
      async ({ domain, name }: { domain: string; name: string }) =>
        (await chrome.cookies.getAll({ domain, name })).map((c) => c.secure),
      { domain: host, name: NAME },
    );

  // The browser's own word: beside a Secure cookie, a plain one of its name is refused from a plain
  // address and taken from an https one, which leaves the one cookie, not Secure.
  const rule = await workbenchPage.evaluate(
    async ({ host, name }: { host: string; name: string }) => {
      await chrome.cookies.set({ url: `https://${host}/`, name, value: 'held', secure: true });
      const fromPlain = await chrome.cookies.set({ url: `http://${host}/`, name, value: 'plain' }).then(
        (cookie) => cookie !== null,
        () => false,
      );
      await chrome.cookies.set({ url: `https://${host}/`, name, value: 'plain' });
      return { fromPlain };
    },
    { host: RULE_HOST, name: NAME },
  );
  expect(rule).toEqual({ fromPlain: false });
  expect(await secureFlags(RULE_HOST)).toEqual([false]);

  await showToolWindow('storage');
  await openSection('Cookies');
  const form = panelPage.locator('.dt-cookie-edit-popover:visible');
  const secure = form.locator('label.dt-cookie-edit-toggle', { hasText: 'Secure' }).getByRole('switch');
  const save = form.getByRole('button', { name: 'Save' });

  // A Secure cookie saved to a host the page never reached: the host joins the list, read through https.
  await panelPage.getByRole('button', { name: 'Add cookie' }).last().click();
  await retypeCookieField(form, 'Name', NAME);
  await retypeCookieField(form, 'Value', 'on');
  await retypeCookieField(form, 'Domain', HTTPS_HOST);
  await secure.click();
  await expect(secure).toBeChecked();
  await save.click();
  await expect(form).toHaveCount(0);
  expect(await secureFlags(HTTPS_HOST)).toEqual([true]);

  // Its row's edit with Secure turned off is saved: the jar keeps the one cookie, not Secure.
  const stored = twinRows(HTTPS_HOST, NAME);
  await expect(stored).toHaveCount(1);
  await pressRowAction(stored, stored.getByRole('button', { name: `Edit cookie ${NAME}` }));
  await secure.click();
  await expect(secure).not.toBeChecked();
  await save.click();
  await expect(form).toHaveCount(0);
  await expect.poll(() => secureFlags(HTTPS_HOST)).toEqual([false]);

  // The page's own host is read through plain http: the same gesture is held, and the form says why.
  await workbenchPage.evaluate(
    ({ host, name }: { host: string; name: string }) =>
      chrome.cookies.set({ url: `https://${host}/`, name, value: 'page', secure: true }),
    { host: APP_HOST, name: NAME },
  );
  const paged = twinRows(APP_HOST, NAME);
  await expect(paged).toHaveCount(1);
  await pressRowAction(paged, paged.getByRole('button', { name: `Edit cookie ${NAME}` }));
  await secure.click();
  await expect(form.getByText(`A Secure cookie named “${NAME}” already covers this host`)).toBeVisible();
  await expect(save).toBeDisabled();
  expect(await secureFlags(APP_HOST)).toEqual([true]);
  // The sentence ends in the link to the Secure cookie's row. A row's form is put away by it, and kept:
  // the chip's press takes the highlight off, the pencil shows the form as it was left.
  await form.getByRole('button', { name: 'Go to cookie →' }).click();
  await expect(paged).toHaveClass(/dt-storage-row--highlighted/);
  await expect(form).toHaveCount(0);
  await panelPage.locator('.dt-storage-highlight-chip').click();
  await pressRowAction(paged, paged.getByRole('button', { name: `Edit cookie ${NAME}` }));
  await expect(form.getByText(`A Secure cookie named “${NAME}” already covers this host`)).toBeVisible();
  await form.getByRole('button', { name: 'Discard' }).click();
  await panelPage.getByText(/^\d+ of \d+ cookies$/).click();
  await expect(panelPage.locator('.dt-cookie-edit-popover')).toHaveCount(0);

  // The three cookies of the leg go as they came.
  await workbenchPage.evaluate(
    ({ hosts, name }: { hosts: string[]; name: string }) =>
      Promise.all(hosts.map((host) => chrome.cookies.remove({ url: `https://${host}/`, name }))),
    { hosts: [RULE_HOST, HTTPS_HOST, APP_HOST], name: NAME },
  );
});

test('a filter box’s (i) opens a card on its three toggles — Storage’s and the Network filter’s, whose "More information" opens the Match toggles page of Filter Syntax', async () => {
  await showToolWindow('storage');
  const card = panelPage.locator('.oh-info-popover:visible');
  const about = { name: 'About text matching' };
  const docs = panelPage.locator('.rules-right-panel--docs');

  // Storage's box: the (i) sits inside it, after the toggles.
  const storageFilter = panelPage.locator('.dt-panel:has([aria-label="Refresh storage"]) .dt-filter-input-wrap');
  await storageFilter.getByRole('button', about).click();
  await expect(card.locator('.oh-info-popover-title')).toHaveText('Text matching');
  await expect(card.locator('.oh-info-popover-section-item-label')).toHaveText(['Cc', 'W', '.*']);
  await expect(card.locator('.oh-info-popover-section-item-desc').first()).toContainText(altChord('C'));
  await expect(card.locator('.oh-info-popover-description')).toHaveCount(0);
  await panelPage.keyboard.press('Escape');
  await panelPage.locator('.dt-storage-scope-note:visible').click();
  await expect(card).toHaveCount(0);

  // The Network filter's card says what else that filter takes; the old button beside the box is gone.
  const networkFilter = panelPage.locator('.dt-header-filter-row:has(.dt-debug-control) .dt-filter-input-wrap');
  await expect(panelPage.getByTitle('Filter syntax help')).toHaveCount(0);
  await networkFilter.getByRole('button', about).click();
  await expect(card.locator('.oh-info-popover-description')).toHaveText(
    'This filter also takes key:value terms, such as status-code:404.',
  );

  // "More information" opens the Docs window on Filter Syntax's page of
  // these toggles — the dock keeps a window it has shown mounted, so the
  // sign is that it shows. The syntax is four pages, none the whole of it.
  await expect(docs).toBeHidden();
  await card.getByRole('button', { name: 'More information' }).click();
  await expect(docs).toBeVisible();
  await expect(docs).toHaveAttribute('data-active-section', 'filter-syntax-toggles');
  await expect(docs.locator('.oh-docs-kicker')).toHaveText('Filter Syntax');
  await expect(docs.locator('.oh-docs-page-head > .oh-docs-area-head-mark')).toBeVisible();
  await expect(docs.getByRole('heading', { level: 2, name: 'Match toggles' })).toBeVisible();
  await expect(docs).toContainText('Match Case');
  await expect(docs).not.toContainText('Status Code');
  // The card is still up and the keys are in Docs: the Escape that
  // closes the card moves no page.
  await panelPage.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await expect(docs).toHaveAttribute('data-active-section', 'filter-syntax-toggles');
  // The foot is Previous and Next, each naming its page on hover.
  await expect(docs.getByRole('button', { name: 'Previous: Property filters' })).toHaveText('←Previous');
  await expect(docs.getByRole('button', { name: 'Next: Other Filter Inputs' })).toHaveText('Next→');
  // A page turned to starts at its top, and one turned back to as well.
  const page = docs.locator('.oh-docs-page');
  await page.evaluate(async (el) => {
    el.scrollTo(0, 400);
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
  await docs.getByRole('button', { name: 'Next: Other Filter Inputs' }).click();
  await expect(docs).toHaveAttribute('data-active-section', 'filter-syntax-other-inputs');
  await expect.poll(() => page.evaluate((el) => el.scrollTop)).toBe(0);
  // ← turns to the page before, as Previous does, and → to the page after.
  await panelPage.keyboard.press('ArrowLeft');
  await expect(docs).toHaveAttribute('data-active-section', 'filter-syntax-toggles');
  await expect.poll(() => page.evaluate((el) => el.scrollTop)).toBe(0);
  await panelPage.keyboard.press('ArrowRight');
  await expect(docs).toHaveAttribute('data-active-section', 'filter-syntax-other-inputs');
  await panelPage.keyboard.press('ArrowLeft');
  await expect(docs).toHaveAttribute('data-active-section', 'filter-syntax-toggles');
  // Back goes up, never to the page read before: to Filter Syntax's own
  // list — its four pages under its head, the one read marked — then to
  // the cards, the same seven areas the workbench lists.
  const search = docs.getByRole('textbox', { name: 'Search docs' });
  const back = docs.getByRole('button', { name: 'Back' });
  const cards = docs.locator('[data-docs-area]');
  await back.click();
  await expect(docs.locator('.oh-docs-area-head-name')).toHaveText('Filter Syntax');
  await expect(docs.locator('[data-docs-row] .oh-docs-row-title')).toHaveText([
    'Text filters',
    'Property filters',
    'Match toggles',
    'Other Filter Inputs',
  ]);
  await expect(docs.locator('.oh-docs-row--read .oh-docs-row-title')).toHaveText('Match toggles');
  await expect(search).toBeFocused();
  await back.click();
  await expect(cards.locator('.oh-docs-area-name')).toHaveText([
    'Open Headers',
    'Browser Interceptor',
    'API Requests',
    'Workflows',
    'Variables',
    'The workbench',
    'Filter Syntax',
  ]);
  await expect(docs.locator('.oh-docs-area--read .oh-docs-area-name')).toHaveText('Filter Syntax');
  await expect(back).toHaveCount(0);
  // A page of the workbench's draws here as there: Open Headers' card
  // opens its list, a row its page, under the app's logo.
  await docs.locator('[data-docs-area="open-headers"]').click();
  await expect(docs.locator('[data-docs-row]')).toHaveCount(3);
  await docs.locator('[data-docs-row="paradigm"]').click();
  await expect(docs).toHaveAttribute('data-active-section', 'paradigm');
  const logo = docs.locator('.oh-docs-page-head > .oh-docs-area-head-mark > img.oh-docs-logo-mark');
  await expect(logo).toBeVisible();
  expect(await logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await back.click();
  await back.click();
  await expect(cards).toHaveCount(7);
  // A word finds a part inside a page; opening it lands on the part.
  await search.fill('status code');
  const part = docs.locator('[data-docs-row="filter-status-code"]');
  await expect(part.locator('.oh-docs-row-title')).toHaveText('Status Code in Property filters');
  await expect(part.locator('mark')).toHaveText('Status Code');
  await part.click();
  await expect(docs).toHaveAttribute('data-active-section', 'filter-syntax-properties');
  await expect(search).toHaveValue('');
  await expect(docs.locator('#filter-status-code')).toBeInViewport();
  // Docs is put away again, as the legs found the panel.
  await docs.getByRole('button', { name: 'Hide panel' }).click();
  await expect(docs).toBeHidden();
});

test('a cookie is moved and deleted alone — in its tab, by a row’s bin and by a row’s edit, another cookie of its name stays', async () => {
  test.setTimeout(120_000);
  const PREFIX = 'oh_alone_';
  const own = { url: `http://${APP_HOST}/` };
  const domain = { url: `http://${APP_HOST}/`, domain: APP_HOST };
  const parents = { url: `http://${SITE}/`, domain: SITE };
  const deep = { url: `http://${APP_HOST}/storage/x`, path: '/storage' };

  /** Write cookies through the browser's own call, in order. */
  const seed = (cookies: chrome.cookies.SetDetails[]): Promise<void> =>
    workbenchPage.evaluate(async (list: chrome.cookies.SetDetails[]) => {
      for (const details of list) await chrome.cookies.set(details);
    }, cookies);
  /** Every cookie of `name` on the page's line of hosts — the browser's own answer: its place and its value. */
  const kept = (name: string): Promise<string[]> =>
    workbenchPage.evaluate(
      async ({ site, cookieName }: { site: string; cookieName: string }) =>
        (await chrome.cookies.getAll({ domain: site, name: cookieName }))
          .map((c) => `${c.domain}${c.path} = ${c.value}`)
          .sort(),
      { site: SITE, cookieName: name },
    );
  /** The Cookies row of `name` whose value is `value`, once the section lists the name `count` times. */
  const rowOf = async (name: string, value: string, count: number): Promise<Locator> => {
    const named = storageRows().filter({ has: panelPage.locator(`.dt-storage-key[title="${name}"]`) });
    await expect(async () => {
      await panelPage.getByRole('button', { name: 'Refresh storage' }).click();
      await expect(named).toHaveCount(count, { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    return named.filter({ hasText: value });
  };
  const hostOnly = (form: Locator): Locator =>
    form.locator('label.dt-cookie-edit-toggle', { hasText: 'Host-only' }).getByRole('switch');

  await showToolWindow('storage');
  await openSection('Cookies');

  // ── The cookie's tab ──────────────────────────────────────────────
  /** Open the one cookie of `name` in its tab, make the move, Save, and expect the jar to hold `after`. */
  const moveInTab = async (name: string, move: (doc: Locator) => Promise<void>, after: string[]): Promise<void> => {
    const row = await rowOf(name, 'moved', after.length);
    await row.locator('.dt-storage-key').click();
    await expect(shownDocument().locator('.dt-storagedoc-crumb-key')).toHaveText(name);
    await move(shownDocument());
    await shownDocument().locator('.dt-storagedoc-save').click();
    await expect.poll(() => kept(name)).toEqual(after);
    // The tab is the moved cookie's document, read from the jar again.
    await expect(shownDocument().locator('.dt-storagedoc-crumb-key')).toHaveText(name);
    await expect(shownDocument().locator('.dt-storagedoc-save')).toBeDisabled();
    await expect(shownDocument()).not.toContainText('Cookie no longer in the jar');
  };

  // A language change leaves the tab what was typed and not saved.
  await seed([{ ...own, name: `${PREFIX}typed`, value: 'moved' }]);
  const typedRow = await rowOf(`${PREFIX}typed`, 'moved', 1);
  await typedRow.locator('.dt-storage-key').click();
  await expect(shownDocument().locator('.dt-storagedoc-crumb-key')).toHaveText(`${PREFIX}typed`);
  await retypeCookieField(shownDocument(), 'Value', 'typed, not saved');
  const typedValue = shownDocument().locator('.dt-cookie-edit-field .oh-template-input-editable').nth(1);
  /** The panel's language, written where the person's settings are kept. */
  const setLanguage = (language: string): Promise<void> =>
    panelPage.evaluate(
      (next) =>
        new Promise<void>((resolve) => {
          chrome.storage.local.get('oh.settings.user', (slot) => {
            const kept = (slot['oh.settings.user'] ?? {}) as Record<string, unknown>;
            chrome.storage.local.set({ 'oh.settings.user': { ...kept, 'general.language': next } }, () => resolve());
          });
        }),
      language,
    );
  await setLanguage('de');
  await expect(panelPage.locator('button.dt-storage-add', { hasText: 'Cookie hinzufügen' })).toBeVisible();
  await expect(typedValue).toHaveText('typed, not saved');
  await setLanguage('en');
  await expect(panelPage.locator('button.dt-storage-add', { hasText: 'Add cookie' })).toBeVisible();
  await expect(typedValue).toHaveText('typed, not saved');
  await retypeCookieField(shownDocument(), 'Value', 'moved');

  await seed([{ ...domain, name: `${PREFIX}wide`, value: 'moved' }]);
  await moveInTab(`${PREFIX}wide`, (doc) => retypeCookieField(doc, 'Domain', `.${SITE}`), [`.${SITE}/ = moved`]);

  await seed([{ ...deep, name: `${PREFIX}short`, value: 'moved' }]);
  await moveInTab(`${PREFIX}short`, (doc) => retypeCookieField(doc, 'Path', '/'), [`${APP_HOST}/ = moved`]);

  await seed([{ ...parents, name: `${PREFIX}narrow`, value: 'moved' }]);
  await moveInTab(`${PREFIX}narrow`, (doc) => retypeCookieField(doc, 'Domain', `.${APP_HOST}`), [
    `.${APP_HOST}/ = moved`,
  ]);

  // The parent's cookie of the same name is older than the one moved, and is sent to its address too.
  await seed([
    { ...parents, name: `${PREFIX}flip`, value: 'parents' },
    { ...own, name: `${PREFIX}flip`, value: 'moved' },
  ]);
  await moveInTab(`${PREFIX}flip`, (doc) => hostOnly(doc).click(), [`.${APP_HOST}/ = moved`, `.${SITE}/ = parents`]);
  await expect(hostOnly(shownDocument())).not.toBeChecked();

  // ── A row's bin ───────────────────────────────────────────────────
  /** Press the bin of the cookie of `name` valued `value`, answer the question, and expect the jar to hold `after`. */
  const bin = async (name: string, value: string, after: string[]): Promise<void> => {
    const row = await rowOf(name, value, after.length + 1);
    await pressRowAction(row, row.getByRole('button', { name: `Delete cookie ${name}` }));
    await panelPage.locator('.dt-cookie-delete-confirm:visible').getByRole('button', { name: 'Delete' }).click();
    await expect.poll(() => kept(name)).toEqual(after);
  };

  const PAIR = `${PREFIX}pair`;
  await seed([
    { ...own, name: PAIR, value: 'own' },
    { ...domain, name: PAIR, value: 'domain' },
    { ...parents, name: PAIR, value: 'parents' },
    { ...deep, name: PAIR, value: 'deep' },
  ]);
  await bin(PAIR, 'deep', [`.${APP_HOST}/ = domain`, `.${SITE}/ = parents`, `${APP_HOST}/ = own`]);
  await bin(PAIR, 'own', [`.${APP_HOST}/ = domain`, `.${SITE}/ = parents`]);
  await bin(PAIR, 'domain', [`.${SITE}/ = parents`]);

  // An HttpOnly cookie, and a plain one under a Secure cookie of its name: each goes alone.
  const GUARDED = `${PREFIX}guarded`;
  await seed([
    { url: `https://${SITE}/`, domain: SITE, name: GUARDED, value: 'secure', secure: true },
    { url: `https://${APP_HOST}/`, name: GUARDED, value: 'plain' },
    { ...deep, url: `https://${APP_HOST}/storage/x`, name: GUARDED, value: 'http-only', httpOnly: true },
  ]);
  await bin(GUARDED, 'http-only', [`.${SITE}/ = secure`, `${APP_HOST}/ = plain`]);
  await bin(GUARDED, 'plain', [`.${SITE}/ = secure`]);

  // ── A row's edit ──────────────────────────────────────────────────
  const form = panelPage.locator('.dt-cookie-edit-popover:visible');
  const EDITED = `${PREFIX}edited`;
  const RENAMED = `${PREFIX}renamed`;
  await seed([
    { ...own, name: EDITED, value: 'edited' },
    { ...own, name: `${PREFIX}taken`, value: 'taken' },
  ]);
  const edited = await rowOf(EDITED, 'edited', 1);
  await pressRowAction(edited, edited.getByRole('button', { name: `Edit cookie ${EDITED}` }));
  // Another cookie's place is never taken: the form says so and nothing is written.
  await retypeCookieField(form, 'Name', `${PREFIX}taken`);
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toContainText('A cookie with that name, domain and path already exists');
  expect(await kept(`${PREFIX}taken`)).toEqual([`${APP_HOST}/ = taken`]);
  expect(await kept(EDITED)).toEqual([`${APP_HOST}/ = edited`]);
  // The sentence ends in the link to the cookie at that place; the row's form is put away, kept as it was.
  await form.getByRole('button', { name: 'Go to cookie →' }).click();
  await expect(twinRows(APP_HOST, `${PREFIX}taken`)).toHaveClass(/dt-storage-row--highlighted/);
  await expect(form).toHaveCount(0);
  await panelPage.locator('.dt-storage-highlight-chip').click();
  await pressRowAction(edited, edited.getByRole('button', { name: `Edit cookie ${EDITED}` }));
  await expect(form).toContainText('A cookie with that name, domain and path already exists');
  // A free name with Host-only turned off: the cookie is moved, none is left where it was.
  await retypeCookieField(form, 'Name', RENAMED);
  await hostOnly(form).click();
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toHaveCount(0);
  await expect.poll(() => kept(RENAMED)).toEqual([`.${APP_HOST}/ = edited`]);
  await expect.poll(() => kept(EDITED)).toEqual([]);

  // The leg's cookies go as they came.
  await workbenchPage.evaluate(
    async ({ site, prefix }: { site: string; prefix: string }) => {
      const left = (await chrome.cookies.getAll({ domain: site })).filter((c) => c.name.startsWith(prefix));
      for (const c of left) {
        await chrome.cookies.remove({ url: `https://${c.domain.replace(/^\./, '')}${c.path}`, name: c.name });
      }
    },
    { site: SITE, prefix: PREFIX },
  );
});

test('a row’s Edit form keeps its pencil drawn under it, stays beside it when the page changes size, and stays where it opened while its table scrolls — its bin’s question closes at that scroll', async () => {
  const NAME = 'oh_anchored';
  const FILLER = 'oh_anchored_row_';
  await workbenchPage.evaluate(
    async ({ host, name, filler }: { host: string; name: string; filler: string }) => {
      await chrome.cookies.set({ url: `http://${host}/`, name, value: 'anchored' });
      // Rows enough under it for the table to scroll.
      for (let i = 1; i <= 24; i += 1) {
        await chrome.cookies.set({
          url: `http://${host}/`,
          name: `${filler}${String(i).padStart(2, '0')}`,
          value: 'row',
        });
      }
    },
    { host: APP_HOST, name: NAME, filler: FILLER },
  );
  await showToolWindow('storage');
  await openSection('Cookies');
  const stored = twinRows(APP_HOST, NAME);
  await expect(async () => {
    await panelPage.getByRole('button', { name: 'Refresh storage' }).click();
    await expect(stored).toHaveCount(1, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  const form = panelPage.locator('.dt-cookie-edit-popover:visible');
  const title = form.locator('.dt-cookie-edit-popover-title');
  const pencil = stored.getByRole('button', { name: `Edit cookie ${NAME}` });
  /** Where the form sits from its pencil: the gap above the pencil, and how far their right edges are apart. */
  const besidePencil = async (): Promise<{ above: number; right: number }> => {
    const formBox = await form.boundingBox();
    const pencilBox = await pencil.boundingBox();
    if (!formBox || !pencilBox) throw new Error('no form or no pencil');
    return {
      above: pencilBox.y - (formBox.y + formBox.height),
      right: formBox.x + formBox.width - (pencilBox.x + pencilBox.width),
    };
  };

  // A press inside the form: neither the pointer nor the focus is the row's, and the pencil is still drawn.
  await pressRowAction(stored, pencil);
  await title.click();
  await expect(pencil).toBeVisible();
  await expect(form).toBeInViewport();
  const opened = await besidePencil();
  /** How far the form has moved from where it sat beside its pencil when it opened. */
  const drift = async (): Promise<number> => {
    const now = await besidePencil();
    return Math.max(Math.abs(now.above - opened.above), Math.abs(now.right - opened.right));
  };

  // The page alone changes size, as in the narrow-pane leg: the form is where its pencil is.
  const page = await panelPage.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
  const cdp = await context.newCDPSession(panelPage);
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: page.width - 40,
    height: page.height - 40,
    deviceScaleFactor: 0,
    mobile: false,
  });
  try {
    await expect(pencil).toBeVisible();
    await expect(form).toBeInViewport();
    await expect.poll(drift).toBeLessThanOrEqual(2);
  } finally {
    await cdp.send('Emulation.clearDeviceMetricsOverride');
    await cdp.detach();
  }
  await expect(form).toBeInViewport();
  await expect.poll(drift).toBeLessThanOrEqual(2);

  // The table scrolled under the open form: its row goes up, the form is where it opened.
  const table = panelPage.locator('.dt-storage-body');
  const place = async (): Promise<{ form: number; pencil: number }> => {
    const formBox = await form.boundingBox();
    const pencilBox = await pencil.boundingBox();
    if (!formBox || !pencilBox) throw new Error('no form or no pencil');
    return { form: Math.round(formBox.y), pencil: Math.round(pencilBox.y) };
  };
  const before = await place();
  const tableBox = await table.boundingBox();
  if (!tableBox) throw new Error('no table');
  await panelPage.mouse.move(tableBox.x + 60, tableBox.y + tableBox.height - 12);
  // A short scroll leaves the row in sight, a longer one takes it out: the form is where it opened at both.
  await panelPage.mouse.wheel(0, 10);
  await expect.poll(async () => before.pencil - (await place()).pencil).toBeGreaterThanOrEqual(8);
  await panelPage.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))));
  expect((await place()).form).toBe(before.form);
  await panelPage.mouse.wheel(0, 110);
  await expect.poll(async () => before.pencil - (await place()).pencil).toBeGreaterThanOrEqual(100);
  expect((await place()).form).toBe(before.form);
  await expect(form).toBeVisible();
  await panelPage.mouse.wheel(0, -120);
  await expect.poll(async () => (await place()).pencil).toBe(before.pencil);

  // Closed by a press outside it — on the section's own name, which the form never covers — the row's actions go as before.
  await openSection('Cookies');
  await expect(form).toHaveCount(0);
  await expect(pencil).toBeHidden();

  // The row's bin: its question closes at the first scroll of the table, and nothing is deleted.
  const ask = panelPage.locator('.dt-cookie-delete-confirm:visible');
  await pressRowAction(stored, stored.getByRole('button', { name: `Delete cookie ${NAME}` }));
  await expect(ask).toContainText(`Delete cookie “${NAME}”?`);
  // The bin stands clear of the table's right edge, where its scrollbar takes the presses just after a scroll.
  const binBox = await stored.getByRole('button', { name: `Delete cookie ${NAME}` }).boundingBox();
  if (!binBox) throw new Error('no bin');
  expect(tableBox.x + tableBox.width - (binBox.x + binBox.width)).toBeGreaterThanOrEqual(18);
  await panelPage.mouse.move(tableBox.x + 60, tableBox.y + tableBox.height - 12);
  await panelPage.mouse.wheel(0, 120);
  await expect(ask).toHaveCount(0);
  await panelPage.mouse.wheel(0, -120);
  await expect(stored).toHaveCount(1);
  expect(
    await workbenchPage.evaluate(
      async ({ host, name }: { host: string; name: string }) =>
        (await chrome.cookies.getAll({ url: `http://${host}/`, name })).length,
      { host: APP_HOST, name: NAME },
    ),
  ).toBe(1);

  // A request's Cookies row keeps its actions under the open form the same way.
  await seedTwinCookies(LINE);
  await readOtherSite('/storage/site-cookies', 'anchored');
  const sent = await requestCookieRows('anchored', 'request', LINE);
  const kept = sent.filter({ has: panelPage.locator('.dt-cookie-value-text', { hasText: /^kept$/ }) });
  await pressRowAction(kept, kept.getByRole('button', { name: 'Edit cookie', exact: true }));
  await title.click();
  await expect(kept.locator('.dt-cookie-row-actions')).toHaveCSS('pointer-events', 'auto');
  await expect(kept.locator('.dt-cookie-row-actions')).toHaveCSS('opacity', '1');
  // A press outside closes the form; the request is left on Headers, as the legs before leave it.
  await panelPage.getByRole('tab', { name: 'Headers', exact: true }).click();
  await expect(form).toHaveCount(0);

  await workbenchPage.evaluate(
    async ({ host, name, filler }: { host: string; name: string; filler: string }) => {
      await chrome.cookies.remove({ url: `http://${host}/`, name });
      for (let i = 1; i <= 24; i += 1) {
        await chrome.cookies.remove({ url: `http://${host}/`, name: `${filler}${String(i).padStart(2, '0')}` });
      }
    },
    { host: APP_HOST, name: NAME, filler: FILLER },
  );
});

test('at a narrow page a cookie form stands whole inside the page, moved sideways from its button with its arrow still on it — a row’s Edit and Storage’s Add', async () => {
  const NAME = 'oh_narrow';
  await workbenchPage.evaluate(
    ({ host, name }: { host: string; name: string }) =>
      chrome.cookies.set({ url: `http://${host}/`, name, value: 'narrow' }),
    { host: APP_HOST, name: NAME },
  );
  await showToolWindow('storage');
  await openSection('Cookies');
  const stored = twinRows(APP_HOST, NAME);
  await expect(async () => {
    await panelPage.getByRole('button', { name: 'Refresh storage' }).click();
    await expect(stored).toHaveCount(1, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  const form = panelPage.locator('.dt-cookie-edit-popover:visible');
  const frame = panelPage.locator('.dt-cookie-edit-overlay:visible');
  const pencil = stored.getByRole('button', { name: `Edit cookie ${NAME}` });
  const add = panelPage.getByRole('button', { name: 'Add cookie' }).last();
  /** Where the open form's frame starts, and how far its arrow's middle is from its button's right edge. */
  const standing = async (button: Locator): Promise<{ left: number; arrow: number }> => {
    const frameBox = await frame.boundingBox();
    const arrowBox = await frame.locator('> .ant-popover-arrow').boundingBox();
    const buttonBox = await button.boundingBox();
    if (!frameBox || !arrowBox || !buttonBox) throw new Error('no form, no arrow or no button');
    return {
      left: Math.round(frameBox.x),
      arrow: Math.round(arrowBox.x + arrowBox.width / 2 - (buttonBox.x + buttonBox.width)),
    };
  };
  const openRowForm = (): Promise<void> => pressRowAction(stored, pencil);
  const openAddForm = (): Promise<void> => add.click();

  // At the page's own width each form hangs by its right corner from its button: where its arrow is from the button.
  await openRowForm();
  await expect(form).toBeInViewport({ ratio: 1 });
  const rowArrow = (await standing(pencil)).arrow;
  await pencil.press('Escape');
  await expect(form).toHaveCount(0);
  await openAddForm();
  await expect(form).toBeInViewport({ ratio: 1 });
  const addArrow = (await standing(add)).arrow;
  await add.press('Escape');
  await expect(form).toHaveCount(0);

  // The page alone laid out 760 wide, as in the narrow-pane leg: each button is nearer the page's left edge
  // than the form is wide.
  const page = await panelPage.evaluate(() => ({ height: window.innerHeight }));
  const cdp = await context.newCDPSession(panelPage);
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 760,
    height: page.height,
    deviceScaleFactor: 0,
    mobile: false,
  });
  try {
    for (const [open, button, arrow] of [
      [openRowForm, pencil, rowArrow],
      [openAddForm, add, addArrow],
    ] as const) {
      await open();
      // Whole in the page, its frame at the margin the panel's other editors keep, its arrow where it was from its button.
      await expect(form).toBeInViewport({ ratio: 1 });
      await expect.poll(async () => Math.abs((await standing(button)).left - 8)).toBeLessThanOrEqual(1);
      expect(Math.abs((await standing(button)).arrow - arrow)).toBeLessThanOrEqual(1);
      await button.press('Escape');
      await expect(form).toHaveCount(0);
    }
  } finally {
    await cdp.send('Emulation.clearDeviceMetricsOverride');
    await cdp.detach();
  }

  await workbenchPage.evaluate(
    ({ host, name }: { host: string; name: string }) => chrome.cookies.remove({ url: `http://${host}/`, name }),
    { host: APP_HOST, name: NAME },
  );
});

test('a new cookie at a place a cookie already holds says before the Save that it replaces it — the Add form, one pasted line, a draft tab and a request’s Add', async () => {
  const NAME = 'oh_replaced';
  const NOTE = 'A cookie with this name, domain and path already exists — Save replaces it.';
  /** The page's host holds the cookie, HttpOnly — written through the browser's own call. */
  const hold = (): Promise<unknown> =>
    workbenchPage.evaluate(
      ({ host, name }: { host: string; name: string }) =>
        chrome.cookies.set({ url: `http://${host}/`, name, value: 'held', httpOnly: true }),
      { host: APP_HOST, name: NAME },
    );
  /** Every cookie of the name on the page's line of hosts — the browser's own answer. */
  const kept = (): Promise<string[]> =>
    workbenchPage.evaluate(
      async ({ site, name }: { site: string; name: string }) =>
        (await chrome.cookies.getAll({ domain: site, name })).map(
          (c) => `${c.domain}${c.path} = ${c.value}${c.httpOnly ? ' HttpOnly' : ''}`,
        ),
      { site: SITE, name: NAME },
    );
  const form = panelPage.locator('.dt-cookie-edit-popover:visible');
  const add = panelPage.locator('button.dt-storage-add');

  await hold();
  await showToolWindow('storage');
  await openSection('Cookies');
  await expect(async () => {
    await panelPage.getByRole('button', { name: 'Refresh storage' }).click();
    await expect(twinRows(APP_HOST, NAME)).toHaveCount(1, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });

  // The Add form: the held name says it, a free one does not, and Save writes the cookie as the form states it.
  await add.click();
  await retypeCookieField(form, 'Name', NAME);
  await expect(form).toContainText(NOTE);
  await retypeCookieField(form, 'Name', `${NAME}_free`);
  await expect(form).not.toContainText(NOTE);
  await retypeCookieField(form, 'Name', NAME);
  await retypeCookieField(form, 'Value', 'typed');
  await expect(form).toContainText(NOTE);
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toHaveCount(0);
  await expect.poll(kept).toEqual([`${APP_HOST}/ = typed`]);

  // One pasted line that names the held cookie.
  await hold();
  await add.click();
  await form.getByLabel('Paste a cookie header or code').evaluate((input, line) => {
    const data = new DataTransfer();
    data.setData('text', line);
    input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, `Set-Cookie: ${NAME}=pasted; Path=/`);
  await expect(form).toContainText('Filled the whole cookie');
  await expect(form).toContainText(NOTE);
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toHaveCount(0);
  await expect.poll(kept).toEqual([`${APP_HOST}/ = pasted`]);

  // A draft tab says it too; its Save replaces the cookie and the tab is that cookie's document.
  await hold();
  await add.click();
  await retypeCookieField(form, 'Name', NAME);
  await retypeCookieField(form, 'Value', 'drafted');
  await form.getByRole('button', { name: 'Open in new tab →' }).click();
  await expect(shownDocument().locator('.dt-storagedoc-crumb-key')).toHaveText(NAME);
  await expect(shownDocument()).toContainText(NOTE);
  // The draft's sentence ends in the link, as the Add form's does.
  await shownDocument().getByRole('button', { name: 'Go to cookie →' }).click();
  await expect(twinRows(APP_HOST, NAME)).toHaveClass(/dt-storage-row--highlighted/);
  await panelPage.locator('.dt-storage-highlight-chip').click();
  await shownDocument().locator('.dt-storagedoc-save').click();
  await expect.poll(kept).toEqual([`${APP_HOST}/ = drafted`]);
  await expect(shownDocument().locator('.dt-storagedoc-save')).toBeDisabled();
  await expect(shownDocument()).not.toContainText(NOTE);
  await expect(shownDocument()).not.toContainText('Pick a different identity');

  // The Add form of a request's Cookies tab, of a cookie that request sent.
  await hold();
  await sitePage.evaluate(
    (url: string) => fetch(url, { credentials: 'include' }).then((r) => r.text()),
    `${APP}/storage/site-cookies?leg=replaced`,
  );
  await panelPage.locator('.dt-row').filter({ hasText: 'leg=replaced' }).last().click();
  await panelPage.getByRole('tab', { name: 'Cookies', exact: true }).click();
  await panelPage.locator('.dt-cookies-pane:visible button.dt-btn', { hasText: /^Add cookie$/ }).click();
  await retypeCookieField(form, 'Name', NAME);
  await retypeCookieField(form, 'Value', 'requested');
  await expect(form).toContainText(NOTE);
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toHaveCount(0);
  await expect.poll(kept).toEqual([`${APP_HOST}/ = requested`]);
  // The request is left on Headers, as the legs before leave it.
  await panelPage.getByRole('tab', { name: 'Headers', exact: true }).click();

  await workbenchPage.evaluate(
    ({ host, name }: { host: string; name: string }) => chrome.cookies.remove({ url: `http://${host}/`, name }),
    { host: APP_HOST, name: NAME },
  );
});

test('one pasted name and value fills the form as the cookie the page is already sent, and a pasted list says what Save does with each kind', async () => {
  const NAME = 'oh_pair_held';
  const ADOPTED = 'Filled Name and Value · the rest from the existing cookie';
  const REPLACES = 'A cookie with this name, domain and path already exists — Save replaces it.';
  const PAIRS_NOTE = 'New cookies take the attributes below. Existing ones keep theirs and only change value.';
  const WHOLE_NOTE = 'Whole cookies are saved as pasted — an existing one is replaced entirely.';
  /** The whole site's cookie of the name, HttpOnly — as a sign-in leaves one. */
  const hold = (): Promise<unknown> =>
    workbenchPage.evaluate(
      ({ site, name }: { site: string; name: string }) =>
        chrome.cookies.set({ url: `http://${site}/`, domain: site, name, value: 'held', httpOnly: true }),
      { site: SITE, name: NAME },
    );
  /** Every cookie whose name starts as the leg's on the page's line of hosts — the browser's own answer. */
  const kept = (): Promise<string[]> =>
    workbenchPage.evaluate(
      async ({ site, name }: { site: string; name: string }) =>
        (await chrome.cookies.getAll({ domain: site }))
          .filter((c) => c.name.startsWith(name))
          .map((c) => `${c.name} at ${c.domain}${c.path} = ${c.value}${c.httpOnly ? ' HttpOnly' : ''}`)
          .sort(),
      { site: SITE, name: NAME },
    );
  const form = panelPage.locator('.dt-cookie-edit-popover:visible');
  const add = panelPage.locator('button.dt-storage-add');
  const paste = (text: string): Promise<void> =>
    form.getByLabel('Paste a cookie header or code').evaluate((input, pasted) => {
      const data = new DataTransfer();
      data.setData('text', pasted);
      input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    }, text);
  const domainField = form
    .locator('.dt-cookie-edit-field')
    .filter({ has: panelPage.locator('.dt-cookie-edit-label', { hasText: 'Domain' }) })
    .locator('.oh-template-input-editable');

  await hold();
  await showToolWindow('storage');
  await openSection('Cookies');
  await expect(async () => {
    await panelPage.getByRole('button', { name: 'Refresh storage' }).click();
    await expect(storageRows().filter({ has: panelPage.locator(`.dt-storage-key[title="${NAME}"]`) })).toHaveCount(1, {
      timeout: 1_000,
    });
  }).toPass({ timeout: 15_000 });

  // A name the page is not sent: Name and Value alone, the form's host stands.
  // The caption keeps its one line, Undo in it: the paste leaves the fields where they were.
  // Its laid-out height: the form's box is still growing in as it opens.
  const captionHeight = (): Promise<number> =>
    form.locator('.dt-cookie-paste-status').evaluate((caption: HTMLElement) => caption.offsetHeight);
  await add.click();
  const idleCaption = await captionHeight();
  await paste(`${NAME}_free=1`);
  await expect(form).toContainText('Filled Name and Value');
  await expect(form.getByRole('button', { name: 'Undo all' })).toBeVisible();
  expect(await captionHeight()).toBe(idleCaption);
  await expect(form).not.toContainText('the rest from the existing cookie');
  await expect(domainField).toHaveText(APP_HOST);

  // The name the whole site's cookie holds: the form is that cookie with the new value, and says so.
  await paste(`${NAME}=rotated`);
  await expect(form).toContainText(ADOPTED);
  await expect(domainField).toHaveText(`.${SITE}`);
  await expect(form.getByRole('switch', { name: /HttpOnly/ })).toHaveAttribute('aria-checked', 'true');
  await expect(form.getByRole('switch', { name: /Host-only/ })).toHaveAttribute('aria-checked', 'false');
  await expect(form).toContainText(REPLACES);
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toHaveCount(0);
  await expect.poll(kept).toEqual([`${NAME} at .${SITE}/ = rotated HttpOnly`]);

  // A pasted list says what Save does with each kind it holds: whole cookies, then names and values.
  await add.click();
  await paste(`Set-Cookie: ${NAME}_a=1; Path=/\nSet-Cookie: ${NAME}_b=1; Path=/`);
  await expect(form).toContainText('Cookies read: 2');
  await expect(form).toContainText(WHOLE_NOTE);
  await expect(form).not.toContainText(PAIRS_NOTE);
  await paste(`Cookie: ${NAME}=listed; ${NAME}_new=1`);
  await expect(form.locator('.dt-cookie-paste-row')).toHaveText([/Replaces$/, /New$/]);
  await expect(form).toContainText(PAIRS_NOTE);
  await expect(form).not.toContainText(WHOLE_NOTE);
  // The list's sentence ends in the link: it shows the cookie its one "Replaces" row writes onto.
  const chip = panelPage.locator('.dt-storage-highlight-chip');
  const writtenOnto = storageRows().filter({ has: panelPage.locator(`.dt-storage-key[title="${NAME}"]`) });
  await form.getByRole('button', { name: 'Go to cookie →' }).click();
  await expect(writtenOnto).toHaveClass(/dt-storage-row--highlighted/);
  await expect(chip).toContainText('Highlighted: 1');
  await form.getByRole('button', { name: 'Save (2)' }).click();
  await expect(form).toHaveCount(0);
  await expect.poll(kept).toEqual([`${NAME} at .${SITE}/ = listed HttpOnly`, `${NAME}_new at ${APP_HOST}/ = 1`]);
  await chip.click();

  await workbenchPage.evaluate(
    async ({ site, host, name }: { site: string; host: string; name: string }) => {
      await chrome.cookies.remove({ url: `http://${site}/`, name });
      await chrome.cookies.remove({ url: `http://${host}/`, name: `${name}_new` });
    },
    { site: SITE, host: APP_HOST, name: NAME },
  );
});

test('what Save does is said beside Save in a page too short for the form, and "Go to cookie" shows the cookie a Save replaces', async () => {
  const NAME = 'oh_beside_save';
  const NOTE = 'A cookie with this name, domain and path already exists — Save replaces it.';
  await workbenchPage.evaluate(
    ({ host, name }: { host: string; name: string }) =>
      chrome.cookies.set({ url: `http://${host}/`, name, value: 'held', httpOnly: true }),
    { host: APP_HOST, name: NAME },
  );
  await showToolWindow('storage');
  await openSection('Cookies');
  const held = twinRows(APP_HOST, NAME);
  await expect(async () => {
    await panelPage.getByRole('button', { name: 'Refresh storage' }).click();
    await expect(held).toHaveCount(1, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  const form = panelPage.locator('.dt-cookie-edit-popover:visible');
  const save = form.getByRole('button', { name: 'Save' });
  const goTo = form.getByRole('button', { name: 'Go to cookie →' });
  const chip = panelPage.locator('.dt-storage-highlight-chip');

  // The page alone made short, as in the narrow-pane leg: the form has less room than it is tall.
  const page = await panelPage.evaluate(() => ({ width: window.innerWidth }));
  const cdp = await context.newCDPSession(panelPage);
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: page.width,
    height: 600,
    deviceScaleFactor: 0,
    mobile: false,
  });
  try {
    await panelPage.locator('button.dt-storage-add').click();
    await retypeCookieField(form, 'Name', `__Secure-${NAME}`);
    await retypeCookieField(form, 'Value', 'v');
    const fields = form.locator('.dt-cookie-edit-scroll');
    expect(await fields.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    await expect(form.getByText('__Secure- cookies must have the Secure flag on.')).toBeInViewport();
    await expect(save).toBeDisabled();
    await expect(save).toBeInViewport();

    // The held name: what Save replaces is in sight with Save, and its link shows that cookie's row.
    await retypeCookieField(form, 'Name', NAME);
    await expect(form.getByText(NOTE)).toBeInViewport();
    await expect(save).toBeEnabled();
    await goTo.click();
    await expect(held).toHaveClass(/dt-storage-row--highlighted/);
    await expect(chip).toContainText('Highlighted: 1');
    await expect(form.getByText(NOTE)).toBeInViewport();
  } finally {
    await cdp.send('Emulation.clearDeviceMetricsOverride');
    await cdp.detach();
  }
  // Discard, then a press outside — on the chip, which takes the highlight off — closes the form.
  await form.getByRole('button', { name: 'Discard' }).click();
  await chip.click();
  await expect(held).not.toHaveClass(/dt-storage-row--highlighted/);
  await expect(form).toHaveCount(0);

  // The Add form of a request's Cookies tab ends the sentence in the same link.
  await sitePage.evaluate(
    (url: string) => fetch(url, { credentials: 'include' }).then((r) => r.text()),
    `${APP}/storage/site-cookies?leg=beside`,
  );
  await panelPage.locator('.dt-row').filter({ hasText: 'leg=beside' }).last().click();
  await panelPage.getByRole('tab', { name: 'Cookies', exact: true }).click();
  await panelPage.locator('.dt-cookies-pane:visible button.dt-btn', { hasText: /^Add cookie$/ }).click();
  await retypeCookieField(form, 'Name', NAME);
  await expect(form).toContainText(NOTE);
  await goTo.click();
  await expect(held).toHaveClass(/dt-storage-row--highlighted/);
  await expect(form).toContainText(NOTE);
  await form.getByRole('button', { name: 'Discard' }).click();
  await chip.click();
  // The request is left on Headers, as the legs before leave it.
  await panelPage.getByRole('tab', { name: 'Headers', exact: true }).click();
  await expect(form).toHaveCount(0);

  await workbenchPage.evaluate(
    ({ host, name }: { host: string; name: string }) => chrome.cookies.remove({ url: `http://${host}/`, name }),
    { host: APP_HOST, name: NAME },
  );
});

test('hold the panel open for a look', async () => {
  test.skip(process.env.OH_E2E_HOLD !== '1', 'set OH_E2E_HOLD=1 to keep the window open after the run');
  test.setTimeout(0);
  await openSection('Local storage');
  console.log('[storage-origins] holding the panel open — stop the runner to tear down');
  await new Promise(() => {});
});
