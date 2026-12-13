/**
 * Which workspace a kept copy was kept from.
 *
 * The entry of a person's own copy of a workspace whose create was
 * refused holds the refused workspace's writes of the list, and each of
 * those names that workspace: the entry says where the copy came from
 * with no field of its own.
 */

import { extensionWorkspaceNamedBy } from '../extension-workspace/named';
import type { NotAcceptedEntry } from './entry';

/** The refused workspace a kept copy's entry was kept from; `undefined` for every other entry. */
export function notAcceptedKeptCopyOf(entry: Pick<NotAcceptedEntry, 'writes' | 'keptAsCopy'>): string | undefined {
  if (entry.keptAsCopy !== true) return undefined;
  for (const { body } of entry.writes) {
    const named = extensionWorkspaceNamedBy(body);
    if (named !== undefined) return named;
  }
  return undefined;
}
