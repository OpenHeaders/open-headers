/**
 * What is wrong with a write to one of the workspace list's slots. A
 * slot is kept under its workspace's id, and that id is what the write
 * is judged on, what the list shows and what a removal purges by: so it
 * is a workspace's id, and a slot added says the same id inside.
 */

import { isWorkspaceIdShape } from '../../../utils/workspace-id';
import type { MutationBody } from '../../envelope';
import { extensionWorkspaceNamedBy } from './named';

function slotIdOf(item: unknown): unknown {
  return item !== null && typeof item === 'object' && 'id' in item ? item.id : undefined;
}

/** The fault of `body` as a write to a slot of the list, in words; `null` where it has none or touches no slot. */
export function extensionWorkspaceSlotFault(body: MutationBody): string | null {
  const named: unknown = extensionWorkspaceNamedBy(body);
  if (named === undefined) return null;
  if (!isWorkspaceIdShape(named)) return 'a slot of the workspace list named by no workspace id';
  if (body.kind === 'addToSet' && slotIdOf(body.item) !== named) {
    return 'a slot of the workspace list whose own id is not the one it is kept under';
  }
  return null;
}
