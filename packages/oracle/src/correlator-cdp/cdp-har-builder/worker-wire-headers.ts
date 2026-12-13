/**
 * Where the on-the-wire header sets of a dedicated worker's request belong.
 *
 * The browser announces a dedicated worker's request on the worker's own
 * session, and hands both of that request's `*ExtraInfo` events to another
 * session of the tab — the one of the document the worker belongs to — under
 * the same request id. Every request is keyed by its session, so left alone
 * the two never meet: the worker's request keeps its cooked headers for good,
 * and its wire sets wait under a key no request takes.
 *
 * This index is what ties them, per tab and by the session-local request id.
 * It keeps the worker requests announced, for a wire set that comes after its
 * request, and the keys wire sets wait under, for one that comes before. A
 * request of the wire set's own session is not its concern: the builder asks
 * here only where none stands. Where two sessions hold wire sets waiting under
 * one id, the later is the one kept.
 *
 * It holds no header and no request, only the two lookups, and an entry is
 * forgotten with the builder state it names.
 */

import { cdpStoreRawRequestId } from '../events';

interface TabIndex {
  /** Session-local request id → store id of the dedicated worker's request announced under it. */
  readonly announced: Map<string, string>;
  /** Session-local request id → store id wire sets wait under, their request not announced yet. */
  readonly waiting: Map<string, string>;
}

export class WorkerWireHeaders {
  private readonly perTab = new Map<number, TabIndex>();

  /** A dedicated worker's request stands under `storeId`. */
  announce(tabId: number, storeId: string): void {
    this.ensureTab(tabId).announced.set(cdpStoreRawRequestId(storeId), storeId);
  }

  /** The store id of the dedicated worker's request announced under this session-local id. */
  requestOf(tabId: number, rawRequestId: string): string | undefined {
    return this.perTab.get(tabId)?.announced.get(rawRequestId);
  }

  /** Wire sets wait under `storeId` for a request not announced yet. */
  wait(tabId: number, storeId: string): void {
    this.ensureTab(tabId).waiting.set(cdpStoreRawRequestId(storeId), storeId);
  }

  /** The store id wire sets wait under for this session-local id; they wait no longer. */
  takeWaiting(tabId: number, rawRequestId: string): string | undefined {
    const waiting = this.perTab.get(tabId)?.waiting;
    const storeId = waiting?.get(rawRequestId);
    if (storeId !== undefined) waiting?.delete(rawRequestId);
    return storeId;
  }

  /** The builder state under `storeId` is gone, or its own request has taken it: nothing here names it. */
  forget(tabId: number, storeId: string): void {
    const tab = this.perTab.get(tabId);
    if (tab === undefined) return;
    const rawRequestId = cdpStoreRawRequestId(storeId);
    if (tab.announced.get(rawRequestId) === storeId) tab.announced.delete(rawRequestId);
    if (tab.waiting.get(rawRequestId) === storeId) tab.waiting.delete(rawRequestId);
  }

  forgetTab(tabId: number): void {
    this.perTab.delete(tabId);
  }

  clear(): void {
    this.perTab.clear();
  }

  /** Entries kept across all tabs — test helper. */
  size(): number {
    let n = 0;
    for (const tab of this.perTab.values()) n += tab.announced.size + tab.waiting.size;
    return n;
  }

  private ensureTab(tabId: number): TabIndex {
    let tab = this.perTab.get(tabId);
    if (tab === undefined) {
      tab = { announced: new Map(), waiting: new Map() };
      this.perTab.set(tabId, tab);
    }
    return tab;
  }
}
