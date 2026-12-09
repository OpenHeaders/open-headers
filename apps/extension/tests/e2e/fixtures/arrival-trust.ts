/**
 * Trust at arrival in a driven extension: the extension holds every
 * workspace a back end sends down until the person at the browser trusts
 * it, and no surface draws that yet. A spec that runs a joined
 * workspace's scripts, or reads this device's secrets for it, trusts it
 * here first, through the extension's own channel, as the grant will.
 */

import { expect, type Page } from '@playwright/test';

const HELD_WHOLE = { workspaceHeld: true, heldCollections: [] };

const recordKey = (workspaceId: string) => `oh.ws.${workspaceId}.arrivalTrust`;

/**
 * Trust, on this device, the workspaces its join brought: each one's
 * record must stand held whole in the extension's storage, and each is
 * trusted by a message to the worker. `page` is any page of the
 * extension's own.
 */
export async function trustWorkspacesJoined(page: Page, workspaceIds: readonly string[]): Promise<void> {
  const keys = workspaceIds.map(recordKey);
  const stored = (): Promise<unknown[]> =>
    page.evaluate(
      (wanted) =>
        new Promise<unknown[]>((resolve) => {
          chrome.storage.local.get(wanted, (items) => resolve(wanted.map((key) => items[key] ?? null)));
        }),
      keys,
    );
  await expect.poll(stored, { timeout: 15_000 }).toEqual(keys.map(() => HELD_WHOLE));

  for (const workspaceId of workspaceIds) {
    const answer = await page.evaluate(
      (id) =>
        new Promise<unknown>((resolve) => {
          chrome.runtime.sendMessage({ type: 'oh.arrivalTrust.trustWorkspace', workspaceId: id }, resolve);
        }),
      workspaceId,
    );
    expect(answer).toEqual({ success: true });
  }
}
