/**
 * A person's side of a served tab: a browser profile of their own on the
 * server's address, signed in at its gate with the Workbench mounted, and
 * the Workbench steps a spec takes there.
 *
 * Each profile is a device of its own — its storage, its copy of the
 * workspace, its wire to the server — so two profiles are two people, or
 * one person on two devices.
 */

import { type Browser, expect, type Locator, type Page } from '@playwright/test';

const EMAIL_INPUT = 'input[data-testid=login-gate-email], [data-testid=login-gate-email] input';
const PASSWORD_INPUT = 'input[data-testid=login-gate-password], [data-testid=login-gate-password] input';

/** What an administrator tells a person they admitted, verbatim. */
export interface InvitedPerson {
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

/** Open a fresh profile on the server's address and sign `person` in at the gate; the tab, its Workbench mounted. */
export async function signInOnNewDevice(browser: Browser, origin: string, person: InvitedPerson): Promise<Page> {
  // The specs pin the Workbench's English sentences, whatever this machine speaks.
  const context = await browser.newContext({ locale: 'en-US' });
  const page = await context.newPage();
  await page.goto(origin);
  await page.waitForSelector(EMAIL_INPUT);
  await page.fill(PASSWORD_INPUT, person.password);
  await page.fill(EMAIL_INPUT, person.email);
  await page.press(EMAIL_INPUT, 'Enter');
  await expect(page.getByRole('button', SETTINGS_MENU)).toBeVisible({ timeout: 10_000 });
  return page;
}

const SETTINGS_MENU = { name: 'Settings menu' };

/**
 * Take a signed-in tab offline with no wire to its server. The browser's
 * offline switch alone leaves the tab's open socket up, and a write made
 * then is sent: so the tab is reloaded onto the shell its service worker
 * keeps, where it stands signed in and every write waits in its queue.
 */
export async function reloadOffline(page: Page): Promise<void> {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await page.context().setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', SETTINGS_MENU)).toBeVisible({ timeout: 10_000 });
}

/** What a device keeps of a workspace a join brought it, until the person there trusts it. */
const HELD_WHOLE = { workspaceHeld: true, heldCollections: [] };

/**
 * Trust, on this device, the workspaces its join brought. A served tab
 * holds every workspace its server sends down until the person there
 * trusts it, and no surface draws that yet: the record is read in the
 * tab's own storage — each one must stand held whole — and each is
 * trusted through the tab's own channel, as the grant will.
 */
export async function trustWorkspacesJoined(page: Page, workspaceIds: readonly string[]): Promise<void> {
  const keys = workspaceIds.map((id) => `oh.ws.${id}.arrivalTrust`);
  await expect.poll(() => storedInTab(page, keys), { timeout: 15_000 }).toEqual(keys.map(() => HELD_WHOLE));

  for (const workspaceId of workspaceIds) {
    expect(await invokeTab(page, { type: 'oh.arrivalTrust.trustWorkspace', workspaceId })).toEqual({ success: true });
  }
}

/** What the tab's own storage keeps under each key, in order; `null` where it keeps nothing. */
export async function storedInTab(page: Page, keys: readonly string[]): Promise<unknown[]> {
  return page.evaluate(
    async (wanted) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open('oh.host-storage');
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      try {
        const store = db.transaction('kv', 'readonly').objectStore('kv');
        return await Promise.all(
          wanted.map(
            (key) =>
              new Promise<unknown>((resolve, reject) => {
                const read = store.get(key);
                read.onsuccess = () => resolve((read.result as { value?: unknown } | undefined)?.value ?? null);
                read.onerror = () => reject(read.error);
              }),
          ),
        );
      } finally {
        db.close();
      }
    },
    [...keys],
  );
}

/**
 * The scope of each write the tab holds unsent: a workspace's id, or the
 * workspace list's own scope. Read only once the tab has made its queue —
 * opening the database ahead of the tab would make it, empty of its store.
 */
export async function unsentInTab(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const made = await indexedDB.databases();
    if (!made.some((database) => database.name === 'oh.sync.pending-out')) return [];
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('oh.sync.pending-out');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      const read = db.transaction('entries', 'readonly').objectStore('entries').getAll();
      const entries = await new Promise<Array<{ workspaceId: string }>>((resolve, reject) => {
        read.onsuccess = () => resolve(read.result);
        read.onerror = () => reject(read.error);
      });
      return entries.map((entry) => entry.workspaceId);
    } finally {
      db.close();
    }
  });
}

