/**
 * Sidebar tree rows e2e — what a tree's rows are in a real layout, where
 * a unit suite has none:
 *
 *   - every row of a tree is one height, and the block an open, empty
 *     container shows stands on four of them, in a wide sidebar and in a
 *     narrow one; the block reads its title, its sentence and a button a
 *     thing to add by its full words;
 *   - a row dragged to the list's bottom edge scrolls the list under the
 *     held pointer, and lands on the row it is dropped on at the far end
 *     — the row under the pointer is read off the list, so the rows that
 *     came into view on the way are places to land;
 *   - a long list holds in the page the rows its scroller shows, in one
 *     box as tall as the whole list, and a scroll brings the rows of
 *     where it went;
 *   - a row the keys walk to, the row of a tab that goes in front and a
 *     search's match are brought into view, from wherever the list stood;
 *   - a row with an open menu and a row being renamed stay in the page
 *     when the list scrolls away: the menu is open when the list comes
 *     back, and the field keeps its text, the focus and what is typed.
 */

import path from 'node:path';
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';
import { TreeRows } from './pages/tree-rows';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');

/** The tree's one row height (`tree-geometry.ts`). */
const ROW_HEIGHT = 22;
/** The rows an empty container's block stands on where it has buttons (`trees/empty-block.ts`). */
const BLOCK_ROWS = 4;
/** More requests than a sidebar section shows at once, so the list scrolls. */
const MANY = 60;
/** More requests than a list holds in the page at once, whatever the window's height. */
const LONG = 240;
/** The rows a list keeps in the page beyond each edge of its scroller, in pixels (`shared/virtual-window`). */
const BEYOND = 600;

let context: BrowserContext;
let page: Page;
let workbench: WorkbenchPage;
let rows: TreeRows;
const pageErrors: string[] = [];

const ids = {
  staging: '',
  checkout: '',
  chaos: '',
  many: '',
  requests: [] as string[],
  long: '',
  longRequests: [] as string[],
};
const longRow = (at: number): Locator => rows.row(`request-${ids.longRequests[at]}`);
/** Where a request of Long stands in the list with both collections open: Many's row and requests, then Long's row. */
const longPlace = (at: number): number => 2 + MANY + at;

interface Created {
  success: boolean;
  collection?: { uid: string; path: string };
  folder?: { uid: string; path: string };
  request?: { uid: string };
  error?: string;
}

/** The heights of every row a selector finds, each once. */
async function heightsOf(target: Locator): Promise<number[]> {
  const heights = await target.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  return [...new Set(heights)];
}

/** The API Requests sidebar: the one its section's header is in — another view's sidebar may be on screen beside it. */
const requestsSidebar = (): Locator =>
  page.locator('.rules-sidebar').filter({ has: page.getByTestId('sidebar-create-request') });

/** The scroller of the API Requests list: its sidebar's one drag list, whatever rows of it are in the page. */
async function requestsScroller(): Promise<Locator> {
  const scroller = requestsSidebar().locator('.tree-dnd-list').locator('xpath=..');
  await expect(scroller).toHaveCount(1);
  return scroller;
}

/** Whether a row stands whole inside its list's scroller. */
function inView(row: Locator): Promise<boolean> {
  return row.evaluate((el) => {
    const scroller = el.closest('.rules-sidebar-rows')?.parentElement;
    if (!scroller) return false;
    const seen = scroller.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return box.top >= seen.top - 0.5 && box.bottom <= seen.bottom + 0.5;
  });
}

/** Scroll the list by hand: to an end, or so that a place stands at the scroller's top edge. */
async function scrollListTo(scroller: Locator, where: 'top' | 'bottom' | number): Promise<void> {
  await scroller.evaluate(
    (el, { to, rowPx }) => {
      el.scrollTop = to === 'top' ? 0 : to === 'bottom' ? el.scrollHeight : to * rowPx;
    },
    { to: where, rowPx: ROW_HEIGHT },
  );
}

