/**
 * In-memory document store — the reference implementation of the
 * local oracle's apply path. Holds per-entity state, dedup set, and
 * exposes `apply()` and `materialize()`.
 *
 * Intentional non-features in this layer:
 *   - persistence (delegated to {@link PersistenceBackend})
 *   - lock acquisition (the caller — local oracle or property test
 *     harness — holds the per-entity lock)
 *   - broadcast (oracle responsibility)
 *
 * That separation is what makes this class swappable into both the
 * production oracle and the property-test harness without changes.
 */

import type { EntityType, MutationEnvelope } from '../envelope';
import type { HLC } from '../hlc';
import { applyMutation } from '../mutators';
import {
  isEntityDeleted,
  type LiveOrderedItem,
  latestSetWriteHlcAt,
  liveOrderedItemsAt,
  newEntityState,
} from '../mutators/state';
import type { EntityState, FieldOrigin, MutatorOutcome } from '../mutators/types';
import { EMPTY_ENTITY_SCHEMA_REGISTRY, type EntitySchemaRegistry } from '../schema';
import { canonicalJson } from './canonical';
import { collectLiveFieldAuthors, type MaterializedEntity, materializeEntity } from './materialize';

const entityKey = (type: EntityType, id: string): string => `${type}:${id}`;

/**
 * Opaque snapshot of the store's mutable state. Returned by
 * {@link InMemoryDocumentStore.snapshot} and consumed by
 * {@link InMemoryDocumentStore.restore} — purpose-built for the
 * oracle's per-batch rollback (§11.2). Treat as a black box.
 */
export interface DocumentStoreSnapshot {
  readonly entities: Map<string, EntityState>;
  readonly appliedMutationIds: Set<string>;
}

export class InMemoryDocumentStore {
  private readonly entities = new Map<string, EntityState>();
  private readonly appliedMutationIds = new Set<string>();
  private readonly schemas: EntitySchemaRegistry;

  constructor(schemas: EntitySchemaRegistry = EMPTY_ENTITY_SCHEMA_REGISTRY) {
    this.schemas = schemas;
  }

  apply(envelope: MutationEnvelope, applyOrigin: FieldOrigin = 'local'): MutatorOutcome {
    if (this.appliedMutationIds.has(envelope.mutationId)) {
      return { status: 'duplicate' };
    }

    const key = entityKey(envelope.body.type, envelope.body.id);
    let state = this.entities.get(key);
    if (!state) {
      state = newEntityState(envelope.body.type, envelope.body.id);
      this.entities.set(key, state);
    }

    const outcome = applyMutation(state, envelope, applyOrigin);
    this.appliedMutationIds.add(envelope.mutationId);
    return outcome;
  }

  /** True if a mutationId has already been seen (dedup query for transports). */
  hasMutation(mutationId: string): boolean {
    return this.appliedMutationIds.has(mutationId);
  }

  /**
   * Whether `(type, id)` stands deleted — a tombstone no later restore
   * has lifted. `materializeOne` answers `null` for both a deleted
   * entity and one this store never saw; the tree reconciler needs the
   * difference — delete-wins extends to a child only when its container
   * is KNOWN deleted, an unknown container keeps the child on the
   * by-path net.
   */
  isTombstoned(type: EntityType, id: string): boolean {
    const state = this.entities.get(entityKey(type, id));
    return state !== undefined && isEntityDeleted(state);
  }

  /**
   * Whether any mutation ever touched an entity of `type` — a replayed
   * log holds a row of it, deleted or not. The boot-time migration
   * guard: a cache whose type the log never mentions seeds its stored
   * projection once; a type the log knows is the log's to describe,
   * whatever the projection holds. An early-exit scan over the entity
   * states, no materialization.
   */
  hasEntityOfType(type: EntityType): boolean {
    for (const state of this.entities.values()) {
      if (state.type === type) return true;
    }
    return false;
  }

  /**
   * Live members of a set at `(type, id, setPath)`, sorted by order key
   * (with itemId tie-break). Surfaces this for write-side helpers that
   * need to enumerate current itemIds — e.g. a partial-update flow that
   * replaces a set's contents must emit `removeFromSet` for every live
   * itemId before adding fresh members. Returns `[]` when the entity
   * doesn't exist or the set is empty.
   */
  liveSetItems(type: EntityType, id: string, setPath: string): Array<{ itemId: string; item: unknown }> {
    const state = this.entities.get(entityKey(type, id));
    if (!state) return [];
    return liveOrderedItemsAt(state, setPath).map(({ itemId, item }) => ({ itemId, item }));
  }

  /**
   * Same as {@link liveSetItems} but exposes the per-entry order key
   * and add-HLC. Write-side helpers that need to PRESERVE position on
   * a replace (e.g. workspace rename without reorder) re-emit
   * `addToSet` with the existing key; callers computing a NEW position
   * via `keyBetween` read the neighbours' keys here; the tree index
   * ranks a child's competing parent slots by `addHlc`. Internal-shape
   * consumers only — the public projectors should keep using the
   * keyless variant.
   */
  liveOrderedSetItems(type: EntityType, id: string, setPath: string): LiveOrderedItem[] {
    const state = this.entities.get(entityKey(type, id));
    if (!state) return [];
    return liveOrderedItemsAt(state, setPath);
  }

