/**
 * Which workspace a write takes off the workspace list — one reading
 * for every place that asks: the purge a removal's commit leaves, the
 * undo of a refused removal, and the word a page says of it.
 */

import type { MutationBody } from '../../envelope';
import { EXTENSION_WORKSPACE_ENTITY_TYPE, EXTENSION_WORKSPACES_SET_PATH } from './types';

/** The id of the workspace `body` removes from the list; `undefined` where it removes none. */
export function extensionWorkspaceRemovedBy(body: MutationBody): string | undefined {
  if (body.type !== EXTENSION_WORKSPACE_ENTITY_TYPE || body.kind !== 'removeFromSet') return undefined;
  return body.path === EXTENSION_WORKSPACES_SET_PATH ? body.itemId : undefined;
}
