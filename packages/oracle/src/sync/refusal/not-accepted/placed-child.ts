/**
 * The child a write places in its parent's order (the Permissions plan,
 * section 5).
 *
 * A child is made, removed and moved by a write of the parent's set of
 * slots beside its own, so the two are one change a person made: a
 * "Not accepted" record keeps a slot write with the child it names.
 *
 * The sets are the trees' own — a collection in the workspace roots, a
 * folder or a leaf in its collection or folder, an example in its
 * request. Where a set holds one kind, the kind is the child's. Where it
 * holds several, a slot added says its own; one moved or removed names
 * an id alone, and the child is the kind the engine holds that id of,
 * there or deleted.
 */

import {
  GRAPHQL_REQUEST_ENTITY_TYPE,
  GRPC_REQUEST_ENTITY_TYPE,
  MQTT_REQUEST_ENTITY_TYPE,
  type MutationBody,
  REQUEST_ENTITY_TYPE,
  type RequestItemType,
  RULE_ENTITY_TYPE,
  TEMPLATE_ENTITY_TYPE,
  WEBSOCKET_REQUEST_ENTITY_TYPE,
  WORKSPACE_ROOTS_ENTITY_TYPE,
  WORKSPACE_ROOTS_REQUEST_COLLECTIONS_PATH,
  WORKSPACE_ROOTS_RULE_COLLECTIONS_PATH,
  WORKSPACE_ROOTS_TEMPLATE_COLLECTIONS_PATH,
} from '@openheaders/core/sync';
import { EXAMPLE_CONTAINER_KINDS } from '../../post-state/example-tree-post-state';
import { RULE_TREE } from '../../post-state/folder-post-state';
import type { FolderTreeKinds } from '../../post-state/folder-tree-post-state';
import { REQUEST_TREE } from '../../post-state/request-folder-post-state';
import { TEMPLATE_TREE } from '../../post-state/template-folder-post-state';
import type { ItemReads } from '../undo';

export interface PlacedChild {
  readonly type: string;
  readonly id: string;
}

/** A set of slots: the kinds that hold it, its path, and the kinds of the children it orders. */
interface SlotSet {
  readonly parentTypes: readonly string[];
  readonly path: string;
  readonly childTypes: readonly string[];
}

/** Every kind a request parent's `items` set holds: a kind core adds to the set is owed a line here. */
const REQUEST_LEAVES: Record<RequestItemType, true> = {
  [REQUEST_ENTITY_TYPE]: true,
  [GRPC_REQUEST_ENTITY_TYPE]: true,
  [WEBSOCKET_REQUEST_ENTITY_TYPE]: true,
  [MQTT_REQUEST_ENTITY_TYPE]: true,
  [GRAPHQL_REQUEST_ENTITY_TYPE]: true,
};

function slotSetsOf(tree: FolderTreeKinds, rootsPath: string, leafTypes: readonly string[]): SlotSet[] {
  const containers = [tree.collectionType, tree.folderType];
  return [
    { parentTypes: [WORKSPACE_ROOTS_ENTITY_TYPE], path: rootsPath, childTypes: [tree.collectionType] },
    { parentTypes: containers, path: tree.childrenPath, childTypes: [tree.folderType] },
    { parentTypes: containers, path: tree.itemsPath, childTypes: leafTypes },
  ];
}

const SLOT_SETS: readonly SlotSet[] = [
  ...slotSetsOf(RULE_TREE, WORKSPACE_ROOTS_RULE_COLLECTIONS_PATH, [RULE_ENTITY_TYPE]),
  ...slotSetsOf(REQUEST_TREE, WORKSPACE_ROOTS_REQUEST_COLLECTIONS_PATH, Object.keys(REQUEST_LEAVES)),
  ...slotSetsOf(TEMPLATE_TREE, WORKSPACE_ROOTS_TEMPLATE_COLLECTIONS_PATH, [TEMPLATE_ENTITY_TYPE]),
  ...EXAMPLE_CONTAINER_KINDS.map(({ requestType, examplesPath, exampleType }) => ({
    parentTypes: [requestType],
    path: examplesPath,
    childTypes: [exampleType],
  })),
];

/**
 * The child `body` places, or `undefined` where it is no slot write — or
 * one of a set of several kinds whose child the engine holds under none.
 */
export function childPlacedBy(reads: ItemReads, body: MutationBody): PlacedChild | undefined {
  if (body.kind !== 'addToSet' && body.kind !== 'removeFromSet' && body.kind !== 'moveBefore') return undefined;
  const set = SLOT_SETS.find(({ parentTypes, path }) => path === body.path && parentTypes.includes(body.type));
  if (set === undefined) return undefined;

  const said = body.kind === 'addToSet' ? typeSaidBy(body.item, set.childTypes) : undefined;
  const type =
    set.childTypes.length === 1
      ? set.childTypes[0]
      : (said ?? set.childTypes.find((kind) => isHeld(reads, kind, body.itemId)));
  return type === undefined ? undefined : { type, id: body.itemId };
}

/** Whether the engine holds an item of `kind` by `id`, there or deleted. */
function isHeld(reads: ItemReads, kind: string, id: string): boolean {
  return reads.materializeOne(kind, id) !== null || reads.isTombstoned(kind, id);
}

/** The kind a slot's marker names, where it is one the set holds. */
function typeSaidBy(marker: unknown, childTypes: readonly string[]): string | undefined {
  if (marker === null || typeof marker !== 'object' || !('type' in marker)) return undefined;
  return childTypes.find((kind) => kind === marker.type);
}
