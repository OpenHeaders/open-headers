/**
 * Local oracle (Phase A R3) — entity-agnostic by implementation.
 *
 * Dispatches solely on `envelope.body.type`; Rule, Environment, and
 * future entity types share one apply path. The class was named
 * `RuleOracle` while Phase A only had Rule; renamed in Phase B once
 * Environment landed as a second consumer.
 *
 * Per the sync-engine design §11.1 the oracle:
 *
 *   1. Serializes concurrent mutations from multiple surfaces via
 *      `withLock(entityLockName(ws, type, id))` — the lock is
 *      correctness-load-bearing, not just materialization-consistency
 *      (§6.3 / §22.1).
 *   2. Decides novelty once, at this commit point, against the durable
 *      mutation log (§6.3 / §15): an envelope the log already holds is
 *      a duplicate — not applied, not appended, not broadcast, its HLC
 *      still observed — whatever the in-memory sets remember after a
 *      restart. Every replay path (wire echo, catch-up, snapshot plus
 *      delta overlap, a re-seed) is side-effect free by construction.
 *   3. Runs the authoritative mutator on the novel envelopes,
 *      materializes the snapshot, broadcasts `(envelope, outcome)` to
 *      every surface (incl. the originator) for ack.
 *   4. Persists the novel envelopes to the mutation log and the
 *      side-effect intents they derive (§18.1 — intents follow the
 *      commit, through the one `deriveSideEffectsForEnvelope` mapping)
 *      to the pending-intents store.
 *   5. Boots by replaying the log (§9.1: the log is the source of truth
 *      and every store derives from it) — {@link EntityOracle.hydrate}
 *      applies the stored envelopes without committing anything.
 *   6. Re-makes its store in place from the log after log surgery —
 *      {@link EntityOracle.remakeFromLog}, alone at the scope's gate
 *      (`scope-gate.ts`) that every apply passes through.
 *
 * Per-batch all-or-nothing (§11.2) over the novel subset: if any
 * constituent fails the mutator (status `schema-rejected` /
 * `invalid-path` / surface-thrown), the whole batch is rolled back —
 * nothing broadcast, nothing persisted, structured error returned.
 *
 * The class is test-friendly by construction: `lock`, `log`,
 * `intents`, and `broadcast` are injected. Production wires them to
 * real `withLock` + `IdbMutationLog` + `IdbPendingIntents` + the
 * chrome.runtime broadcast adapter; tests pass in-memory fakes.
 */

import {
  compareHlc,
  deriveSideEffectsForEnvelope,
  type EntitySchemaRegistry,
  type HLC,
  InMemoryDocumentStore,
  type LiveOrderedItem,
  type MutationBatch,
  type MutationEnvelope,
  type MutatorOutcome,
  type MutatorStatus,
} from '@openheaders/core/sync';
import type { MutationBroadcast } from './broadcast';
import type { PersonWriteJudge } from './door/judge';
import { priorHeldBy } from './door/prior';
import type { MutationLog } from './mutation-log';
import type { PendingIntents } from './pending-intents';
import { createScopeGate } from './scope-gate';
import { fieldOriginOf, makerOf, personBehind, type WriteSource } from './write-source';

/** Acquires `(workspaceId, type, entityId)` locks. */
export type LockAcquirer = <T>(workspaceId: string, type: string, entityId: string, fn: () => Promise<T>) => Promise<T>;

export interface OracleApplyResult {
  ok: boolean;
  outcomes: Array<{ envelope: MutationEnvelope; outcome: MutatorOutcome }>;
  /** Set when `ok === false` — names the constituent that broke the batch. */
  failure?: { mutationId: string; status: MutatorStatus; detail?: string };
}

const ROLLBACK_STATUSES: ReadonlySet<MutatorStatus> = new Set<MutatorStatus>([
  'invalid-path',
  'schema-rejected',
  'unknown-mutator-version',
]);

const DUPLICATE: MutatorOutcome = { status: 'duplicate' };

