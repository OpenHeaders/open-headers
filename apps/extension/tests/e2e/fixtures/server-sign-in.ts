/**
 * The workbench's side of signing in to an OpenHeaders Server: the built
 * extension in a browser of its own, its workbench tab, and the steps a
 * person takes on Settings' Sync page — open the row in progress on the
 * server's address, sign in on the server's own page, land a connected
 * row.
 *
 * Requires the extension's `dist/chrome`.
 */

import { type BrowserContext, expect, type Locator, type Page, type Worker } from '@playwright/test';
import { launchExtensionContext } from './launch-extension';

export interface WorkbenchSession {
  readonly context: BrowserContext;
  readonly extensionId: string;
  /** The workbench tab. */
  readonly page: Page;
}

/** What an administrator tells a person they admitted, verbatim. */
export interface InvitedPerson {
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

/** Launch the extension on a throwaway profile and open its workbench. */
export async function openWorkbench(extensionPath: string): Promise<WorkbenchSession> {
  const context = await launchExtensionContext('', extensionPath);
  const bootWorker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const extensionId = bootWorker.url().split('/')[2];

  const page = await context.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.log(`[workbench console.error] ${msg.text()}`);
  });
  page.on('pageerror', (err) => console.log(`[workbench pageerror] ${err.message}`));
  await page.goto(`chrome-extension://${extensionId}/workbench.html`);
  await page.waitForFunction(() => {
    const root = document.getElementById('root');
    return root !== null && root.children.length > 0;
  });
  return { context, extensionId, page };
}

/** The newest extension service worker — MV3 restarts invalidate older handles. */
export async function latestWorker(session: WorkbenchSession): Promise<Worker> {
  const existing = session.context.serviceWorkers().at(-1);
  if (existing) return existing;
  const waiter = session.context.waitForEvent('serviceworker', { timeout: 5_000 }).catch(() => null);
  await session.page
    .evaluate(() => {
      void chrome.runtime.sendMessage({ type: 'oh-e2e-wake' }).catch(() => undefined);
    })
    .catch(() => undefined);
  const woken = session.context.serviceWorkers().at(-1) ?? (await waiter);
  if (!woken) throw new Error('no extension service worker');
  return woken;
}

/** Deliver a workspace intent to the open workbench tab (the settings opener). */
export async function deliverIntent(session: WorkbenchSession, intent: object): Promise<void> {
  await (await latestWorker(session)).evaluate(
    async ({ url, intent }: { url: string; intent: object }) => {
      const tabs: chrome.tabs.Tab[] = await new Promise((resolve) => {
        chrome.tabs.query({ url: `${url}*` }, (found) => resolve(found));
      });
      const tabId = tabs[0]?.id;
      if (typeof tabId !== 'number') return;
      try {
        await new Promise<void>((resolve) => {
          chrome.tabs.sendMessage(tabId, { type: 'workspace-intent', intent }, () => {
            void chrome.runtime.lastError;
            resolve();
          });
        });
      } catch {
        // Listener doesn't respond; the message was delivered.
      }
    },
    { url: `chrome-extension://${session.extensionId}/workbench.html`, intent },
  );
}

export async function openBackendSettings(session: WorkbenchSession): Promise<void> {
  await deliverIntent(session, { kind: 'open-settings', target: { categoryId: 'backendConnections' } });
  await expect(session.page.getByRole('button', { name: 'Sign in to a server…' })).toBeVisible();
}

export async function closeSettings(session: WorkbenchSession): Promise<void> {
  // The settings modal's header close button carries the icon's name
  // (Esc needs in-modal focus; the mask ignores clicks).
  await session.page.locator('.settings-modal').getByRole('button', { name: 'close', exact: true }).click();
  await expect(session.page.getByRole('button', { name: 'Sign in to a server…' })).toBeHidden();
}

/**
 * Open the row in progress on `address` — one string, as the admin
 * would say it: host:port — and wait for the server's page to answer
 * it. The address is asked after the typing pause, with no dial of the
 * socket: the row says an OpenHeaders Server answers, and how a person
 * signs in there. Returns the row.
 */
export async function openRowAtServer(session: WorkbenchSession, address: string): Promise<Locator> {
  await session.page.getByRole('button', { name: 'Sign in to a server…' }).click();
  const draft = session.page.getByTestId('synced-draft-row');
  await draft.getByRole('textbox', { name: 'Server address', exact: true }).fill(address);
  await expect(draft.getByText('OpenHeaders Server')).toBeVisible();
  await expect(draft.getByText('You sign in on its page, with your own account.')).toBeVisible();
  return draft;
}

/** One Synced-with row, keyed by the address it reads back. */
export function syncedRow(session: WorkbenchSession, address: string): Locator {
  return session.page.getByTestId('synced-row').filter({ hasText: address });
}

/**
 * The whole sign-in as a person does it: the row in progress on the
 * server's address, Enter, the email and password on the server's own
 * page, Approve — and the listed row reading Connected. `address` is
 * host:port.
 */
export async function signInToServer(session: WorkbenchSession, address: string, person: InvitedPerson): Promise<void> {
  await openBackendSettings(session);
  const draft = await openRowAtServer(session, address);
  const addressField = draft.getByRole('textbox', { name: 'Server address', exact: true });
  const [consentPage] = await Promise.all([session.context.waitForEvent('page'), addressField.press('Enter')]);
  await consentPage.waitForLoadState();
  await expect(consentPage.getByRole('heading', { name: 'Approve this device?' })).toBeVisible();
  await consentPage.fill('input[name=email]', person.email);
  await consentPage.fill('input[name=password]', person.password);
  await Promise.all([
    consentPage.waitForEvent('close', { timeout: 5_000 }),
    consentPage.getByRole('button', { name: 'Approve' }).click(),
  ]);
  await expect(draft).toHaveCount(0, { timeout: 20_000 });
  await expect(syncedRow(session, `http://${address}`).getByText('Connected', { exact: true })).toBeVisible();
}

/**
 * Cut or restore the wire to a signed-in server: Connect / Disconnect on
 * its row's ⋯ menu, in Settings' Sync page. `address` is host:port.
 */
export async function setServerRowConnected(session: WorkbenchSession, address: string, on: boolean): Promise<void> {
  await openBackendSettings(session);
  const row = syncedRow(session, `http://${address}`);
  await row.getByTestId('synced-row-menu').click();
  await session.page.getByRole('menuitem', { name: on ? 'Connect' : 'Disconnect', exact: true }).click();
  await expect(row.getByText(on ? 'Connected' : 'Off', { exact: true })).toBeVisible({ timeout: 10_000 });
  await closeSettings(session);
}

/** Switch this tab to the workspace a signed-in server shares — the switcher's row under the server's own header. */
export async function switchToServerWorkspace(session: WorkbenchSession): Promise<void> {
  const { page } = session;
  // A toast can sit over the trigger, and a hovered toast never expires: park the mouse away first.
  await page.mouse.move(0, 0);
  await expect(page.locator('.ant-message-notice')).toHaveCount(0, { timeout: 5_000 });
  // The trigger's left edge — its centre is the Org badge, whose tooltip swallows the click.
  await page.getByRole('button', { name: /is editing workspace/ }).click({ position: { x: 12, y: 12 } });
  await expect(page.getByPlaceholder('Search workspaces…')).toBeVisible();
  await page
    .getByRole('button', { name: /^Switch to / })
    .filter({ hasText: '· server' })
    .click();
  await expect(page.getByPlaceholder('Search workspaces…')).toBeHidden();
}
