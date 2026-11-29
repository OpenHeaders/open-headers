/**
 * Pure message-dispatch core for a search Worker.
 *
 * Kept out of the worker entry files so the handler can be unit-tested
 * in Node/jsdom without actually spawning a `Worker` — an entry is a
 * few lines that wire `self.postMessage` and `self.onmessage` to this
 * handler.
 *
 * ## Doc cache
 *
 * The handler owns the persistent searchable-doc cache `sync` messages
 * maintain (upserts + removals). A `search` message scans the cached
 * docs of the requested sources — it carries no payload itself, so a
 * repeat search over a settled corpus costs no clone at all.
 *
 * ## Scan order
 *
 * The docs are scanned in the order they were first synced, unless the
 * client sends an `order` (the cache is then re-laid in it) or the
 * surface's worker entry gives a `compare` (each search sorts by it).
 *
 * ## Session semantics
 *
 * At most one search runs at a time. A new `search` message aborts any
 * in-flight run before launching. `abort` is a no-op unless its
 * `sessionId` matches the currently running session — this prevents
 * a late abort (e.g. from a session the client already abandoned) from
 * tearing down a newer run.
 */

import type { SearchDocCore } from './search-doc';
import { runFirstHitSearch, runSearch } from './search-engine';
import type { MainToWorker, WorkerToMain } from './search-worker-protocol';

export interface SearchHandlerContext<D extends SearchDocCore = SearchDocCore> {
  /** Post a message back to the UI thread. */
  post(msg: WorkerToMain<D>): void;
}

/** What a surface's own doc shape says about scanning it. */
export interface SearchHandlerOptions<D extends SearchDocCore = SearchDocCore> {
  /** The order a search scans its docs in. */
  compare?: (a: D, b: D) => number;
  /** What a progress report calls a doc. */
  label?: (doc: D) => string;
}

export interface SearchHandler<D extends SearchDocCore = SearchDocCore> {
  handle(msg: MainToWorker<D>): void;
  /** Abort the in-flight run, if any. Used when the worker is about to terminate. */
  dispose(): void;
}

export function createSearchHandler<D extends SearchDocCore = SearchDocCore>(
  ctx: SearchHandlerContext<D>,
  options?: SearchHandlerOptions<D>,
): SearchHandler<D> {
  let docs = new Map<string, D>();
  let currentSessionId = -1;
  let currentAbort: AbortController | null = null;

  const startSearch = (msg: Extract<MainToWorker<D>, { type: 'search' }>) => {
    currentAbort?.abort();
    currentSessionId = msg.sessionId;
    const ctrl = new AbortController();
    currentAbort = ctrl;

    const wanted = new Set(msg.sources);
    const scanDocs = [...docs.values()].filter((d) => wanted.has(d.source));
    if (options?.compare) scanDocs.sort(options.compare);

    const sessionId = msg.sessionId;
    const finish = (): void => {
      if (currentSessionId === sessionId) currentAbort = null;
    };
    const run = msg.firstHitOnly
      ? runFirstHitSearch(scanDocs, msg.query, msg.config, ctrl.signal, {
          onHits: (hits) => {
            if (!ctrl.signal.aborted) ctx.post({ type: 'hits', sessionId, hits });
          },
          onDone: (progress) => {
            if (!ctrl.signal.aborted) ctx.post({ type: 'done', sessionId, progress });
            finish();
          },
        })
      : runSearch(
          scanDocs,
          msg.query,
          msg.config,
          ctrl.signal,
          {
            onGroup: (group) => {
              if (!ctrl.signal.aborted) ctx.post({ type: 'group', sessionId, group });
            },
            onProgress: (progress) => {
              if (!ctrl.signal.aborted) ctx.post({ type: 'progress', sessionId, progress });
            },
            onDone: (progress) => {
              if (!ctrl.signal.aborted) ctx.post({ type: 'done', sessionId, progress });
              finish();
            },
          },
          options?.label ? { label: options.label } : undefined,
        );
    run.catch(() => {
      // A scan resolves on abort; a rejection would only come from a
      // programming error. Swallow so the worker stays alive.
    });
  };

  /** Re-lay the cache in the client's order; a doc the order does not name keeps its place after them. */
  const applyOrder = (order: readonly string[]): void => {
    const next = new Map<string, D>();
    for (const id of order) {
      const doc = docs.get(id);
      if (doc !== undefined) next.set(id, doc);
    }
    for (const [id, doc] of docs) {
      if (!next.has(id)) next.set(id, doc);
    }
    docs = next;
  };

  return {
    handle(msg) {
      if (msg.type === 'sync') {
        for (const doc of msg.upserts) docs.set(doc.docId, doc);
        for (const id of msg.removedIds) docs.delete(id);
        if (msg.order !== undefined) applyOrder(msg.order);
        return;
      }
      if (msg.type === 'abort') {
        if (msg.sessionId === currentSessionId) {
          currentAbort?.abort();
          currentAbort = null;
        }
        return;
      }
      if (msg.type === 'search') {
        startSearch(msg);
      }
    },
    dispose() {
      currentAbort?.abort();
      currentAbort = null;
      docs.clear();
    },
  };
}
