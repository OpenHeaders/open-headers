/**
 * The workspaces a set of changes lists — what a join brings a device
 * (`record.ts`). A workspace's row is an `addToSet` on the workspace
 * list's own set, a new row and a rewritten one alike; it comes as a
 * change and never inside a snapshot. A row's removal or move lists
 * none, and neither does any change inside a workspace.
 *
 * Asked of what a change writes alone, as a batch is routed: the scope
 * an envelope names is not read.
 */

import type { MutationBody, MutationEnvelope } from '../sync/envelope/types';
import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACES_SET_PATH,
} from '../sync/mutators/extension-workspace/types';

/** The workspace one change lists, `null` when it lists none. */
export function workspaceListed(body: MutationBody): string | null {
  if (body.kind !== 'addToSet' || body.type !== EXTENSION_WORKSPACE_ENTITY_TYPE) return null;
  return body.path === EXTENSION_WORKSPACES_SET_PATH ? body.itemId : null;
}

export function workspacesListed(mutations: readonly MutationEnvelope[]): string[] {
  const ids = new Set<string>();
  for (const { body } of mutations) {
    const id = workspaceListed(body);
    if (id !== null) ids.add(id);
  }
  return [...ids];
}