  /**
   * The HLC of the latest statement a set holds about `itemId` — the
   * winning add or the tombstone, whichever is later — or `null` when
   * the set never heard of it. The live reads above hide a tombstoned
   * member; a catalog migrating members from one key shape to another
   * needs to know that the new key has spoken, even when its last word
   * was a remove. See `latestSetWriteHlcAt`.
   */
  latestSetWriteHlc(type: EntityType, id: string, setPath: string, itemId: string): HLC | null {
    const state = this.entities.get(entityKey(type, id));
    if (!state) return null;
    return latestSetWriteHlcAt(state, setPath, itemId);
  }

  /**
   * Materialize a single entity by `(type, id)`. Returns `null` when
   * the entity is unknown or has been tombstoned (delete-wins, §7.2).
   * Hot path for per-envelope projectors that don't want to pay the
   * sort cost of `materializeAll`.
   */
  materializeOne(type: EntityType, id: string): MaterializedEntity | null {
    const state = this.entities.get(entityKey(type, id));
    if (!state) return null;
    return materializeEntity(state, this.schemas.get(type));
  }

  /**
   * Every user id a field this store shows was last written by — the
   * union of what each entity's `fieldAuthors` would hold. A scan over
   * the entity states: nothing is materialized and nothing sorted, so a
   * pass at a scope's load can afford it.
   */
  liveFieldAuthors(): Set<string> {
    const authors = new Set<string>();
    for (const state of this.entities.values()) {
      collectLiveFieldAuthors(state, this.schemas.get(state.type), authors);
    }
    return authors;
  }

  /** Materialized, deletion-filtered snapshot list, sorted by (type, id). */
  materializeAll(): MaterializedEntity[] {
    const out: MaterializedEntity[] = [];
    for (const state of this.entities.values()) {
      const m = materializeEntity(state, this.schemas.get(state.type));
      if (m) out.push(m);
    }
    out.sort((a, b) => {
      if (a.type !== b.type) return a.type < b.type ? -1 : 1;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
    return out;
  }

  /**
   * Host-local eviction surgery: delete one set item's entire CRDT
   * record — live entry, tombstone, and order key — without minting a
   * `removeFromSet`. Unlike a tombstone (delete-wins forever, §7.2),
   * an evicted item re-materializes when any peer's `addToSet`
   * arrives, whatever its HLC. Returns true when a live entry or
   * tombstone existed for the itemId.
   */
  evictSetItem(type: EntityType, id: string, setPath: string, itemId: string): boolean {
    const state = this.entities.get(entityKey(type, id));
    if (!state) return false;
    const hadItem = state.setItems.get(setPath)?.delete(itemId) ?? false;
    const hadTombstone = state.setTombstones.get(setPath)?.delete(itemId) ?? false;
    state.setOrder.get(setPath)?.delete(itemId);
    return hadItem || hadTombstone;
  }

  /**
   * Drop mutation ids from the dedup set so the SAME envelopes can
   * re-apply later. Pairs with a mutation-log purge: after an evicted
   * scope's rows are dropped, a re-joined peer streams the original
   * envelopes again and they must not read as duplicates.
   */
  forgetMutations(mutationIds: Iterable<string>): void {
    for (const id of mutationIds) this.appliedMutationIds.delete(id);
  }

  /**
   * Canonical JSON of the full materialized snapshot. Two stores that
   * applied the same mutation set in different orders must agree on
   * this string — that's the property-test invariant.
   */
  canonicalSnapshot(): string {
    return canonicalJson(this.materializeAll());
  }

  /**
   * Capture a deep clone of internal state. Paired with
   * {@link restore} to give the local oracle per-batch rollback
   * (§11.2 all-or-nothing) without exposing field-level access.
   */
  snapshot(): DocumentStoreSnapshot {
    const entities = new Map<string, EntityState>();
    for (const [k, state] of this.entities) entities.set(k, cloneEntityState(state));
    return { entities, appliedMutationIds: new Set(this.appliedMutationIds) };
  }

  /** Restore previously-{@link snapshot snapshot}ed state in place. */
  restore(snap: DocumentStoreSnapshot): void {
    this.entities.clear();
    for (const [k, state] of snap.entities) this.entities.set(k, cloneEntityState(state));
    this.appliedMutationIds.clear();
    for (const id of snap.appliedMutationIds) this.appliedMutationIds.add(id);
  }
}

function cloneEntityState(state: EntityState): EntityState {
  return {
    type: state.type,
    id: state.id,
    tombstone: state.tombstone,
    restoreHlc: state.restoreHlc,
    createHlc: state.createHlc,
    fieldValues: new Map(state.fieldValues),
    fieldTombstones: new Map(state.fieldTombstones),
    setItems: cloneNestedMap(state.setItems),
    setTombstones: cloneNestedMap(state.setTombstones),
    setOrder: cloneNestedMap(state.setOrder),
  };
}

function cloneNestedMap<V>(map: Map<string, Map<string, V>>): Map<string, Map<string, V>> {
  const out = new Map<string, Map<string, V>>();
  for (const [k, inner] of map) out.set(k, new Map(inner));
  return out;
}
