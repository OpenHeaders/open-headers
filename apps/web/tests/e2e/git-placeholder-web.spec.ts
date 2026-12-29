/**
 * The top bar's git placeholder in the built tab behind a built server —
 * a host with no git of its own, so the mark stands for every workspace
 * and its card says where git is.
 *
 *   G1  A member's bar holds the placeholder, named Git, beside the
 *       workspace switcher. A press opens the card under the Git
 *       window's own name, with the desktop app's download and no way
 *       to Administration.
 *   G2  An administrator's card leads to Administration › Git first: a
 *       press opens that page and the card is gone.
 *   G3  The bar makes room by what it holds, at every window width: the
 *       right-hand controls stay clear of the settings gear beside a
 *       full search box, and the title leaves only where it would not
 *       fit — never at a width of the window's.
 *
 * Requires builds: `pnpm turbo build --filter=@openheaders/daemon` and
 * `pnpm turbo build --filter=@openheaders/web`. It dials no playground.
 */

import { expect, type Locator, type Page, test } from '@playwright/test';
import { type ServedServer, startServedServer } from './fixtures/served-server';
import { type InvitedPerson, signInOnNewDevice } from './fixtures/served-tab';

// Port etiquette: off every other suite's server port.
const SERVER_PORT = 24737;

const JOHN: InvitedPerson = { name: 'John Doe', email: 'john.doe@openheaders.io', password: 'john-first-password' };
const JANE: InvitedPerson = { name: 'Jane Doe', email: 'jane.doe@openheaders.io', password: 'jane-first-password' };

let server: ServedServer;

const placeholder = (on: Page): Locator => on.getByTestId('git-branch-placeholder');
const card = (on: Page): Locator => on.getByTestId('git-branch-placeholder-card');

interface BarReading {
  fit: string | null;
  /** How far the right-hand controls reach into the gear's track. */
  intoGear: number;
  search: number;
  titleShown: boolean;
  /** What the row would need with its title in it, beside a full search box. */
  wholeRow: number;
  available: number;
}

function readBar(on: Page): Promise<BarReading> {
  return on.evaluate(() => {
    const bar = document.querySelector('.rules-topbar') as HTMLElement;
    const left = bar.querySelector('.rules-topbar-left') as HTMLElement;
    const right = bar.querySelector('.rules-topbar-right') as HTMLElement;
    const title = bar.querySelector('.rules-topbar-title-full') as HTMLElement;
    const gear = bar.lastElementChild as HTMLElement;
    const titleShown = getComputedStyle(title).visibility === 'visible' && title.getBoundingClientRect().width > 0;
    const controls = Array.from(right.children).map((child) => child.getBoundingClientRect());
    const reach = Math.max(...controls.map((box) => box.right));
    const rightWidth = reach - Math.min(...controls.map((box) => box.left)) + 8;
    const titleWidth = title.getBoundingClientRect().width + Number.parseFloat(getComputedStyle(left).columnGap);
    const leftWidth = left.getBoundingClientRect().width - (titleShown ? titleWidth : 0);
    const rails =
      (bar.firstElementChild as HTMLElement).getBoundingClientRect().width + gear.getBoundingClientRect().width;
    return {
      fit: bar.getAttribute('data-fit'),
      intoGear: Math.round(reach - gear.getBoundingClientRect().left),
      search: Math.round((bar.querySelector('.rules-topbar-search') as HTMLElement).getBoundingClientRect().width),
      titleShown,
      wholeRow: Math.round(rails + leftWidth + titleWidth + 280 + rightWidth),
      available: bar.clientWidth,
    };
  });
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  server = await startServedServer({ port: SERVER_PORT, label: 'git-placeholder-web' });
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
  await server.admin({
    type: 'oh.daemon.users.create',
    displayName: JANE.name,
    email: JANE.email,
    password: JANE.password,
    grants: [{ workspaceId, role: 'editor' }],
  });
});

test.afterAll(async () => {
  await server?.stop();
  if (server && test.info().status !== test.info().expectedStatus) console.log(`server log:\n${server.log()}`);
});

test('G1 — a member’s bar holds the placeholder, and its card says git is in the desktop app', async ({ browser }) => {
  const page = await signInOnNewDevice(browser, server.origin, JANE);
  await expect(placeholder(page)).toHaveText('Git');
  await expect(page.getByTestId('git-branch-widget')).toHaveCount(0);

  await placeholder(page).click();
  await expect(card(page)).toContainText('Git · Version Control');
  await expect(card(page).getByTestId('desktop-teaser-cta')).toHaveText('Download the desktop app');
  await expect(card(page).getByTestId('git-branch-placeholder-administration')).toHaveCount(0);
  await page.context().close();
});

test('G2 — an administrator’s card opens Administration › Git', async ({ browser }) => {
  const page = await signInOnNewDevice(browser, server.origin, JOHN);
  await placeholder(page).click();
  const open = card(page).getByTestId('git-branch-placeholder-administration');
  await expect(open).toHaveText('Open Administration › Git');
  await expect(card(page).getByTestId('desktop-teaser-cta')).toHaveCount(0);

  await open.click();
  await expect(page.getByTestId('server-admin-git')).toBeVisible();
  await expect(card(page)).toBeHidden();
  await page.context().close();
});

test('G3 — the bar makes room by what it holds: no control under the gear, the title gone only where it would not fit', async ({
  browser,
}) => {
  const page = await signInOnNewDevice(browser, server.origin, JOHN);
  await expect(placeholder(page)).toBeVisible();
  const faces = ['full', 'no-title', 'compact'];
  let narrowest = 0;
  for (const width of [1600, 1440, 1320, 1280, 1240, 1200, 1100, 1000, 900, 800, 700]) {
    await page.setViewportSize({ width, height: 760 });
    await expect.poll(async () => (await readBar(page)).available).toBe(width);
    await page.waitForTimeout(150);
    const bar = await readBar(page);
    const face = faces.indexOf(bar.fit ?? '');
    expect(face, `${width}: a face`).toBeGreaterThanOrEqual(narrowest);
    narrowest = face;
    expect(bar.titleShown, `${width}: the title`).toBe(bar.fit === 'full');
    if (bar.fit === 'compact') continue;
    expect(bar.intoGear, `${width}: into the gear`).toBeLessThanOrEqual(0);
    expect(bar.search, `${width}: the search box`).toBe(280);
    if (bar.fit === 'no-title') expect(bar.wholeRow + 24, `${width}: the whole row`).toBeGreaterThan(bar.available);
    else expect(bar.wholeRow, `${width}: the whole row`).toBeLessThanOrEqual(bar.available);
  }
  expect((await readBar(page)).fit).toBe('compact');
  await page.setViewportSize({ width: 1600, height: 760 });
  await expect.poll(async () => (await readBar(page)).fit).toBe('full');
  await page.context().close();
});