async function openSection(name: RegExp): Promise<void> {
  const header = page.locator('.rules-sidebar-section[aria-expanded]').filter({ hasText: name }).first();
  if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click();
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  context = await launchExtensionContext('', extensionPath);
  const sw = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const extensionId = sw.url().split('/')[2]!;
  page = await context.newPage();
  page.on('pageerror', (error) => pageErrors.push(error.message));
  workbench = await WorkbenchPage.open(page, extensionId);
  rows = new TreeRows(page);

  ids.staging = await workbench.seedCollection('Staging');
  const checkout = await workbench.rpc<Created>('createLocalCollection', { name: 'Checkout' });
  expect(checkout.success, checkout.error).toBe(true);
  ids.checkout = checkout.collection!.uid;
  const chaos = await workbench.rpc<Created>('createLocalFolder', {
    name: 'Chaos',
    parentPath: checkout.collection!.path,
  });
  expect(chaos.success, chaos.error).toBe(true);
  ids.chaos = chaos.folder!.uid;

  ids.many = await workbench.seedRequestCollection('Many');
  for (let at = 0; at < MANY; at++) {
    const made = await workbench.rpc<Created>('createLocalRequest', {
      name: `request ${String(at).padStart(2, '0')}`,
      collectionUid: ids.many,
      seed: { method: 'GET', url: 'https://api.openheaders.io/v1', headers: [], params: [] },
    });
    expect(made.success, made.error).toBe(true);
    ids.requests.push(made.request!.uid);
  }
  ids.long = await workbench.seedRequestCollection('Long');
  for (let at = 0; at < LONG; at++) {
    const made = await workbench.rpc<Created>('createLocalRequest', {
      name: `long ${String(at).padStart(3, '0')}`,
      collectionUid: ids.long,
      seed: { method: 'GET', url: 'https://api.openheaders.io/v1', headers: [], params: [] },
    });
    expect(made.success, made.error).toBe(true);
    ids.longRequests.push(made.request!.uid);
  }
  await workbench.reload();
});

test.afterAll(async () => {
  await context?.close();
});

test('every row of a tree is one height and an empty container’s block four of them, in a wide sidebar and a narrow one', async () => {
  await openSection(/RULES$/);
  for (const id of [`col-${ids.staging}`, `col-${ids.checkout}`, `folder-${ids.chaos}`]) {
    await rows.expandIfCollapsed(id);
  }
  const sidebar = page.locator('.rules-sidebar').filter({ has: rows.row(`col-${ids.staging}`) });
  const slots = sidebar.locator('.tree-dnd-list > .tree-dnd-row');
  const emptyRows = sidebar.locator('.rules-sidebar-placeholder');
  const block = page.locator('.rules-sidebar-placeholder');
  const treeRows = slots.filter({ hasNot: block });
  const blockSlots = slots.filter({ has: block });
  await expect(emptyRows).toHaveCount(2);

  expect(await heightsOf(treeRows)).toEqual([ROW_HEIGHT]);
  expect(await heightsOf(blockSlots)).toEqual([BLOCK_ROWS * ROW_HEIGHT]);
  expect(await heightsOf(emptyRows)).toEqual([BLOCK_ROWS * ROW_HEIGHT]);

  const stagingEmpty = rows.row(`col-${ids.staging}-empty`);
  await expect(stagingEmpty.locator('.rules-sidebar-placeholder-title')).toHaveText('Collection is empty');
  await expect(stagingEmpty.locator('.rules-sidebar-placeholder-message')).toHaveText(
    'Add a rule or folder to get started.',
  );
  await expect(stagingEmpty.getByRole('button')).toHaveText(['Add rule', 'Add folder']);
  // The row after a block stands right under it: no place is lost or doubled.
  const blockBox = await stagingEmpty.boundingBox();
  const nextBox = await rows.row(`col-${ids.checkout}`).boundingBox();
  expect(Math.round((nextBox?.y ?? 0) - (blockBox?.y ?? 0))).toBe(BLOCK_ROWS * ROW_HEIGHT);

  // A narrow dock, as a person drags its edge to: what does not fit is cut, never wrapped.
  const narrow = await page.addStyleTag({ content: '.rules-sidebar { width: 180px !important; }' });
  expect(await heightsOf(treeRows)).toEqual([ROW_HEIGHT]);
  expect(await heightsOf(blockSlots)).toEqual([BLOCK_ROWS * ROW_HEIGHT]);
  expect(await heightsOf(emptyRows)).toEqual([BLOCK_ROWS * ROW_HEIGHT]);
  await narrow.evaluate((style) => style.remove());
});

