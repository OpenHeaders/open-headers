/**
 * A person's side of a served tab: a browser profile of their own on the
 * server's address, signed in at its gate with the Workbench mounted, and
 * the Workbench steps a spec takes there.
 *
 * Each profile is a device of its own — its storage, its copy of the
 * workspace, its wire to the server — so two profiles are two people, or
 * one person on two devices.
 */

import { type Browser, expect, type Page } from '@playwright/test';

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

/** What a device keeps of a workspace it trusts: nothing held. */
const NOTHING_HELD = { workspaceHeld: false, heldCollections: [] };

/**
 * Trust, on this device, the workspaces its join brought. A served tab
 * holds every workspace its server sends down until the person there
 * trusts it, and no surface draws that yet: the record is read in the
 * tab's own storage — each one must stand held whole — written trusted,
 * and the tab loaded again, since it reads its storage once at boot.
 */
export async function trustWorkspacesJoined(page: Page, workspaceIds: readonly string[]): Promise<void> {
  const keys = workspaceIds.map((id) => `oh.ws.${id}.arrivalTrust`);
  const stored = (): Promise<unknown[]> =>
    page.evaluate(async (wanted) => {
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
    }, keys);
  await expect
    .poll(stored, { timeout: 15_000 })
    .toEqual(keys.map(() => ({ workspaceHeld: true, heldCollections: [] })));

  await page.evaluate(
    async ({ wanted, trusted }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open('oh.host-storage');
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      try {
        const tx = db.transaction('kv', 'readwrite');
        for (const key of wanted) tx.objectStore('kv').put({ key, value: trusted });
        await new Promise<void>((resolve, reject) => {
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      } finally {
        db.close();
      }
    },
    { wanted: keys, trusted: NOTHING_HELD },
  );
  await page.reload();
  await expect(page.getByRole('button', SETTINGS_MENU)).toBeVisible({ timeout: 10_000 });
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