export interface OracleConfig {
  workspaceId: string;
  lock: LockAcquirer;
  log: MutationLog;
  intents: PendingIntents;
  broadcast: MutationBroadcast;
  /** Optional initial document store — defaults to a fresh in-memory one
   *  configured with `schemas` if supplied. */
  store?: InMemoryDocumentStore;
  /** Schema registry consulted by the materializer to canonicalize
   *  empty set-modeled paths to `[]`. Optional; absent registry keeps
   *  the legacy "untouched paths are absent" shape. */
  schemas?: EntitySchemaRegistry;
  /**
   * Local-write schema gate. When present, every batch applied with
   * `applyOrigin === 'local'` has each touched entity's materialized
   * post-state validated before commit; a non-null return (the
   * path-bearing detail) rolls the whole batch back with status
   * `schema-rejected`. Scoped to LOCAL writes only by design: inbound
   * peer envelopes, hydration seeds, and snapshot replay must apply
   * whatever the CRDT converged on — a replica-side validation veto
   * would fork convergence. Malformed persisted data is instead
   * absorbed by the tolerant read gates. Return `null` for entity
   * types the caller does not gate.
   */
  validateLocalWrite?: (type: string, data: unknown) => string | null;
  /**
   * The door (`./door`). When present, a batch a person made is judged
   * by what its writes ask before any of them is stored; a refusal
   * answers a failed apply with status `permission-denied` and touches
   * nothing. A batch the host made on its own and one a back end sent
   * are never asked. Optional, as the schema gate is: an engine built
   * bare judges nobody.
   */
  judgePersonWrite?: PersonWriteJudge;
  /**
   * Fired with the batch's highest HLC after every successful commit
   * and after a batch the log already held in full — a replay is still
   * an observation. Wired to the owning sequencer's `observe()` at construction so the
   * NEXT local mint strictly exceeds every envelope of a
   * multi-envelope batch — `mintBatch` ticks each envelope's logical
   * component past the context's base HLC, and without this fold a
   * same-millisecond follow-up mint could collide with a ticked
   * envelope and lose the LWW compare it should win.
   */
  onBatchApplied?: (maxHlc: HLC) => void;
}

/** The reads a projection of the engine's items asks. */
export type EntityReads = Pick<
  EntityOracle,
  'materializeOne' | 'materializeAll' | 'liveSetItems' | 'liveOrderedSetItems' | 'revision'
>;

export class EntityOracle {
  private readonly store: InMemoryDocumentStore;
  private readonly gate = createScopeGate();
  private committed = 0;

  constructor(private readonly cfg: OracleConfig) {
    this.store = cfg.store ?? new InMemoryDocumentStore(cfg.schemas);
  }

  /**
   * Monotonic count of committed state changes (applied batches,
   * eviction surgery, a re-make). Read-side memos key on it: a derived
   * view built at revision N is exact until the next commit bumps it.
   * Bumped BEFORE the batch broadcasts, so every projector run by that
   * broadcast sees the post-commit revision.
   */
  get revision(): number {
    return this.committed;
  }

  /**
   * Apply a batch all-or-nothing under the per-entity lock(s) it
   * touches. A batch that targets multiple entities acquires their
   * locks in deterministic order to avoid deadlock. Envelopes the
   * durable log already holds come back with outcome `duplicate` and
   * touch nothing; a batch with no novel envelope commits nothing and
   * still answers `ok`. Every caller says where the batch comes from
   * ({@link WriteSource}); there is no default. A batch a person made is
   * asked at the door first ({@link OracleConfig.judgePersonWrite}).
   */
  async apply(batch: MutationBatch, source: WriteSource): Promise<OracleApplyResult> {
    if (batch.mutations.length === 0) {
      return { ok: true, outcomes: [] };
    }
    const targets = collectEntityTargets(batch.mutations);
    return this.gate.shared(() => this.lockChain(targets, async () => this.applyUnderLock(batch, source)));
  }

  /** Direct snapshot read for surfaces that need the materialized view. */
  materializeAll() {
    return this.store.materializeAll();
  }

