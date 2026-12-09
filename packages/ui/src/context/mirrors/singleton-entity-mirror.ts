/**
 * Renderer-side singleton-entity sync mirror — shared core.
 *
 * Sibling of {@link ./flat-entity-mirror.ts} for entities that are
 * one-per-scope (vault, workspace-variables, layout-state, files,
 * pause-markers — the "no uid dimension" entities). Each adapter
 * provides only the per-entity bits — how to extract `Entry` from a
 * broadcast event, how to fetch the bootstrap snapshot — and exposes
 * entity-named methods over the neutral core.
 *
 * Subscription discipline (kept identical to the pre-extraction
 * mirrors):
 *
 *   1. Register the bridge subscription synchronously, before kicking
 *      off any async snapshot fetch. A broadcast that lands while the
 *      snapshot is in-flight carries fresher post-commit state — the
 *      mirror marks the read still out as overtaken and the snapshot
 *      handler skips re-applying the (older) snapshot row.
 *   2. Tombstones (post-state absent on a matching envelope) clear
 *      the entry and notify subscribers; per §7.2 a fresh recreate
 *      replaces the singleton in place.
 *   3. Listener errors are swallowed at the notify boundary so a
 *      broken consumer can't tear down the broadcast pipe for the
 *      others.
 *   4. When the host says the scope's engine was re-made
 *      (`scope-remade.ts`), the snapshot is read again and the mirror
 *      made equal to it — cleared where it returns none, with no
 *      envelope having said so. Rule 1 holds for that read as for the
 *      first.
 */

import { type BridgeBroadcastPayload, hostBridge } from '@openheaders/core/bridge';
import { hostLogger as logger } from '@openheaders/core/logger';
import { onScopeRemade } from './scope-remade';

/** Bridge payload shape — see {@link ./flat-entity-mirror.ts}. */
export type SyncBroadcastPayload = BridgeBroadcastPayload<'syncBroadcast'>;

/**
 * Outcome of `extractFromBroadcast`:
 *   - `null` — envelope doesn't target this singleton; the core skips it.
 *   - `'tombstone'` — envelope is for this singleton but post-state is
 *     absent (delete); the core clears the entry.
 *   - `entry` — live update; the core stores the entry.
 */
export type SingletonExtractResult<E> = E | 'tombstone' | null;

export interface SingletonMirrorConfig<E> {
  loggerTag: string;
  /**
   * The workspace this mirror projects. The core short-circuits any
   * `syncBroadcast` event whose `envelope.workspaceId` does not match,
   * BEFORE calling the adapter's `extractFromBroadcast` — cross-workspace
   * dispatch is structurally inexpressible at the core layer (M-2).
   */
  workspaceId: string;
  /** Pure extraction from a wire event into the singleton's entry shape. */
  extractFromBroadcast: (event: SyncBroadcastPayload) => SingletonExtractResult<E>;
  /**
   * Fetch the bootstrap snapshot. Adapters wrap `hostBridge.call('oh.sync.snapshotX',
   * { workspaceId })` here so the typed bridge contract is preserved at
   * the boundary. Returns the entry directly (or `null` when the
   * singleton hasn't been seeded yet) — the core skips applying when
   * `sawBroadcast` already won the race.
   */
  fetchSnapshot: () => Promise<E | null>;
}

export type SingletonMirrorListener = () => void;

export interface SingletonMirrorCore<E> {
  get(): E | null;
  /**
   * Apply an out-of-band update to the mirrored entry — for host
   * signals that carry no envelope (e.g. `workspaceEvicted`, whose
   * eviction deliberately mints none). Counts as a broadcast for a
   * snapshot read still out, so its slower answer cannot overwrite the
   * update; notifies subscribers only when the mutator returns a
   * different reference.
   */
  mutateEntry(mutator: (entry: E | null) => E | null): void;
  subscribe(listener: SingletonMirrorListener): () => void;
  /**
   * Resolves once the bootstrap snapshot fetch has settled (success or
   * failure). Awaited by write-clients before pre-flight reads so a
   * workspace-switch race does not surface as spurious `not-found`.
   * Resolves immediately when `bootstrap: false`.
   */
  hydrated: Promise<void>;
  dispose(): void;
}

export interface CreateSingletonMirrorOptions {
  /**
   * When true (default) the core fires the snapshot fetch on
   * construction. Tests that only drive broadcasts pass `false`.
   */
  bootstrap?: boolean;
}

export function createSingletonEntityMirror<E>(
  config: SingletonMirrorConfig<E>,
  options: CreateSingletonMirrorOptions = {},
): SingletonMirrorCore<E> {
  const { bootstrap = true } = options;
  let entry: E | null = null;
  const listeners = new Set<SingletonMirrorListener>();
  // One mark per snapshot read still out: whether a broadcast landed
  // since that read began.
  const openReads = new Set<{ overtaken: boolean }>();
  let readsBegun = 0;
  let newestReadApplied = 0;

  const overtakeOpenReads = (): void => {
    for (const read of openReads) read.overtaken = true;
  };

  const notify = (): void => {
    for (const l of listeners) {
      try {
        l();
      } catch {
        // Listener errors must not tear down the broadcast pipe.
      }
    }
  };

  const unsubscribe = hostBridge.subscribe('syncBroadcast', (event) => {
    if (event.envelope.workspaceId !== config.workspaceId) return;
    const result = config.extractFromBroadcast(event);
    if (result === null) return;
    overtakeOpenReads();
    if (result === 'tombstone') {
      if (entry !== null) {
        entry = null;
        notify();
      }
      return;
    }
    entry = result;
    notify();
  });

  /**
   * Read the snapshot and make the mirror equal to it. A broadcast that
   * landed while the read was out already won the race — it carries
   * fresher post-commit state, so the answer is skipped. An answer that
   * arrives after a newer read's was applied is dropped.
   */
  const readSnapshot = (): Promise<void> => {
    readsBegun += 1;
    const read = readsBegun;
    const mark = { overtaken: false };
    openReads.add(mark);
    return config
      .fetchSnapshot()
      .then((snapshot) => {
        if (read < newestReadApplied) return;
        newestReadApplied = read;
        if (mark.overtaken) return;
        if (snapshot === null && entry === null) return;
        entry = snapshot;
        notify();
      })
      .catch((err: Error) => {
        logger.info(config.loggerTag, `snapshot read failed: ${err.message}`);
      })
      .finally(() => {
        openReads.delete(mark);
      });
  };

  const unsubscribeRemade = onScopeRemade(config.workspaceId, () => void readSnapshot());

  const hydrated: Promise<void> = bootstrap ? readSnapshot() : Promise.resolve();

  return {
    get() {
      return entry;
    },
    mutateEntry(mutator) {
      const next = mutator(entry);
      overtakeOpenReads();
      if (next === entry) return;
      entry = next;
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    hydrated,
    dispose() {
      unsubscribe();
      unsubscribeRemade();
      entry = null;
      listeners.clear();
    },
  };
}
