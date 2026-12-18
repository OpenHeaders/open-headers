/**
 * A second, small extension that says whether the `extraHeaders` opt-in
 * stands in the browser, with no timing.
 *
 * The browser hands a preflight to a webRequest listener that has not
 * opted in only while some listener has, in whichever extension. So a
 * watcher with one plain listener, loaded beside the built extension, is
 * handed a preflight exactly while the opt-in stands. It writes what it
 * is handed to its session storage: a stopped worker loses nothing, and
 * the next one answers for it.
 */

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { BrowserContext, Worker } from '@playwright/test';

const WATCHER_NAME = 'Header opt-in watcher';

const WATCHER_MANIFEST = {
  manifest_version: 3,
  name: WATCHER_NAME,
  version: '1.0',
  host_permissions: ['<all_urls>'],
  permissions: ['webRequest', 'storage'],
  background: { service_worker: 'worker.js' },
};

const WATCHER_WORKER = `chrome.webRequest.onBeforeRequest.addListener((details) => {
  const url = new URL(details.url);
  chrome.storage.session.set({ [details.method + ' ' + url.pathname + url.search]: true });
}, { urls: ['<all_urls>'] });
`;

/** Write the watcher to a folder of its own, for the launch. `remove` deletes it. */
export function writeHeaderOptInWatcher(): { folder: string; remove: () => void } {
  const folder = mkdtempSync(path.join(tmpdir(), 'oh-header-opt-in-watcher-'));
  writeFileSync(path.join(folder, 'manifest.json'), JSON.stringify(WATCHER_MANIFEST));
  writeFileSync(path.join(folder, 'worker.js'), WATCHER_WORKER);
  return { folder, remove: () => rmSync(folder, { recursive: true, force: true }) };
}

/** The live worker of the watcher or of the built extension; one that was stopped is back with its next event. */
async function liveWorker(context: BrowserContext, ofWatcher: boolean): Promise<Worker> {
  for (let attempt = 0; attempt < 60; attempt++) {
    for (const worker of context.serviceWorkers()) {
      const name = await worker.evaluate(() => chrome.runtime.getManifest().name).catch(() => undefined);
      if (name !== undefined && (name === WATCHER_NAME) === ofWatcher) return worker;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`no live worker of ${ofWatcher ? 'the watcher' : 'the built extension'}`);
}

/** The built extension's worker, as it lives now. */
export function builtExtensionWorker(context: BrowserContext): Promise<Worker> {
  return liveWorker(context, false);
}

/** Whether the watcher was handed the request, e.g. `OPTIONS` of `/ruler?mark`. */
export async function wasWatcherHanded(
  context: BrowserContext,
  method: string,
  pathAndSearch: string,
): Promise<boolean> {
  const key = `${method} ${pathAndSearch}`;
  const worker = await liveWorker(context, true);
  return worker.evaluate(async (wanted) => (await chrome.storage.session.get(wanted))[wanted] === true, key);
}
