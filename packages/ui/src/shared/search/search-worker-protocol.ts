/**
 * Wire protocol between a surface (UI thread) and its search Worker.
 *
 * Two message planes:
 *
 *   - **sync** maintains the worker's persistent doc cache. The client
 *     version-diffs against what the worker already holds and ships
 *     only new/changed docs (plus removals) — a repeat search over a
 *     settled corpus syncs nothing, which is what keeps a large search
 *     instant on Firefox (a full structured clone per submit used to
 *     dominate the run time there). A sync may come as several
 *     messages (a client that ships in chunks), and its last one may
 *     carry `order`: the order the docs are scanned in.
 *   - **search / abort** run scans over the cached docs. A search
 *     message carries only the query, the match config, and the source
 *     kinds to include — no payload. `firstHitOnly` asks for the docs
 *     that match with the first place each does, instead of every
 *     match.
 *
 * Every search gets a monotonic `sessionId`. The worker tags every
 * response with the session id it came from; the client ignores any
 * message whose session id doesn't match the currently-subscribed
 * session. This lets a new search arrive before the previous one has
 * finished producing its trailing messages without mixing results.
 */

import type { SearchDocCore, SearchFirstHit, SearchGroupOf } from './search-doc';
import type { SearchProgress } from './search-engine';
import type { TextMatchConfig } from './text-match-config';

export type MainToWorker<D extends SearchDocCore = SearchDocCore> =
  | {
      type: 'sync';
      upserts: D[];
      removedIds: string[];
      /** Every cached doc's id in scan order — sent when the client keeps one and it changed. */
      order?: string[];
    }
  | {
      type: 'search';
      sessionId: number;
      query: string;
      config: TextMatchConfig;
      sources: D['source'][];
      firstHitOnly?: boolean;
    }
  | { type: 'abort'; sessionId: number };

export type WorkerToMain<D extends SearchDocCore = SearchDocCore> =
  | { type: 'group'; sessionId: number; group: SearchGroupOf<D> }
  | { type: 'hits'; sessionId: number; hits: SearchFirstHit[] }
  | { type: 'progress'; sessionId: number; progress: SearchProgress }
  | { type: 'done'; sessionId: number; progress: SearchProgress };
