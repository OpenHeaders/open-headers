/**
 * Sidebar tree rows e2e — what a tree's rows are in a real layout, where
 * a unit suite has none:
 *
 *   - every row of a tree is one height, the row an open, empty container
 *     shows too, in a wide sidebar and in a narrow one; that row reads
 *     its title and a short word a thing to add, named in full at a hover;
 *   - a row dragged to the list's bottom edge scrolls the list under the
 *     held pointer, and lands on the row it is dropped on at the far end
 *     — the row under the pointer is read off the list, so the rows that
 *     came into view on the way are places to land.
 */

import path from 'node:path';
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';
import { launchExtensionContext } from './fixtures/launch-extension';
import { TreeRows } from './pages/tree-rows';
import { WorkbenchPage } from './pages/workbench-page';

const extensionPath = path.resolve(__dirname, '../../dist/chrome');

/** The tree's one row height (`tree-geometry.ts`). */
const ROW_HEIGHT = 22;
/** More requests than a sidebar section shows at once, so the list scrolls. */
const MANY = 60;

let context: BrowserContext;
let page: Page;
let workbench: WorkbenchPage;
let rows: TreeRows;
const pageErrors: string[] = [];

const ids = { staging: '', checkout: '', chaos: '', many: '', requests: [] as string[] };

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
  await workbench.reload();
});

test.afterAll(async () => {
  await context?.close();
});

test('every row of a tree is one height, an empty container’s row too, in a wide sidebar and a narrow one', async () => {
  await openSection(/RULES$/);
  for (const id of [`col-${ids.staging}`, `col-${ids.checkout}`, `folder-${ids.chaos}`]) {
    await rows.expandIfCollapsed(id);
  }
  const sidebar = page.locator('.rules-sidebar').filter({ has: rows.row(`col-${ids.staging}`) });
  const treeRows = sidebar.locator('.tree-dnd-list > .tree-dnd-row');
  const emptyRows = sidebar.locator('.rules-sidebar-placeholder');
  await expect(emptyRows).toHaveCount(2);

  expect(await heightsOf(treeRows)).toEqual([ROW_HEIGHT]);
  expect(await heightsOf(emptyRows)).toEqual([ROW_HEIGHT]);

  const stagingEmpty = rows.row(`col-${ids.staging}-empty`);
  await expect(stagingEmpty.locator('.rules-sidebar-placeholder-title')).toHaveText('Collection is empty');
  await expect(stagingEmpty.getByRole('button')).toHaveText(['Rule', 'Folder']);
  await expect(stagingEmpty.getByRole('button', { name: 'Add rule' })).toBeVisible();
  await expect(stagingEmpty.getByRole('button', { name: 'Add folder' })).toBeVisible();

  // A narrow dock, as a person drags its edge to: what does not fit is cut, never wrapped.
  const narrow = await page.addStyleTag({ content: '.rules-sidebar { width: 180px !important; }' });
  expect(await heightsOf(treeRows)).toEqual([ROW_HEIGHT]);
  expect(await heightsOf(emptyRows)).toEqual([ROW_HEIGHT]);
  await narrow.evaluate((style) => style.remove());
});

test('a row dragged to the list’s bottom edge scrolls it under the held pointer, and lands at the far end', async () => {
  await workbench.showRequestsView();
  await workbench.collapseRightSidebar();
  await rows.expandIfCollapsed(`req-col-${ids.many}`);
  const first = rows.row(`request-${ids.requests[0]}`);
  const last = rows.row(`request-${ids.requests[MANY - 1]}`);
  await expect(last).toHaveCount(1);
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

test('no page error across the suite', () => {
  expect(pageErrors).toEqual([]);
});