/** One call through the tab's own RPC dispatch, by its `window.oh.invoke` handle; what the channel answered. */
export async function invokeTab<T>(page: Page, message: Record<string, unknown>): Promise<T> {
  return (await page.evaluate(async (sent) => {
    const bridge = (window as unknown as { oh: { invoke(m: Record<string, unknown>): Promise<unknown> } }).oh;
    return await bridge.invoke(sent);
  }, message)) as T;
}

/** Open the API Requests tool window, state-driven: the strip's tab, then its section. */
export async function showRequestsView(page: Page): Promise<void> {
  const viewTab = page.locator('[data-tool-window="api-requests"]').first();
  if ((await viewTab.getAttribute('aria-selected')) !== 'true') await viewTab.click();
  const sectionHeader = page
    .getByRole('button', { name: /REQUESTS/ })
    .filter({ visible: true })
    .first();
  await sectionHeader.waitFor({ state: 'visible', timeout: 10_000 });
  if ((await sectionHeader.getAttribute('aria-expanded')) !== 'true') await sectionHeader.click();
}

/** Open a saved request's editor by its row, once it has replicated down — its collection expanded first if the row is hidden. */
export async function openRequest(page: Page, uid: string): Promise<void> {
  const row = page.locator(`[data-item-id="request-${uid}"]`);
  const collections = page.locator('[data-item-id^="req-col-"]').filter({ visible: true });
  await row.or(collections.first()).first().waitFor({ state: 'visible', timeout: 15_000 });
  const count = await collections.count();
  for (let index = 0; index < count; index += 1) {
    if (await row.isVisible().catch(() => false)) break;
    await collections.nth(index).click();
    await row.waitFor({ state: 'visible', timeout: 1_000 }).catch(() => {});
  }
  await row.waitFor({ state: 'visible', timeout: 3_000 });
  await row.scrollIntoViewIfNeeded();
  await row.click();
}

async function boxOf(row: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await row.boundingBox();
  if (box === null) throw new Error('the row has no box to drag by');
  return box;
}

/**
 * Drag a sidebar row onto another's band (0 its top edge, 1 its bottom) as a hand does: a press, a first move
 * past the drag's threshold, a glide onto the band, and a last move to where the target stands once the rows
 * have shifted under the pointer.
 */
export async function dragOnto(page: Page, source: Locator, target: Locator, band: number): Promise<void> {
  await source.hover();
  const from = await boxOf(source);
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2 + 12, { steps: 4 });
  const to = await boxOf(target);
  await page.mouse.move(to.x + to.width / 2, to.y + to.height * band, { steps: 8 });
  await page.waitForTimeout(150);
  const settled = await boxOf(target);
  await page.mouse.move(settled.x + settled.width / 2 + 1, settled.y + settled.height * band, { steps: 3 });
  await page.mouse.up();
}

/** Open the Workflows tool window, state-driven: the strip's tab, then its section. */
export async function showWorkflowsView(page: Page): Promise<void> {
  const viewTab = page.locator('[data-tool-window="workflows"][role="tab"]').first();
  if ((await viewTab.getAttribute('aria-selected')) !== 'true') await viewTab.click();
  const sectionHeader = page
    .getByRole('button', { name: /WORKFLOWS/ })
    .filter({ visible: true })
    .first();
  await sectionHeader.waitFor({ state: 'visible', timeout: 10_000 });
  if ((await sectionHeader.getAttribute('aria-expanded')) !== 'true') await sectionHeader.click();
}

function firstEditor(page: Page) {
  return page.locator('.monaco-editor').filter({ visible: true }).first();
}

/** The text of the tab's first visible editor — a short one, whole in view. The editor draws a space as a no-break one. */
export async function editorText(page: Page): Promise<string> {
  return (await firstEditor(page).locator('.view-lines').innerText()).replace(/ /g, ' ');
}

/**
 * Replace the text of the tab's first visible editor with ONE line, as one insert — typed keys would have the
 * editor close each bracket — and dismiss the suggestions the insert opened, which a later click could accept.
 */
export async function replaceEditorText(page: Page, text: string): Promise<void> {
  await firstEditor(page).click();
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
  await page.keyboard.press('Backspace');
  await page.keyboard.insertText(text);
  await page.keyboard.press('Escape');
}

/** Collapse the right sidebar until it stays collapsed — its layout hydrates after first paint. */
export async function collapseRightSidebar(page: Page): Promise<void> {
  const region = page.locator('[data-region="right"]');
  const toggle = page.getByRole('button', { name: 'Right sidebar' });
  let settled = 0;
  for (let attempt = 0; attempt < 20; attempt++) {
    if (await region.isVisible().catch(() => false)) {
      settled = 0;
      await toggle.click();
    } else if (++settled >= 2) return;
    await page.waitForTimeout(500);
  }
}
