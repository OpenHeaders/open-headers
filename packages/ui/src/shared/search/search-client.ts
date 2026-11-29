/**
 * UI-thread client for a search Worker.
 *
 * Wraps a `SearchTransport`, tracks an incrementing `sessionId` per
 * submit, and routes only session-matching messages to the caller's
 * callbacks. A submit automatically aborts any previous in-flight
 * search — callers don't have to.
 *
 * ## Version-diffed doc sync
 *
 * The client mirrors the worker's persistent doc cache. Each submit
 * carries `SearchDocInput`s — id + version + lazy projection. Docs
 * whose version equals what the worker already holds are neither
 * re-projected nor re-shipped; removals are computed per covered source
 * (a source absent from the submit keeps its cached docs — chip toggles
 * must not churn the cache). This is the fix for the Firefox field
 * report: shipping the whole capture per submit cost 30–60 s there; the
 * diffed sync ships only what changed.
 *
 * ## Shipping in chunks
 *
 * One message of everything that changed is a structured clone the UI
 * thread pays in one piece — 150 ms for 85 MB of text. A client given
 * `chunkChars` ships about that much text a message and gives the
 * thread back between messages (and between stretches of comparing
 * versions); its search goes out after its last chunk.
 *
 * The underlying worker is created by the transport the client is
 * given, and ends with `terminate()`.
 */

import type { SearchDocCore, SearchDocInput, SearchFirstHit, SearchGroupOf } from './search-doc';
import { type SearchProgress, yieldToEventLoop } from './search-engine';
import type { SearchTransport } from './search-transport';
import type { MainToWorker, WorkerToMain } from './search-worker-protocol';
import type { TextMatchConfig } from './text-match-config';

export interface SearchClientCallbacks<D extends SearchDocCore = SearchDocCore> {
  onGroup: (group: SearchGroupOf<D>) => void;
  onProgress: (progress: SearchProgress) => void;
  onDone: (progress: SearchProgress) => void;
}

export interface FirstHitClientCallbacks {
  /** The hits one slice of the scan found, in scan order. */
  onHits: (hits: SearchFirstHit[]) => void;
  onDone: (progress: SearchProgress) => void;
}

export interface SearchSubmission<D extends SearchDocCore = SearchDocCore> {
  /** Every doc of every source this submit enumerated. A synced doc
   *  whose source is covered but which is absent here gets removed. */
  docs: readonly SearchDocInput<D>[];
  /** Source kinds `docs` fully enumerates (removal scope). */
  coveredSources: readonly D['source'][];
  query: string;
  config: TextMatchConfig;
  /** Source kinds this search scans. */
  sources: readonly D['source'][];
}

export interface SearchClientOptions {
  /** Ship changed docs about this many characters of text a message,
   *  the thread given back between messages, instead of all at once. */
  chunkChars?: number;
  /** The worker scans in the order a submit lists its docs. */
  ordered?: boolean;
}

export interface SearchHandle {
  readonly sessionId: number;
  abort(): void;
}

interface ActiveSession {
  handle: SearchHandle;
  onDone: (progress: SearchProgress) => void;
  /** Unsubscribe the per-session message listener. */
  unsubscribeMessages: () => void;
}

interface SyncedDoc<D extends SearchDocCore> {
  version: unknown;
  source: D['source'];
}

/** Longest stretch of comparing and projecting before a chunked sync gives the thread back. */
const SYNC_BUDGET_MS = 8;

/** Equal tokens, or two lists of equal tokens. */
function sameVersion(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (!Object.is(a[i], b[i])) return false;
  }
  return true;
}

function textChars(doc: SearchDocCore): number {
  let chars = 0;
  for (const section of doc.sections) chars += section.text.length;
  return chars;
}

export class SearchClient<D extends SearchDocCore = SearchDocCore> {
  private nextSessionId = 1;
  private activeSession: ActiveSession | null = null;
  /** Mirror of the worker's doc cache — docId → last shipped version. */
  private synced = new Map<string, SyncedDoc<D>>();
  /** The scan order last sent — an `ordered` client's alone. */
  private sentOrder: readonly string[] = [];
  /** True once the underlying transport has signalled a fatal error. */
  private dead = false;
  private unsubscribeError: (() => void) | null = null;

  constructor(
    private transport: SearchTransport<D>,
    private options: SearchClientOptions = {},
  ) {
    this.unsubscribeError =
      transport.onError?.((err) => {
        this.dead = true;
        const active = this.activeSession;
        this.activeSession = null;
        if (active) {
          active.unsubscribeMessages();
          try {
            active.onDone({ done: 0, total: 0, elapsedMs: 0 });
          } catch (cbErr) {
            console.error('[search] onDone threw during worker-error recovery', cbErr);
          }
        }
        console.error('[search] Search worker died', err);
      }) ?? null;
  }

  /**
   * Walk `docs` against the mirror: a changed doc is projected, recorded
   * as sent and yielded; an unchanged one yields null. What is yielded
   * must be shipped before the thread is given back — the mirror already
   * says it was.
   */
  private *changes(docs: readonly SearchDocInput<D>[]): Generator<D | null> {
    for (const input of docs) {
      const known = this.synced.get(input.docId);
      if (known !== undefined && sameVersion(known.version, input.version)) {
        // Equal, but maybe a newer copy of the same tokens: hold that one, so the older can be freed.
        known.version = input.version;
        yield null;
        continue;
      }
      this.synced.set(input.docId, { version: input.version, source: input.source });
      yield input.build();
    }
  }

