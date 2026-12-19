/**
 * Renderer-side flat-entity sync mirror — shared core.
 *
 * Folds the broadcast → mirror → notify pipeline that every renderer
 * mirror for a multi-entity (uid-keyed) flat entity reproduces. Each
 * adapter provides only the per-entity bits — how to extract `(uid,
 * entry)` from a broadcast event, and how to fetch the bootstrap
 * snapshot — and exposes entity-named methods over the neutral core.
 *
 * Subscription discipline (kept identical to the pre-extraction
 * mirrors):
 *
 *   1. Register the bridge subscription synchronously, before kicking
 *      off any async snapshot fetch. A broadcast that lands while the
 *      snapshot is in-flight carries fresher post-commit state — the
 *      mirror records the uid against the read still out and the
 *      snapshot handler skips re-applying the (older) snapshot row.
 *   2. Tombstones (post-state absent on a matching envelope) drop the
 *      entry and notify subscribers; per §7.2 a fresh recreate is a
 *      separate uid, so dropping the local entry can't collide.
 *   3. Listener errors are swallowed at the notify boundary so a
 *      broken consumer can't tear down the broadcast pipe for the
 *      others.
 *   4. When the host says the scope's engine was re-made
 *      (`scope-remade.ts`), the snapshot is read again and the mirror
 *      made equal to it: an entry it no longer returns leaves, with no
 *      envelope having said so. Rule 1 holds for that read as for the
 *      first.
 *
 * Adapters keep their entity-named API surface (`getRuleMirror`,
 * `subscribeEnvironmentMirror`, `liveVarNames`, ...) by aliasing /
 * wrapping the core's neutral `get` / `subscribe` / `subscribeAny` /
 * `list` / `dispose` methods.
 */

import { type BridgeBroadcastPayload, hostBridge } from '@openheaders/core/bridge';
import { hostLogger as logger } from '@openheaders/core/logger';
import { onScopeRemade } from './scope-remade';

/** Shape an adapter receives — the bridge payload, not the wire-level
 *  `SyncBroadcastEvent` (the `type` discriminator is added at the wire
 *  boundary). Adapters destructure `envelope` + the post-state field
 *  they own. */
export type SyncBroadcastPayload = BridgeBroadcastPayload<'syncBroadcast'>;

/**
 * Outcome of `extractFromBroadcast`:
 *   - `null` — envelope doesn't target this entity; the core skips it.
 *   - `{ uid, entry: null }` — tombstone (entity delete or post-state
 *     absent on a matching envelope); the core drops the entry.
 *   - `{ uid, entry }` — live update; the core stores the entry.
 */
export type ExtractResult<E> = { uid: string; entry: E | null } | null;

export interface FlatMirrorConfig<E> {
  loggerTag: string;
  /**
   * The workspace this mirror projects. The core short-circuits any
   * `syncBroadcast` event whose `envelope.workspaceId` does not match,
   * BEFORE calling the adapter's `extractFromBroadcast` — cross-workspace
   * dispatch is structurally inexpressible at the core layer (M-2).
   */
  workspaceId: string;
  /**
   * Pure extraction from a wire event. Adapters reach into the
   * post-state field they own and shape it into the mirror's `Entry`
   * type. The core has already filtered by `workspaceId`.
   */
  extractFromBroadcast: (event: SyncBroadcastPayload) => ExtractResult<E>;
  /**
   * Fetch the bootstrap snapshot. Adapters wrap `hostBridge.call('oh.sync.snapshotX',
   * { workspaceId })` here so the typed bridge contract is preserved at
   * the boundary.
   */
  fetchSnapshot: () => Promise<Array<{ uid: string; entry: E }>>;
}

export type FlatMirrorListener = (uid: string) => void;

/**
 * Told that the mirror's content changed, not which entry: once per
 * broadcast that changed an entry, and once per snapshot read however
 * many rows it brought — a reader that re-lists the mirror at each
 * telling re-lists it once for a read.
 */
export type FlatMirrorAnyListener = () => void;

export interface FlatMirrorCore<E> {
  get(uid: string): E | null;
  /** Unsorted; adapters add their own sort order if they need one. */
  list(): E[];
  subscribe(uid: string, listener: FlatMirrorListener): () => void;
  subscribeAny(listener: FlatMirrorAnyListener): () => void;
  /**
   * Resolves once the bootstrap snapshot fetch has settled (success or
   * failure — failure leaves the mirror empty until broadcasts populate
   * it). Write-clients await this before the existence pre-flight
   * (`mirror.get(uid)`) so a workspace-switch race — where the user
   * saves an edit between the renderer mirror's first instantiation
   * and the snapshot RPC's resolution — does not surface as a spurious
   * `not-found` (which the editor renders as "Workflow was deleted from
   * another tab"). Resolves immediately when `bootstrap: false`.
   */
  hydrated: Promise<void>;
  dispose(): void;
}

