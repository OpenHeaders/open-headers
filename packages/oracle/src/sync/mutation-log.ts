/**
 * Append-only mutation log for the local oracle (Phase A R5).
 *
 * Per the sync-engine design §9.1, the log lives in IndexedDB,
 * not `chrome.storage.local` — `chrome.storage.local.set` serializes
 * the entire stored value on every write, terrible for an append-only
 * stream. The HLC string codec drives the IDB primary key so
 * "everything since HLC X" collapses to a single `IDBKeyRange.lowerBound`
 * lookup.
 *
 * The {@link MutationLog} interface is backend-agnostic so the oracle
 * can be tested with the {@link InMemoryMutationLog} in vitest while
 * production uses the IDB implementation. Both impls honor the same
 * contract: append-only, dedup by `mutationId`, totally-ordered by
 * HLC string codec.
 */

import { hlcToString, type MutationEnvelope } from '@openheaders/core/sync';
import type { WriteMaker } from './write-source';

export interface MutationLog {
  /**
   * Append one envelope. Idempotent — duplicate `mutationId` is a no-op.
   * `madeBy` is who made it, kept beside the row ({@link makersOf}): the
   * engine always says it; a seed that does not know leaves it out.
   */
  append(env: MutationEnvelope, madeBy?: WriteMaker): Promise<void>;

  /**
   * Atomic-ish multi-append. The store-level guarantee is "all or
   * nothing per call"; partial-write recovery is the oracle's
   * concern (it owns the per-batch lock). One `madeBy` for the batch,
   * as {@link append}'s.
   */
  appendAll(envs: MutationEnvelope[], madeBy?: WriteMaker): Promise<void>;

  /**
   * The wire's ordered read: every envelope since `sinceHlcKey`
   * (exclusive), oldest-first; `null` reads from the start. A log that
   * scopes rows to a git branch answers with the trunk plus the active
   * branch here — the view a peer of this host is given. The argument
   * is the {@link hlcToString} encoding so callers can persist a
   * watermark without deserializing it.
   */
  readSince(sinceHlcKey: string | null): AsyncIterable<MutationEnvelope>;

  /**
   * The boot replay's read: every envelope of the scope in stored
   * order, whatever stamp a row carries. The oracle's store applies
   * each committed batch as it arrives and never consults a branch, so
   * the replay that rebuilds it is the whole scope — a branch-filtered
   * replay would omit rows the store applied and boot into a state the
   * host never held.
   */
  readAll(): AsyncIterable<MutationEnvelope>;

  /** Cheap dedup query — used by transport-level "did we already see this?" checks. */
  hasMutation(mutationId: string): Promise<boolean>;

  /**
   * The subset of `ids` this scope's log already holds — the oracle's
   * commit-point novelty check, answered by the durable index in one
   * read per batch so a replayed envelope is classified before any
   * store write, on every boot, whatever the in-memory sets remember.
   */
  knownMutationIds(ids: readonly string[]): Promise<ReadonlySet<string>>;

  /**
   * Drop every envelope with HLC < `beforeHlcKey`. Driven by the
   * compaction watermark matrix (§9.3). Tombstones are the oracle's
   * problem; this layer is dumb storage.
   */
  truncateBefore(beforeHlcKey: string): Promise<void>;

  /**
   * Drop every envelope in this scope whose `orgId` matches — the
   * backend-eviction primitive (Discard on a consumed workspace). The
   * evicted org's rows must stop folding into the scope's state
   * vector so a later re-join is a genuine first join. Returns the
   * purged `mutationId`s so the caller can clear the document store's
   * dedup set — the re-joined peer streams the SAME envelopes again
   * and they must not read as duplicates.
   */
  purgeOrg(orgId: string): Promise<string[]>;

  /**
   * Take the named envelopes out of this scope's log, whatever branch
   * stamped them — the removal an undo rests on: a refused write leaves
   * the host's history and nothing is minted. Returns the envelopes
   * removed, in stored order; an id the scope does not hold is skipped.
   * As with {@link purgeOrg}, the caller forgets the ids in the dedup
   * layers above the log.
   */
  removeMutations(mutationIds: readonly string[]): Promise<MutationEnvelope[]>;

  /**
   * Who made each of `mutationIds` that this scope holds, as its append
   * said. An id the scope does not hold is left out, and so is a row
   * whose append said nothing — a seed, or one written before the log
   * kept this: a write nobody is known to have made is never undone.
   */
  makersOf(mutationIds: readonly string[]): Promise<ReadonlyMap<string, WriteMaker>>;
}

/** Test/seed implementation. Production callers use {@link openIdbMutationLog}. */
export class InMemoryMutationLog implements MutationLog {
  private readonly entries = new Map<string, MutationEnvelope>();
  private readonly seen = new Set<string>();
  private readonly makers = new Map<string, WriteMaker>();

  async append(env: MutationEnvelope, madeBy?: WriteMaker): Promise<void> {
    if (this.seen.has(env.mutationId)) return;
    this.seen.add(env.mutationId);
    this.entries.set(hlcToString(env.hlc), env);
    if (madeBy !== undefined) this.makers.set(env.mutationId, madeBy);
  }

  async appendAll(envs: MutationEnvelope[], madeBy?: WriteMaker): Promise<void> {
    for (const env of envs) await this.append(env, madeBy);
  }

  async *readSince(sinceHlcKey: string | null): AsyncIterable<MutationEnvelope> {
    const keys = [...this.entries.keys()].sort();
    for (const key of keys) {
      if (sinceHlcKey !== null && key <= sinceHlcKey) continue;
      const env = this.entries.get(key);
      if (env) yield env;
    }
  }

  readAll(): AsyncIterable<MutationEnvelope> {
    return this.readSince(null);
  }

  async hasMutation(mutationId: string): Promise<boolean> {
    return this.seen.has(mutationId);
  }

  async knownMutationIds(ids: readonly string[]): Promise<ReadonlySet<string>> {
    return new Set(ids.filter((id) => this.seen.has(id)));
  }

  async truncateBefore(beforeHlcKey: string): Promise<void> {
    for (const key of [...this.entries.keys()]) {
      if (key < beforeHlcKey) {
        const env = this.entries.get(key);
        if (env) this.forget(env.mutationId);
        this.entries.delete(key);
      }
    }
  }

  async purgeOrg(orgId: string): Promise<string[]> {
    const purged: string[] = [];
    for (const [key, env] of [...this.entries]) {
      if (env.orgId !== orgId) continue;
      purged.push(env.mutationId);
      this.forget(env.mutationId);
      this.entries.delete(key);
    }
    return purged;
  }

  async removeMutations(mutationIds: readonly string[]): Promise<MutationEnvelope[]> {
    const named = new Set(mutationIds);
    const removed: MutationEnvelope[] = [];
    for (const key of [...this.entries.keys()].sort()) {
      const env = this.entries.get(key);
      if (!env || !named.has(env.mutationId)) continue;
      removed.push(env);
      this.forget(env.mutationId);
      this.entries.delete(key);
    }
    return removed;
  }

  async makersOf(mutationIds: readonly string[]): Promise<ReadonlyMap<string, WriteMaker>> {
    const makers = new Map<string, WriteMaker>();
    for (const id of mutationIds) {
      const madeBy = this.makers.get(id);
      if (madeBy !== undefined) makers.set(id, madeBy);
    }
    return makers;
  }

  private forget(mutationId: string): void {
    this.seen.delete(mutationId);
    this.makers.delete(mutationId);
  }
}