  /**
   * Materialize a single entity. Returns `null` for unknown or
   * tombstoned ids — broadcast projectors use this to attach
   * post-commit state without paying the full sort cost of
   * {@link materializeAll}.
   */
  materializeOne(type: string, id: string) {
    return this.store.materializeOne(type, id);
  }

  /** Every user id behind a field this scope shows — see `InMemoryDocumentStore.liveFieldAuthors`. */
  liveFieldAuthors(): Set<string> {
    return this.store.liveFieldAuthors();
  }

  /** Whether `(type, id)` is known deleted — see `InMemoryDocumentStore.isTombstoned`. */
  isTombstoned(type: string, id: string): boolean {
    return this.store.isTombstoned(type, id);
  }

  /**
   * Whether the replayed log holds any row of `type` — see
   * `InMemoryDocumentStore.hasEntityOfType`. The caches' one-time
   * migration guard: a type the log never mentions is seeded from the
   * stored projection once; a type it knows is never seeded again.
   */
  hasEntityOfType(type: string): boolean {
    return this.store.hasEntityOfType(type);
  }

  /**
   * Read live `(itemId, item)` pairs at a set path. Write-side helpers
   * (rule-store's partial-update path) consult this to enumerate the
   * itemIds they need to emit `removeFromSet` against — the materialized
   * view strips itemIds, so it can't answer this question.
   */
  liveSetItems(type: string, id: string, setPath: string): Array<{ itemId: string; item: unknown }> {
    return this.store.liveSetItems(type, id, setPath);
  }

  /**
   * Same as {@link liveSetItems} but exposes the per-entry order key
   * and add-HLC. Used by write-side helpers that need to PRESERVE an
   * entry's position on a replace (e.g. workspace rename), compute a
   * fresh key via `keyBetween` against the neighbours, or rank a
   * child's competing parent slots (the tree index).
   */
  liveOrderedSetItems(type: string, id: string, setPath: string): LiveOrderedItem[] {
    return this.store.liveOrderedSetItems(type, id, setPath);
  }

  /**
   * The HLC of the latest statement a set holds about `itemId` (its
   * winning add or its tombstone), `null` when the set never heard of
   * it — see `InMemoryDocumentStore.latestSetWriteHlc`. The pause-markers
   * boot migration reads it to tell a version-1 member a version-2 remove
   * superseded from one the log never re-keyed.
   */
  latestSetWriteHlc(type: string, id: string, setPath: string, itemId: string): HLC | null {
    return this.store.latestSetWriteHlc(type, id, setPath, itemId);
  }

  /**
   * The engine's reads as they would answer with `envelopes` applied to
   * `(type, id)`, nothing of it kept — see
   * `InMemoryDocumentStore.readsWith`. A view of the engine as it stands
   * at the call: read at once, never held across a commit.
   */
  readsWith(
    type: string,
    id: string,
    envelopes: readonly MutationEnvelope[],
    opts?: { pastDelete?: boolean },
  ): EntityReads {
    return { ...this.store.readsWith(type, id, envelopes, opts), revision: this.committed };
  }

  /**
   * Host-local eviction surgery (backend Discard): under the entity
   * lock, delete one set item's CRDT record without a tombstone and
   * forget the purged mutation ids so a re-joined peer's replay of
   * the SAME envelopes re-applies instead of deduping. No broadcast —
   * nothing was minted; the caller refreshes its cache explicitly.
   */
  async evictSetItem(type: string, id: string, setPath: string, itemId: string, forgetIds: string[]): Promise<void> {
    await this.gate.shared(() =>
      this.cfg.lock(this.cfg.workspaceId, type, id, async () => {
        this.store.evictSetItem(type, id, setPath, itemId);
        this.store.forgetMutations(forgetIds);
        this.committed += 1;
      }),
    );
  }