export interface CreateFlatMirrorOptions {
  /**
   * When true (default) the core fires the snapshot fetch on
   * construction. Tests that only drive broadcasts pass `false`.
   */
  bootstrap?: boolean;
}

export function createFlatEntityMirror<E>(
  config: FlatMirrorConfig<E>,
  options: CreateFlatMirrorOptions = {},
): FlatMirrorCore<E> {
  const { bootstrap = true } = options;
  const entries = new Map<string, E>();
  const perUidListeners = new Map<string, Set<FlatMirrorListener>>();
  const anyListeners = new Set<FlatMirrorAnyListener>();
  // One set per snapshot read still out: the uids a broadcast touched
  // since that read began.
  const openReads = new Set<Set<string>>();
  let readsBegun = 0;
  let newestReadApplied = 0;

  /** Tell of the entries that changed: each one's own listeners, then the listeners of any change, once. */
  const tell = (changed: readonly string[]): void => {
    for (const uid of changed) notifyEntry(perUidListeners, uid);
    notifyAny(anyListeners);
  };

  const unsubscribe = hostBridge.subscribe('syncBroadcast', (event) => {
    if (event.envelope.workspaceId !== config.workspaceId) return;
    const result = config.extractFromBroadcast(event);
    if (!result) return;
    const { uid, entry } = result;
    for (const touched of openReads) touched.add(uid);
    if (entry === null) {
      if (entries.delete(uid)) tell([uid]);
      return;
    }
    entries.set(uid, entry);
    tell([uid]);
  });

  /**
   * Read the snapshot and make the mirror equal to it. A uid a broadcast
   * touched while the read was out keeps what the broadcast said — it
   * carries fresher post-commit state. An answer that arrives after a
   * newer read's was applied is dropped. The whole read is in before any
   * listener hears of it, so none reads a mirror half made.
   */
  const readSnapshot = (): Promise<void> => {
    readsBegun += 1;
    const read = readsBegun;
    const touched = new Set<string>();
    openReads.add(touched);
    return config
      .fetchSnapshot()
      .then((rows) => {
        if (read < newestReadApplied) return;
        newestReadApplied = read;
        const returned = new Set<string>();
        const changed: string[] = [];
        for (const { uid, entry } of rows) {
          returned.add(uid);
          if (touched.has(uid)) continue;
          entries.set(uid, entry);
          changed.push(uid);
        }
        for (const uid of entries.keys()) {
          if (returned.has(uid) || touched.has(uid)) continue;
          entries.delete(uid);
          changed.push(uid);
        }
        if (changed.length > 0) tell(changed);
      })
      .catch((err: Error) => {
        logger.info(config.loggerTag, `snapshot read failed: ${err.message}`);
      })
      .finally(() => {
        openReads.delete(touched);
      });
  };

  const unsubscribeRemade = onScopeRemade(config.workspaceId, () => void readSnapshot());

  const hydrated: Promise<void> = bootstrap ? readSnapshot() : Promise.resolve();

  return {
    get(uid) {
      return entries.get(uid) ?? null;
    },
    list() {
      return Array.from(entries.values());
    },
    subscribe(uid, listener) {
      let bucket = perUidListeners.get(uid);
      if (!bucket) {
        bucket = new Set();
        perUidListeners.set(uid, bucket);
      }
      bucket.add(listener);
      return () => {
        const b = perUidListeners.get(uid);
        if (!b) return;
        b.delete(listener);
        if (b.size === 0) perUidListeners.delete(uid);
      };
    },
    subscribeAny(listener) {
      anyListeners.add(listener);
      return () => {
        anyListeners.delete(listener);
      };
    },
    hydrated,
    dispose() {
      unsubscribe();
      unsubscribeRemade();
      entries.clear();
      perUidListeners.clear();
      anyListeners.clear();
    },
  };
}

function notifyEntry(perUid: Map<string, Set<FlatMirrorListener>>, uid: string): void {
  const bucket = perUid.get(uid);
  if (!bucket) return;
  for (const l of bucket) {
    try {
      l(uid);
    } catch {
      // Listener errors must not tear down the broadcast pipe.
    }
  }
}

function notifyAny(any: Set<FlatMirrorAnyListener>): void {
  for (const l of any) {
    try {
      l();
    } catch {
      // Same.
    }
  }
}
