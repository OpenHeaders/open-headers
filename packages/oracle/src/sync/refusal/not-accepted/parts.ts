/**
 * What an undo is about to take, cut into the entries a "Not accepted"
 * record keeps (the Permissions plan, section 5).
 *
 * In a workspace's scope a part is an item: its writes, with those that
 * place it in its parent's order (`placed-child.ts`), and its name as
 * the person left it. The workspace list answers an undo as one item, so
 * its writes are cut by the workspace each names: a part is a workspace,
 * kept in that workspace's own record, and the list's scope keeps none.
 * A workspace a person removed holds no slot to read a name from: its
 * part has none, and the undo names its entry once the removal is out.
 */

import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACES_SET_PATH,
  extensionWorkspaceNamedBy,
  type MaterializedEntity,
  type MutationEnvelope,
  nameInItemData,
} from '@openheaders/core/sync';
import type { RefusedWritesTaking } from '../undo';
import { childPlacedBy } from './placed-child';

export interface RefusedPart {
  /** The workspace whose record keeps the part. */
  readonly workspaceId: string;
  readonly itemType: string;
  readonly itemId: string;
  /** Absent where the item held no name to read. */
  readonly name?: string;
  /** The part's writes, in the log's stored order. */
  readonly writes: readonly MutationEnvelope[];
}

/**
 * The parts of what an undo of `scopeId` is about to take. Throws where
 * a write of the workspace list names no workspace: no record could
 * keep it.
 */
export function refusedParts(scopeId: string, taking: RefusedWritesTaking): RefusedPart[] {
  return scopeId === EXTENSION_WORKSPACE_GLOBAL_SCOPE
    ? partsOfTheWorkspaceList(taking)
    : partsOfAWorkspace(scopeId, taking);
}

function partsOfAWorkspace(workspaceId: string, { writes, reads }: RefusedWritesTaking): RefusedPart[] {
  const byItem = new Map<string, { type: string; id: string; writes: MutationEnvelope[] }>();
  for (const write of writes) {
    const { type, id } = childPlacedBy(reads, write.body) ?? write.body;
    const key = `${type}:${id}`;
    const held = byItem.get(key);
    if (held) held.writes.push(write);
    else byItem.set(key, { type, id, writes: [write] });
  }

  return [...byItem.values()].map(({ type, id, writes: ofItem }) => {
    const name = nameInItemData(reads.materializeOne(type, id)?.data);
    return {
      workspaceId,
      itemType: type,
      itemId: id,
      ...(name === undefined ? {} : { name }),
      writes: ofItem,
    };
  });
}

function partsOfTheWorkspaceList({ writes, items }: RefusedWritesTaking): RefusedPart[] {
  const byWorkspace = new Map<string, MutationEnvelope[]>();
  for (const write of writes) {
    const workspaceId = extensionWorkspaceNamedBy(write.body);
    if (workspaceId === undefined) {
      throw new Error(`refusedParts: write ${write.mutationId} of the workspace list names no workspace`);
    }
    const held = byWorkspace.get(workspaceId);
    if (held) held.push(write);
    else byWorkspace.set(workspaceId, [write]);
  }

  const list = items.find(({ type }) => type === EXTENSION_WORKSPACE_ENTITY_TYPE)?.asLeft ?? null;
  return [...byWorkspace].map(([workspaceId, ofWorkspace]) => {
    const name = workspaceNameIn(list, workspaceId);
    return {
      workspaceId,
      itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
      itemId: workspaceId,
      ...(name === undefined ? {} : { name }),
      writes: ofWorkspace,
    };
  });
}

/** The name of a workspace's slot as `list` reads; `undefined` where it holds no slot of that id, or no name. */
export function workspaceNameIn(list: MaterializedEntity | null, workspaceId: string): string | undefined {
  return nameInItemData(slotOf(list, workspaceId));
}

/** A workspace's slot in the list as it read; `undefined` where the list held none of that id. */
function slotOf(list: MaterializedEntity | null, workspaceId: string): unknown {
  const data = list?.data;
  if (data === null || typeof data !== 'object' || !(EXTENSION_WORKSPACES_SET_PATH in data)) return undefined;
  const slots: readonly unknown[] = Array.isArray(data[EXTENSION_WORKSPACES_SET_PATH])
    ? data[EXTENSION_WORKSPACES_SET_PATH]
    : [];
  return slots.find((slot) => slot !== null && typeof slot === 'object' && 'id' in slot && slot.id === workspaceId);
}