  /**
   * Re-make the store in place from this scope's durable log — what log
   * surgery owes the engine: the store is a fold of the log, and a log
   * that lost rows is folded again. Runs alone at the scope's gate, so
   * every apply already running has reached the log before the rows are
   * read and every apply that arrives waits for the re-made store.
   * `surgery`, when given, runs first inside the same hold — no apply
   * lands between a removal and the replay; it must not apply to this
   * engine.
   *
   * The rows are buffered, replayed into a fresh store as the boot
   * replays them ({@link hydrate}: stored order, `inbound` field origin,
   * a refused row skipped) and swapped in whole, so the engine reads as
   * it would after a restart — a removed write's state is gone and its
   * id forgotten. Nothing is appended, no intent derives, no envelope is
   * broadcast: the revision bumps and the bus says "re-made" once,
   * before any waiting apply runs. A `surgery` or a read that rejects
   * leaves the store as it was and rejects the call. Returns the number
   * of envelopes replayed.
   */
  async remakeFromLog(surgery?: () => Promise<void>): Promise<number> {
    return this.gate.alone(async () => {
      if (surgery) await surgery();
      const stored: MutationEnvelope[] = [];
      for await (const env of this.cfg.log.readAll()) stored.push(env);
      const remade = new InMemoryDocumentStore(this.cfg.schemas);
      for (const env of stored) remade.apply(env, 'inbound');
      this.store.restore(remade.snapshot());
      this.committed += 1;
      this.cfg.broadcast.publishRemade();
      return stored.length;
    });
  }

  /**
   * Replay this scope's durable log into the store — the boot path.
   * The envelopes apply in the order given (the log's stored order:
   * `hlc_key, mutation_id`) with an `inbound` field origin; their ids
   * prime the store's applied set so a later redelivery reads as a
   * duplicate at either layer. Nothing is appended, no intent derives,
   * nothing broadcasts: a replay is not a commit. The highest HLC folds
   * into the sequencer and the revision bumps once at the end. A row
   * the mutator refuses is skipped — the log is history, not a batch to
   * roll back. The batch-replay invariants carry the rest: ticked HLCs
   * order a batch, a leaf replayed ahead of its create stays invisible
   * until the create lands, singletons are observable without one.
   *
   * No lock is taken. The owning service's hydration gate is what every
   * writer of this oracle awaits, so the replay has nothing to order
   * against; the loop itself is one synchronous block, and a write that
   * did slip in between the buffering and the loop converges by LWW the
   * same way a peer's would. A chain of one lock per distinct entity
   * would hold hundreds of nested locks for the whole replay on a large
   * scope and fail the boot on the first contended one. Returns the
   * number of envelopes replayed.
   */
  async hydrate(envelopes: AsyncIterable<MutationEnvelope> | readonly MutationEnvelope[]): Promise<number> {
    const stored: MutationEnvelope[] = [];
    for await (const env of envelopes) stored.push(env);
    if (stored.length === 0) return 0;
    for (const env of stored) this.store.apply(env, 'inbound');
    this.committed += 1;
    this.observeEnvelopes(stored);
    return stored.length;
  }

  // ── internals ────────────────────────────────────────────────────