  /** What closes a sync: the docs that left the covered sources, and the scan order where it changed. */
  private closing(
    docs: readonly SearchDocInput<D>[],
    coveredSources: readonly D['source'][],
  ): { removedIds: string[]; order: string[] | undefined } {
    const currentIds = new Set<string>();
    for (const input of docs) currentIds.add(input.docId);
    const covered = new Set(coveredSources);
    const removedIds: string[] = [];
    for (const [docId, doc] of this.synced) {
      if (!covered.has(doc.source) || currentIds.has(docId)) continue;
      removedIds.push(docId);
      this.synced.delete(docId);
    }
    if (!this.options.ordered) return { removedIds, order: undefined };
    const sent = this.sentOrder;
    const same = sent.length === docs.length && docs.every((input, i) => input.docId === sent[i]);
    if (same) return { removedIds, order: undefined };
    const order = docs.map((input) => input.docId);
    this.sentOrder = order;
    return { removedIds, order };
  }

  private ship(upserts: D[], removedIds: string[], order: string[] | undefined): void {
    if (upserts.length === 0 && removedIds.length === 0 && order === undefined) return;
    const syncMsg: MainToWorker<D> = { type: 'sync', upserts, removedIds, ...(order ? { order } : {}) };
    this.transport.send(syncMsg);
  }

  /** Diff `docs` against the mirror and ship what changed in one message. */
  private sync(docs: readonly SearchDocInput<D>[], coveredSources: readonly D['source'][]): void {
    const upserts: D[] = [];
    for (const doc of this.changes(docs)) {
      if (doc !== null) upserts.push(doc);
    }
    const { removedIds, order } = this.closing(docs, coveredSources);
    this.ship(upserts, removedIds, order);
  }

  /**
   * The same diff, shipped `chunkChars` of text a message with the
   * thread given back between them. Resolves false when the submit it
   * serves was aborted on the way — what was shipped stays shipped.
   */
  private async syncInChunks(
    docs: readonly SearchDocInput<D>[],
    coveredSources: readonly D['source'][],
    chunkChars: number,
    live: () => boolean,
  ): Promise<boolean> {
    let chunk: D[] = [];
    let chars = 0;
    let sliceStart = performance.now();
    for (const doc of this.changes(docs)) {
      if (doc !== null) {
        chunk.push(doc);
        chars += textChars(doc);
      }
      if (chars < chunkChars && performance.now() - sliceStart < SYNC_BUDGET_MS) continue;
      this.ship(chunk, [], undefined);
      chunk = [];
      chars = 0;
      await yieldToEventLoop();
      if (!live()) return false;
      sliceStart = performance.now();
    }
    const { removedIds, order } = this.closing(docs, coveredSources);
    this.ship(chunk, removedIds, order);
    return true;
  }

  /** Find every match: groups stream in, a doc's matches each. */
  submit(submission: SearchSubmission<D>, callbacks: SearchClientCallbacks<D>): SearchHandle {
    return this.start(submission, false, callbacks.onDone, (msg) => {
      if (msg.type === 'group') callbacks.onGroup(msg.group);
      else if (msg.type === 'progress') callbacks.onProgress(msg.progress);
    });
  }

  /** Find the docs that match, each with the first place it does. */
  submitFirstHit(submission: SearchSubmission<D>, callbacks: FirstHitClientCallbacks): SearchHandle {
    return this.start(submission, true, callbacks.onDone, (msg) => {
      if (msg.type === 'hits') callbacks.onHits(msg.hits);
    });
  }

  private start(
    submission: SearchSubmission<D>,
    firstHitOnly: boolean,
    onDone: (progress: SearchProgress) => void,
    onMessage: (msg: WorkerToMain<D>) => void,
  ): SearchHandle {
    if (this.dead) {
      const sessionId = this.nextSessionId++;
      queueMicrotask(() => onDone({ done: 0, total: 0, elapsedMs: 0 }));
      return { sessionId, abort: () => {} };
    }

    this.activeSession?.handle.abort();

    const sessionId = this.nextSessionId++;
    let live = true;

    const close = (): void => {
      live = false;
      unsubscribe();
      if (this.activeSession?.handle.sessionId === sessionId) this.activeSession = null;
    };

    const unsubscribe = this.transport.onMessage((msg) => {
      if (msg.sessionId !== sessionId) return;
      if (msg.type === 'done') {
        onDone(msg.progress);
        close();
        return;
      }
      onMessage(msg);
    });

    const handle: SearchHandle = {
      sessionId,
      abort: () => {
        if (!this.dead) {
          const abortMsg: MainToWorker<D> = { type: 'abort', sessionId };
          this.transport.send(abortMsg);
        }
        close();
      },
    };
    this.activeSession = { handle, onDone, unsubscribeMessages: unsubscribe };

    const search = (): void => {
      const searchMsg: MainToWorker<D> = {
        type: 'search',
        sessionId,
        query: submission.query,
        config: submission.config,
        sources: Array.from(submission.sources),
        ...(firstHitOnly ? { firstHitOnly: true } : {}),
      };
      this.transport.send(searchMsg);
    };

    const { chunkChars } = this.options;
    if (chunkChars === undefined) {
      this.sync(submission.docs, submission.coveredSources);
      search();
    } else {
      void this.syncInChunks(submission.docs, submission.coveredSources, chunkChars, () => live).then((shipped) => {
        if (shipped && live) search();
      });
    }

    return handle;
  }

  /** True once the transport has died — callers should stop using this client. */
  isDead(): boolean {
    return this.dead;
  }

  terminate(): void {
    this.activeSession?.handle.abort();
    this.activeSession = null;
    this.unsubscribeError?.();
    this.unsubscribeError = null;
    this.transport.terminate?.();
    this.dead = true;
    this.synced.clear();
    this.sentOrder = [];
  }
}
