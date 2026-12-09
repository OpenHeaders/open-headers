/**
 * Pure helpers for {@link EntityState} updates. The document store
 * holds these maps; mutators receive a state and a fresh envelope
 * and produce a status. State is mutated in place under the
 * per-entity lock — the lock guarantees complete observation, so
 * imperative mutation is safe and avoids per-mutation cloning of
 * potentially large maps.
 */

import type { EntityType } from '../envelope';
import type { HLC } from '../hlc';
import { compareHlc } from '../hlc';
import { seedKey } from '../order';
import type { EntityState, FieldOrigin } from './types';

export function newEntityState(type: EntityType, id: string): EntityState {
  return {
    type,
    id,
    tombstone: null,
    restoreHlc: null,
    createHlc: null,
    fieldValues: new Map(),
    fieldTombstones: new Map(),
    setItems: new Map(),
    setTombstones: new Map(),
    setOrder: new Map(),
  };
}

/** Write a field value if `hlc` exceeds the existing entry's HLC. Returns true on apply. */
export function writeFieldIfNewer(
  state: EntityState,
  path: string,
  value: unknown,
  hlc: HLC,
  origin: FieldOrigin,
  author: string | undefined,
): boolean {
  const existing = state.fieldValues.get(path);
  if (existing && compareHlc(hlc, existing.hlc) <= 0) return false;
  state.fieldValues.set(path, author === undefined ? { value, hlc, origin } : { value, hlc, origin, author });
  return true;
}

/** Write a field tombstone if `hlc` exceeds the existing entry's HLC. */
export function writeFieldTombstoneIfNewer(state: EntityState, path: string, hlc: HLC): boolean {
  const existing = state.fieldTombstones.get(path);
  if (existing && compareHlc(hlc, existing) <= 0) return false;
  state.fieldTombstones.set(path, hlc);
  return true;
}

export function writeSetAddIfNewer(state: EntityState, path: string, itemId: string, item: unknown, hlc: HLC): boolean {
  let bucket = state.setItems.get(path);
  if (!bucket) {
    bucket = new Map();
    state.setItems.set(path, bucket);
  }
  const existing = bucket.get(itemId);
  if (existing && compareHlc(hlc, existing.addHlc) <= 0) return false;
  bucket.set(itemId, { item, addHlc: hlc });
  return true;
}

export function writeSetTombstoneIfNewer(state: EntityState, path: string, itemId: string, hlc: HLC): boolean {
  let bucket = state.setTombstones.get(path);
  if (!bucket) {
    bucket = new Map();
    state.setTombstones.set(path, bucket);
  }
  const existing = bucket.get(itemId);
  if (existing && compareHlc(hlc, existing) <= 0) return false;
  bucket.set(itemId, hlc);
  return true;
}

/** Write the entity's tombstone if `hlc` exceeds the one held. */
export function writeEntityTombstone(state: EntityState, hlc: HLC): boolean {
  if (state.tombstone && compareHlc(hlc, state.tombstone) <= 0) return false;
  state.tombstone = hlc;
  return true;
}

/** Write the entity's restore mark if `hlc` exceeds the one held. */
export function writeEntityRestoreIfNewer(state: EntityState, hlc: HLC): boolean {
  if (state.restoreHlc && compareHlc(hlc, state.restoreHlc) <= 0) return false;
  state.restoreHlc = hlc;
  return true;
}

/**
 * Whether the entity stands deleted (§7.2): it holds a tombstone no
 * later restore has lifted. Existence is last-writer-wins between a
 * `delete` and a restoring `create`, and nothing else writes it — an
 * edit or a plain create never brings a deleted entity back.
 */
export function isEntityDeleted(state: EntityState): boolean {
  if (state.tombstone === null) return false;
  return state.restoreHlc === null || compareHlc(state.restoreHlc, state.tombstone) <= 0;
}

/**
 * Whether a write at `hlc` belongs to the entity as it stands. A
 * restore starts the entity over: what was written before it — a field,
 * a set member — is the deleted entity's and does not show.
 */
export function isCurrentWrite(state: EntityState, hlc: HLC): boolean {
  return state.restoreHlc === null || compareHlc(hlc, state.restoreHlc) >= 0;
}

/**
 * LWW write of a fractional-indexing key for a (setPath, itemId).
 * Used by both `moveBefore` (explicit) and `addToSet` (seed). Returns
 * true if the write applied.
 */
export function writeSetOrderIfNewer(state: EntityState, path: string, itemId: string, key: string, hlc: HLC): boolean {
  let bucket = state.setOrder.get(path);
  if (!bucket) {
    bucket = new Map();
    state.setOrder.set(path, bucket);
  }
  const existing = bucket.get(itemId);
  if (existing && compareHlc(hlc, existing.hlc) <= 0) return false;
  bucket.set(itemId, { key, hlc });
  return true;
}

/**
 * The HLC of the latest statement the set at `path` holds about
 * `itemId` — its winning add or its tombstone, whichever is later —
 * or `null` when the set never heard of it. The boot migration of a
 * catalog that changed its member key reads this to decide whether a
 * member under the old key has been superseded by one under the new
 * key: a tombstone is a statement too, and the live view hides it.
 */
export function latestSetWriteHlcAt(state: EntityState, path: string, itemId: string): HLC | null {
  const added = state.setItems.get(path)?.get(itemId)?.addHlc ?? null;
  const removed = state.setTombstones.get(path)?.get(itemId) ?? null;
  if (added && removed) return compareHlc(removed, added) >= 0 ? removed : added;
  return added ?? removed;
}

export interface LiveOrderedItem {
  itemId: string;
  item: unknown;
  key: string;
  /** HLC of the winning `addToSet` — the containment conflict rules
   *  rank a child's competing parent slots by it. */
  addHlc: HLC;
}

/**
 * Live members at `path` — added since the entity's last restore and
 * not tombstoned — sorted by their order key with itemId as the
 * deterministic tie-breaker. Shared by move-key computation and the
 * materializer.
 */
export function liveOrderedItemsAt(state: EntityState, path: string): LiveOrderedItem[] {
  const items = state.setItems.get(path);
  if (!items) return [];
  const tombstones = state.setTombstones.get(path);
  const order = state.setOrder.get(path);
  const live: LiveOrderedItem[] = [];
  for (const [itemId, addEntry] of items) {
    if (!isCurrentWrite(state, addEntry.addHlc)) continue;
    const removeHlc = tombstones?.get(itemId);
    if (removeHlc && compareHlc(removeHlc, addEntry.addHlc) >= 0) continue;
    const key = order?.get(itemId)?.key ?? seedKey();
    live.push({ itemId, item: addEntry.item, key, addHlc: addEntry.addHlc });
  }
  live.sort((a, b) => {
    if (a.key !== b.key) return a.key < b.key ? -1 : 1;
    return a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0;
  });
  return live;
}

/**
 * The set paths the entity as it stands has heard of: those a member
 * was added to since its last restore, live or removed since. A path
 * only the deleted entity wrote to is not one of them.
 */
export function currentSetPaths(state: EntityState): string[] {
  const paths: string[] = [];
  for (const [path, items] of state.setItems) {
    for (const entry of items.values()) {
      if (!isCurrentWrite(state, entry.addHlc)) continue;
      paths.push(path);
      break;
    }
  }
  return paths;
}