test('a row dragged to the list’s bottom edge scrolls it under the held pointer, and lands at the far end', async () => {
  await workbench.showRequestsView();
  await workbench.collapseRightSidebar();
  await rows.expandIfCollapsed(`req-col-${ids.many}`);
  const first = rows.row(`request-${ids.requests[0]}`);
  const last = rows.row(`request-${ids.requests[MANY - 1]}`);
  await expect(first).toBeVisible();
  const scroller = page.locator('.tree-dnd-list').filter({ has: first }).locator('xpath=..');
  const scrolled = (): Promise<number> => scroller.evaluate((el) => el.scrollTop);
  const farthest = await scroller.evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(farthest).toBeGreaterThan(ROW_HEIGHT * 10);

  await first.hover();
  const from = (await first.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2 + 12, { steps: 4 });
  const edge = (await scroller.boundingBox())!;
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height - 6, { steps: 10 });

  await expect.poll(scrolled, { timeout: 20000 }).toBeGreaterThanOrEqual(farthest - 1);
  const to = (await last.boundingBox())!;
  await page.mouse.move(to.x + to.width / 2, to.y + to.height * 0.8, { steps: 6 });
  await page.mouse.move(to.x + to.width / 2 + 1, to.y + to.height * 0.8, { steps: 2 });
  await page.mouse.up();

  await rows.expectMovedToast(1);
  const ends = [`request-${ids.requests[MANY - 1]}`, `request-${ids.requests[0]}`];
  await expect.poll(() => rows.orderOf(ends)).toEqual(ends);
  // Right after the row it was dropped on: no row came between them.
  const all = await rows.order();
  expect(all.indexOf(ends[1])).toBe(all.indexOf(ends[0]) + 1);
});

test('a long list holds in the page the rows its scroller shows, in one box as tall as the list', async () => {
  await rows.expandIfCollapsed(`req-col-${ids.long}`);
  await expect(longRow(0)).toHaveCount(1);
  const scroller = await requestsScroller();
  await scrollListTo(scroller, 'top');
  const read = () =>
    scroller.evaluate((el) => {
      const box = el.querySelector('.rules-sidebar-rows');
      const slots = box === null ? [] : [...box.querySelectorAll(':scope > .tree-dnd-row')];
      return {
        viewport: el.clientHeight,
        scrollHeight: el.scrollHeight,
        boxHeight: box?.getBoundingClientRect().height ?? 0,
        slots: slots.length,
        heights: [...new Set(slots.map((slot) => slot.getBoundingClientRect().height))],
      };
    });

  // Two collections, each open: Many's requests, then Long's.
  const places = 2 + MANY + LONG;
  const atTop = await read();
  expect(atTop.boxHeight).toBe(places * ROW_HEIGHT);
  expect(atTop.scrollHeight).toBe(places * ROW_HEIGHT);
  expect(atTop.heights).toEqual([ROW_HEIGHT]);
  expect(atTop.slots).toBeLessThanOrEqual(Math.ceil((atTop.viewport + BEYOND) / ROW_HEIGHT));
  await expect(rows.row(`req-col-${ids.many}`)).toBeVisible();
  await expect(longRow(LONG - 1)).toHaveCount(0);

  await scrollListTo(scroller, 'bottom');
  await expect(longRow(LONG - 1)).toBeVisible();
  expect(await inView(longRow(LONG - 1))).toBe(true);
  await expect(rows.row(`request-${ids.requests[0]}`)).toHaveCount(0);
  const atBottom = await read();
  expect(atBottom.boxHeight).toBe(places * ROW_HEIGHT);
  expect(atBottom.heights).toEqual([ROW_HEIGHT]);
  expect(atBottom.slots).toBeLessThanOrEqual(Math.ceil((atBottom.viewport + BEYOND) / ROW_HEIGHT));
});

