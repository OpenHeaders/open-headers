/**
 * Materialize {@link EntityState} → externally-observable snapshot.
 *
 * Convergence rests on this being a pure function of the per-unit
 * max-HLC-wins records:
 *   - per-leaf field path: include the value iff its HLC exceeds any
 *     covering field tombstone HLC at the same path (§7.2 unsetField).
 *   - per-(setPath, itemId): include the item iff its add HLC exceeds
 *     the corresponding remove tombstone HLC.
 *   - whole entity: omit while it stands deleted — a tombstone no later
 *     restore has lifted (§7.2).
 *   - a restored entity: only what was written since its last restore
 *     — a field, a set member, a set path — is its own.
 *
 * Set items are emitted under their setPath as an array sorted by
 * the parent-owned fractional-indexing key (with itemId as tie-break)
 * so two structurally-equal stores produce byte-identical canonical
 * JSON. Order computation lives in `liveOrderedItemsAt`.
 *
 * Schema-aware empty-set canonicalization: when an
 * {@link EntitySchema} is supplied, every declared set path is
 * guaranteed to surface — as `[]` if no live entries exist, or as the
 * ordered set otherwise. The function form of `setPaths` receives the
 * field-value-only partial data so conditional schemas (Rule's
 * `action.*` paths gated on `type: 'header'`) can branch on the
 * discriminant. Without a schema, untouched set paths stay absent
 * (legacy / catalog-blind tests). Convergence and HLC semantics are
 * unchanged either way.
 */

import type { EntityType } from '../envelope';
import { compareHlc, type HLC } from '../hlc';
import { type Leaf, unflattenLeaves } from '../mutators';
import { currentSetPaths, isCurrentWrite, isEntityDeleted, liveOrderedItemsAt } from '../mutators/state';
import type { EntityState, FieldOrigin } from '../mutators/types';
import type { EntitySchema } from '../schema';

export interface MaterializedEntity {
  type: EntityType;
  id: string;
  data: unknown;
  /**
   * Per-leaf-path provenance for currently-live field writes. Mirrors
   * the keys present in {@link MaterializedEntity.data}'s leaves and
   * tracks whether the last write at each path came from a local user
   * gesture (`'local'`) or arrived inbound from a peer / hydration /
   * snapshot replay (`'inbound'`). Consumed by the Activity Feed
   * classifier to emit `supersede-local-edit` (F2.h) and by tests; set
   * members (paths whose value is an array) are omitted because set
   * provenance is per-item rather than per-path. Empty object when no
   * live leaf paths exist.
   */
  fieldOrigins: Record<string, FieldOrigin>;
  /**
   * The user id behind each live field whose winning write names one.
   * Sparse: a path whose write names nobody is not in it, and the map
   * itself is absent when no live field has an author — an entity no
   * person-stamped write reached materializes as it always did.
   */
  fieldAuthors?: Record<string, string>;
}

/**
 * Whether the entity shows at all. Unobservable until created: the
 * store mints implicit state for any mutation kind, so a non-create
 * replayed ahead of its entity's `create` (a peer's log interleaving)
 * would otherwise materialize a half-shaped entity into every
 * projection. The state converges the moment the create lands.
 * Well-known singletons opt out — their empty state exists a priori
 * (see EntitySchema.observableWithoutCreate).
 */
function isObservable(state: EntityState, schema?: EntitySchema): boolean {
  if (isEntityDeleted(state)) return false;
  return state.createHlc !== null || schema?.observableWithoutCreate === true;
}

/** Whether a field's winning write shows: written since the last restore, and no later unset covers it. */
function isLiveField(state: EntityState, path: string, hlc: HLC): boolean {
  if (!isCurrentWrite(state, hlc)) return false;
  const tombstoneHlc = state.fieldTombstones.get(path);
  return !(tombstoneHlc && compareHlc(tombstoneHlc, hlc) >= 0);
}

/**
 * Add to `authors` the user id behind each field the entity shows —
 * what {@link MaterializedEntity.fieldAuthors} would hold, read with no
 * entity built. A scan over a whole store asks this of every state.
 */
export function collectLiveFieldAuthors(
  state: EntityState,
  schema: EntitySchema | undefined,
  authors: Set<string>,
): void {
  if (!isObservable(state, schema)) return;
  for (const [path, entry] of state.fieldValues) {
    if (entry.author === undefined || !isLiveField(state, path, entry.hlc)) continue;
    authors.add(entry.author);
  }
}

export function materializeEntity(state: EntityState, schema?: EntitySchema): MaterializedEntity | null {
  if (!isObservable(state, schema)) return null;

  const fieldLeaves: Leaf[] = [];
  const fieldOrigins: Record<string, FieldOrigin> = {};
  let fieldAuthors: Record<string, string> | undefined;
  for (const [path, entry] of state.fieldValues) {
    if (!isLiveField(state, path, entry.hlc)) continue;
    fieldLeaves.push({ path, value: entry.value });
    fieldOrigins[path] = entry.origin;
    if (entry.author !== undefined) {
      fieldAuthors ??= {};
      fieldAuthors[path] = entry.author;
    }
  }

  // Resolve schema-declared set paths. Function form gets the
  // field-value-only partial so conditional schemas can branch on a
  // discriminant. The double-unflatten cost is paid only when the
  // schema actually uses the function form.
  const declaredSetPaths: readonly string[] = (() => {
    if (!schema) return [];
    const resolver = schema.setPaths;
    if (typeof resolver === 'function') {
      const partial = unflattenLeaves(sortedLeaves(fieldLeaves));
      return resolver(partial);
    }
    return resolver;
  })();

  // Union of paths that need to surface as arrays: every path the
  // entity as it stands has heard of, plus every path the schema declared.
  const setPaths = new Set<string>(currentSetPaths(state));
  for (const path of declaredSetPaths) setPaths.add(path);

  const leaves: Leaf[] = fieldLeaves.slice();
  for (const setPath of setPaths) {
    const live = liveOrderedItemsAt(state, setPath);
    leaves.push({ path: setPath, value: live.map((l) => l.item) });
  }

  const data = unflattenLeaves(sortedLeaves(leaves));
  return fieldAuthors
    ? { type: state.type, id: state.id, data, fieldOrigins, fieldAuthors }
    : { type: state.type, id: state.id, data, fieldOrigins };
}

// Sort leaves by path so unflattenLeaves builds containers in a
// deterministic shape regardless of insertion order.
function sortedLeaves(leaves: Leaf[]): Leaf[] {
  return leaves.slice().sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}
