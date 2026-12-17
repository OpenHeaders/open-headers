/**
 * The rule matrix's hands: a browser with the extension, the playground that
 * serves every host of the matrix, rules by the production write path, a page
 * given its list of requests, and what came of each read from both ends.
 */

import path from 'node:path';
import { type BrowserContext, expect, type Page, type Worker } from '@playwright/test';
import { WorkbenchPage } from '../pages/workbench-page';
import { launchExtensionContext } from './launch-extension';
import {
  type Arrival,
  type Item,
  type Mode,
  PAGE_HOST,
  type PageSaw,
  type RuleSpec,
  SECOND_PORT,
} from './rule-matrix-cells';

/** The build under test: another one's matrix is run by naming it. */
export const EXTENSION_PATH = path.resolve(
  process.env.OH_MATRIX_EXT ?? path.resolve(__dirname, '../../../dist/chrome'),
);

const PLAYGROUND = 'http://127.0.0.1:3000';
const IMPORT_SIZE = 100;

/** Every host of the web is the playground, in the browser under test alone. */
export const HOSTS_RULE = `MAP *:80 127.0.0.1:3000, MAP *:${SECOND_PORT} 127.0.0.1:3000, EXCLUDE localhost, EXCLUDE 127.0.0.1`;

interface ImportResult {
  ok: boolean;
  error?: string;
  rules?: Array<{ uid: string; name: string; complete: boolean }>;
}

export interface Told {
  seen: Record<string, PageSaw>;
  log: Record<string, Arrival[]>;
  /** How often the popup counts each rule on the page, by uid. */
  counts: Record<string, number>;
  /** What the page's console said that a blocked request does not explain. */
  errors: string[];
}

export class MatrixRig {
  private written = 0;

  private constructor(
    readonly context: BrowserContext,
    readonly workbench: WorkbenchPage,
    readonly workbenchPage: Page,
    readonly extensionId: string,
  ) {}

  static async launch(extraArgs: string[] = []): Promise<MatrixRig> {
    const context = await launchExtensionContext('', EXTENSION_PATH, [
      ...(extraArgs.length > 0 ? extraArgs : [`--host-resolver-rules=${HOSTS_RULE}`]),
    ]);
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    const extensionId = worker.url().split('/')[2] as string;
    const workbenchPage = await context.newPage();
    const workbench = await WorkbenchPage.open(workbenchPage, extensionId);
    await workbenchPage.evaluate(() =>
      chrome.storage.local.set({ __oh_parity_hook__: true, 'oh.settings.user': { 'inspection.cdpEnabled': true } }),
    );
    // From here the extension is driven from a page that shows nothing: an open
    // Workbench draws its lists anew at each of thousands of writes.
    const rig = new MatrixRig(context, workbench, workbenchPage, extensionId);
    await rig.importRules([]);
    await workbenchPage.goto(`chrome-extension://${extensionId}/manifest.json`);
    return rig;
  }

  async worker(): Promise<Worker> {
    return this.context.serviceWorkers().at(-1) ?? (await this.context.waitForEvent('serviceworker'));
  }

  // ── Rules ────────────────────────────────────────────────────────

  /** The uid each rule was given, by its name. */
  async importRules(rules: readonly RuleSpec[]): Promise<Map<string, string>> {
    const uids = new Map<string, string>();
    for (let from = 0; from === 0 || from < rules.length; from += IMPORT_SIZE) {
      const part = rules.slice(from, from + IMPORT_SIZE);
      // On a fresh profile the seam throws until the sync service is up.
      await expect(async () => {
        const result = (await (
          await this.worker()
        ).evaluate(async (specs) => {
          const seam = (globalThis as Record<string, unknown>).__OH_PARITY_IMPORT_RULES__;
          if (typeof seam !== 'function') return { ok: false, error: 'the import seam is not there' };
          return (seam as (s: unknown[]) => Promise<unknown>)(specs);
        }, part)) as ImportResult;
        expect(result.error).toBeUndefined();
        expect(result.rules?.filter(({ complete }) => !complete).map(({ name }) => name)).toEqual([]);
        for (const { uid, name } of result.rules ?? []) uids.set(name, uid);
      }).toPass({ timeout: 60_000 });
    }
    return uids;
  }

  async deleteRules(uids: readonly string[]): Promise<void> {
    await (await this.worker()).evaluate(async (ids) => {
      const seam = (globalThis as Record<string, unknown>).__OH_PARITY_DELETE_RULES__;
      if (typeof seam === 'function') await (seam as (i: unknown[]) => Promise<unknown>)(ids);
    }, uids as string[]);
  }

  /** Writes fields of standing rules as the editor's own save does, in one batch. */
  async setFields(changes: ReadonlyArray<{ uid: string; path: string; value: unknown }>): Promise<void> {
    const { workspace } = await this.workbench.rpc<{ workspace: { id: string; orgId?: string } }>('getActiveWorkspace');
    const now = Date.now();
    this.written += 1;
    const id = (at: number): string => `m${this.written.toString(36)}x${at.toString(36)}`.padEnd(8, '0');
    const result = await this.workbench.rpc<{ ok?: boolean; message?: string }>('oh.sync.apply', {
      batch: {
        batchId: id(0),
        mutations: changes.map(({ uid, path: field, value }, at) => ({
          mutationId: id(at + 1),
          hlc: { physicalMs: now, logical: at, nodeId: 'workbench-matrix' },
          origin: { surfaceId: 'workbench', deviceId: 'workbench-matrix' },
          workspaceId: workspace.id,
          orgId: workspace.orgId ?? 'pre-bootstrap',
          mutatorVersion: 2,
          body: { kind: 'setField', type: 'rule', id: uid, path: field, value },
        })),
      },
    });
    expect(result?.ok, JSON.stringify(result)).toBe(true);
  }