  private async applyUnderLock(batch: MutationBatch, source: WriteSource): Promise<OracleApplyResult> {
    // Novelty against the durable log, before any store write: the
    // in-memory sets start empty on every boot, the log does not.
    const known = await this.cfg.log.knownMutationIds(batch.mutations.map((env) => env.mutationId));
    const novel = batch.mutations.filter((env) => !known.has(env.mutationId));
    if (novel.length === 0) {
      this.observeEnvelopes(batch.mutations);
      return { ok: true, outcomes: batch.mutations.map((envelope) => ({ envelope, outcome: DUPLICATE })) };
    }

    const person = personBehind(source);
    if (person !== null && this.cfg.judgePersonWrite) {
      const refusal = this.cfg.judgePersonWrite(novel, person, priorHeldBy(this.store));
      if (refusal !== null) return { ok: false, outcomes: [], failure: refusal };
    }

    const applyOrigin = fieldOriginOf(source);
    const snapshot = this.store.snapshot();
    const outcomes: Array<{ envelope: MutationEnvelope; outcome: MutatorOutcome }> = [];

    for (const env of batch.mutations) {
      if (known.has(env.mutationId)) {
        outcomes.push({ envelope: env, outcome: DUPLICATE });
        continue;
      }
      const outcome = this.store.apply(env, applyOrigin);
      outcomes.push({ envelope: env, outcome });
      if (ROLLBACK_STATUSES.has(outcome.status)) {
        this.store.restore(snapshot);
        return {
          ok: false,
          outcomes,
          failure: { mutationId: env.mutationId, status: outcome.status, detail: outcome.detail },
        };
      }
    }

    // Local-write schema gate (see OracleConfig.validateLocalWrite):
    // each touched entity's materialized post-state must satisfy its
    // registered schema before the batch commits. Tombstoned and
    // not-yet-created entities materialize to null and are skipped —
    // deletes always pass, and an update racing ahead of its create
    // is judged once the create lands.
    if (applyOrigin === 'local' && this.cfg.validateLocalWrite) {
      for (const { type, id } of collectEntityTargets(novel)) {
        const materialized = this.store.materializeOne(type, id);
        if (!materialized) continue;
        const detail = this.cfg.validateLocalWrite(type, materialized.data);
        if (detail === null) continue;
        this.store.restore(snapshot);
        const env = novel.find((m) => m.body.type === type && m.body.id === id);
        return {
          ok: false,
          outcomes,
          failure: {
            mutationId: env?.mutationId ?? novel[0].mutationId,
            status: 'schema-rejected',
            detail: `${type} ${id}: ${detail}`,
          },
        };
      }
    }

    // Commit: the novel envelopes reach the log, the intents they
    // derive reach the runners, and only they broadcast — a duplicate
    // is silent. The store already holds the post-batch state; bump
    // before the durable appends so a read that interleaves with them
    // keys its memo on the state it actually sees.
    this.committed += 1;
    await this.cfg.log.appendAll(novel, makerOf(source));
    const intents = novel.flatMap(deriveSideEffectsForEnvelope);
    if (intents.length > 0) await this.cfg.intents.enqueueAll(intents);

    // One announcement for the batch: its events in order, then settled
    // once — a projection of the store is re-made per batch, not per
    // envelope.
    this.cfg.broadcast.publishBatch(
      outcomes
        .filter(({ outcome }) => outcome.status !== 'duplicate')
        .map(({ envelope, outcome }) => ({ envelope, outcome, batchId: batch.batchId, applyOrigin })),
    );
    this.observeEnvelopes(batch.mutations);
    return { ok: true, outcomes };
  }

  private observeEnvelopes(envelopes: ReadonlyArray<MutationEnvelope>): void {
    if (!this.cfg.onBatchApplied) return;
    let max: HLC | null = null;
    for (const env of envelopes) {
      if (!max || compareHlc(env.hlc, max) > 0) max = env.hlc;
    }
    if (max) this.cfg.onBatchApplied(max);
  }

  private async lockChain<T>(targets: ReadonlyArray<{ type: string; id: string }>, fn: () => Promise<T>): Promise<T> {
    if (targets.length === 0) return fn();
    const [head, ...rest] = targets;
    return this.cfg.lock(this.cfg.workspaceId, head.type, head.id, () => this.lockChain(rest, fn));
  }
}

function collectEntityTargets(envelopes: ReadonlyArray<MutationEnvelope>): Array<{ type: string; id: string }> {
  const seen = new Set<string>();
  const out: Array<{ type: string; id: string }> = [];
  for (const env of envelopes) {
    const key = `${env.body.type}:${env.body.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ type: env.body.type, id: env.body.id });
  }
  // Deterministic acquisition order avoids deadlock if two batches
  // touch the same multi-entity set in different declaration order.
  out.sort((a, b) => (a.type === b.type ? (a.id < b.id ? -1 : 1) : a.type < b.type ? -1 : 1));
  return out;
}
