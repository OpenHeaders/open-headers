/**
 * Which workspace a write of the workspace list names — one reading for
 * every place that cuts the list's writes by workspace: the record that
 * keeps a refused one, and the road that takes a workspace off a host
 * whole. An add, a reorder and a removal each name the slot they touch.
 */

import type { MutationBody } from '../../envelope';
import { EXTENSION_WORKSPACE_ENTITY_TYPE, EXTENSION_WORKSPACES_SET_PATH } from './types';

/** The id of the workspace whose slot `body` touches; `undefined` where it touches none. */
export function extensionWorkspaceNamedBy(body: MutationBody): string | undefined {
  if (body.type !== EXTENSION_WORKSPACE_ENTITY_TYPE) return undefined;
  if (body.kind !== 'addToSet' && body.kind !== 'removeFromSet' && body.kind !== 'moveBefore') return undefined;
  return body.path === EXTENSION_WORKSPACES_SET_PATH ? body.itemId : undefined;
}