  async setPaused(isPaused: boolean): Promise<void> {
    await this.workbenchPage.evaluate(async (paused) => {
      const { 'oh.settings.user': user } = await chrome.storage.local.get('oh.settings.user');
      await chrome.storage.local.set({ 'oh.settings.user': { ...(user as object), 'rulesEngine.paused': paused } });
    }, isPaused);
  }

  // ── Pages ────────────────────────────────────────────────────────

  /** A tab of its own, in Debug mode where that is asked. */
  async openTab(mode: Mode): Promise<Page> {
    const page = await this.context.newPage();
    const url = `http://${PAGE_HOST}/matrix/page/blank-${mode}-${Date.now()}`;
    await plan(url.split('/').at(-1) as string, []);
    await page.goto(url);
    if (mode === 'debug') await this.setDebugMode(url, true);
    return page;
  }

  async setDebugMode(url: string, isOn: boolean): Promise<void> {
    const tabId = await this.workbench.tabIdForUrl(url);
    await this.workbench.rpc('setCdpTabPin', { tabId, pinned: isOn });
    await expect
      .poll(
        async () => {
          const status = await this.workbench.rpc<{
            snapshot?: { cdp?: { context?: { tabs?: Array<{ tabId: number }> } } };
          }>('getStatusSnapshot');
          return (status.snapshot?.cdp?.context?.tabs ?? []).some((tab) => tab.tabId === tabId);
        },
        { timeout: 15_000 },
      )
      .toBe(isOn);
  }

  async counts(url: string): Promise<Record<string, number>> {
    const result = await (await this.worker()).evaluate(async (tabUrl) => {
      const seam = (globalThis as Record<string, unknown>).__OH_PARITY_GET_FIRES__;
      return (seam as (u: string) => Promise<{ counters?: Record<string, number> }>)(tabUrl);
    }, url);
    return result.counters ?? {};
  }

  /** Has `page` send `items`, and reads what came of them. `settled` ends the
   *  wait for the counts early. */
  async send(
    page: Page,
    id: string,
    items: readonly Item[],
    settled: (counts: Record<string, number>) => boolean,
  ): Promise<Told> {
    await forget();
    await plan(id, items);
    const url = `http://${PAGE_HOST}/matrix/page/${id}`;
    const errors = listenToConsole(page);
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForFunction(() => 'matrixDone' in window, undefined, { timeout: 20_000 });
    const seen = await page.evaluate(
      () => (window as unknown as { matrix: { seen: Record<string, PageSaw> } }).matrix.seen,
    );
    const counts = await this.settledCounts(url, settled);
    return { seen, log: await readLog(), counts, errors: errors.stop() };
  }

  async settledCounts(
    url: string,
    settled: (counts: Record<string, number>) => boolean,
  ): Promise<Record<string, number>> {
    const until = Date.now() + 3_000;
    // Counts come some time after what is counted, and one too many later still.
    await new Promise((resolve) => setTimeout(resolve, 700));
    let counts = await this.counts(url);
    while (!settled(counts) && Date.now() < until) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      counts = await this.counts(url);
    }
    return counts;
  }

  async stopWorker(page: Page): Promise<void> {
    const inspector = await this.context.newCDPSession(page);
    await inspector.send('ServiceWorker.enable');
    await inspector.send('ServiceWorker.stopAllWorkers');
    await page.waitForTimeout(400);
    await inspector.detach();
  }

  async close(): Promise<void> {
    await this.context.close();
  }
}

export function listenToConsole(page: Page): { stop(): string[] } {
  const errors: string[] = [];
  const onError = (error: Error): void => void errors.push(error.message);
  const onConsole = (message: { type(): string; text(): string }): void => {
    const text = message.text();
    if (
      message.type() !== 'error' ||
      /Failed to load resource|WebSocket connection to|Refused to get unsafe header/.test(text)
    )
      return;
    errors.push(text);
  };
  page.on('pageerror', onError);
  page.on('console', onConsole);
  return {
    stop() {
      page.off('pageerror', onError);
      page.off('console', onConsole);
      return errors;
    },
  };
}

export async function plan(id: string, items: readonly Item[]): Promise<void> {
  await fetch(`${PLAYGROUND}/matrix/plan/${id}`, { method: 'POST', body: JSON.stringify(items) });
}

export async function readLog(): Promise<Record<string, Arrival[]>> {
  return (await (await fetch(`${PLAYGROUND}/matrix/log`)).json()) as Record<string, Arrival[]>;
}

export async function forget(): Promise<void> {
  await fetch(`${PLAYGROUND}/matrix/log`, { method: 'DELETE' });
}