test('a row the keys walk to, a tab’s row and a search’s match are brought into view from wherever the list stood', async () => {
  const scroller = await requestsScroller();
  const steps = 45;

  // The keys: the cursor walks down past the scroller's bottom edge, and stays in view.
  await scrollListTo(scroller, longPlace(0));
  await longRow(0).click();
  for (let step = 0; step < steps; step++) await page.keyboard.press('ArrowDown');
  const cursor = requestsSidebar().locator('.rules-sidebar-item.focused');
  await expect(cursor).toHaveAttribute('data-item-id', `request-${ids.longRequests[steps]}`);
  expect(await inView(cursor)).toBe(true);
  expect(await inView(longRow(steps))).toBe(true);

  // A tab: the far request is opened from the list's end, then the first one's tab goes in front and back.
  await scrollListTo(scroller, 'bottom');
  await longRow(LONG - 5).click();
  const tabOf = (at: number): Locator => page.locator(`.rules-tab[data-tab-id="request-${ids.longRequests[at]}"]`);
  await tabOf(0).click();
  await expect(longRow(0)).toBeVisible();
  expect(await inView(longRow(0))).toBe(true);
  await expect(longRow(LONG - 5)).toHaveCount(0);
  await tabOf(LONG - 5).click();
  await expect(longRow(LONG - 5)).toBeVisible();
  expect(await inView(longRow(LONG - 5))).toBe(true);

  // A search: its first match is a row the list did not hold in the page.
  await scrollListTo(scroller, longPlace(0));
  await longRow(0).click();
  await expect(longRow(200)).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+f');
  const search = page.getByTestId('sidebar-search-bar').locator('input');
  await search.fill('long 200');
  await expect(longRow(200)).toBeVisible();
  expect(await inView(longRow(200))).toBe(true);
  await page.getByTestId('sidebar-search-close').click();
  await expect(page.getByTestId('sidebar-search-bar')).toHaveCount(0);
});

test('a row with an open menu and a row being renamed stay in the page when the list scrolls away', async () => {
  const scroller = await requestsScroller();
  const renameField = page.locator('.rules-sidebar-rename-input');
  const menu = page.locator('.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu-item');
  await scrollListTo(scroller, longPlace(0));
  await longRow(0).click();
  const held = longRow(2);
  const neighbour = longRow(3);

  await held.hover();
  await held.locator('.rules-sidebar-item-menu').click();
  await expect(menu.filter({ hasText: 'Rename' })).toBeVisible();
  await scrollListTo(scroller, 'bottom');
  await expect(longRow(LONG - 1)).toBeVisible();
  await expect(neighbour).toHaveCount(0);
  await expect(held).toHaveCount(1);

  await scrollListTo(scroller, longPlace(0));
  await expect(neighbour).toBeVisible();
  await expect(menu.filter({ hasText: 'Rename' })).toBeVisible();
  await menu.filter({ hasText: 'Rename' }).click();
  await expect(renameField).toBeFocused();
  await page.keyboard.type('renam');

  await scrollListTo(scroller, 'bottom');
  await expect(longRow(LONG - 1)).toBeVisible();
  await expect(neighbour).toHaveCount(0);
  await expect(renameField).toHaveValue('renam');
  await expect(renameField).toBeFocused();

  // A letter typed while the field is out of view lands in it; the row is at its own place when the list comes back.
  await page.keyboard.type('e');
  await expect(renameField).toHaveValue('rename');
  await scrollListTo(scroller, longPlace(0));
  await expect(neighbour).toBeVisible();
  expect(await inView(renameField)).toBe(true);
  await expect(renameField).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(renameField).toHaveCount(0);
  await scrollListTo(scroller, 'bottom');
  await expect(longRow(LONG - 1)).toBeVisible();
  await expect(held).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test('the rows of a list no drag moves are one height too, in one box as tall as the list', async () => {
  await openSection(/SPECS$/);
  const sidebar = requestsSidebar();
  const slots = sidebar.locator('.rules-sidebar-rows > .rules-sidebar-row-slot');
  await expect(slots.first()).toBeVisible();
  expect(await heightsOf(slots)).toEqual([ROW_HEIGHT]);
  expect(await heightsOf(slots.locator(':scope > .rules-sidebar-item'))).toEqual([ROW_HEIGHT]);
  const plain = sidebar.locator('.rules-sidebar-rows:not(.tree-dnd-list)');
  const boxes = await plain.evaluateAll((els) =>
    els.map((el) => [
      el.getBoundingClientRect().height,
      el.querySelectorAll(':scope > .rules-sidebar-row-slot').length,
    ]),
  );
  for (const [height, count] of boxes) expect(height).toBe(count * ROW_HEIGHT);
});

test('no page error across the suite', () => {
  expect(pageErrors).toEqual([]);
});
