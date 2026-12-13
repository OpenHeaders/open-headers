/**
 * What a page says of a workspace's "Not accepted" record: the entries
 * this browser has not yet said, as one telling a workspace — and what a
 * telling still on the page says once more of that record is heard.
 */

import { type NotAcceptedEntry, notAcceptedEntryKey } from '@openheaders/core/sync';
import { notAcceptedToldMark } from './told-on-this-browser';

export interface NotAcceptedTelling {
  /**
   * `kept-copy` where one of the entries is the person's own copy of a
   * workspace whose create was refused: the workspace is what is said.
   * `changes` otherwise: how many were not accepted.
   */
  kind: 'changes' | 'kept-copy';
  /** The items said, each once: how many they are is what a telling of changes counts. */
  items: string[];
  /** Their marks, kept once they are said. */
  marks: string[];
  /** When the latest of them was refused, in wall-clock milliseconds. */
  refusedAt: number;
}

/** The telling of `entries`, or null where every one of them was said. */
export function notAcceptedTellingOf(
  workspaceId: string,
  entries: readonly NotAcceptedEntry[],
  told: ReadonlySet<string>,
): NotAcceptedTelling | null {
  const untold = entries.filter((entry) => !told.has(notAcceptedToldMark(workspaceId, entry)));
  if (untold.length === 0) return null;
  return {
    kind: untold.some((entry) => entry.keptAsCopy === true) ? 'kept-copy' : 'changes',
    items: [...new Set(untold.map(notAcceptedEntryKey))],
    marks: untold.map((entry) => notAcceptedToldMark(workspaceId, entry)),
    refusedAt: Math.max(...untold.map((entry) => entry.refusedAt)),
  };
}

/**
 * What a telling still on the page says once `heard` comes for the same
 * workspace: both, as one. A workspace said as kept stays said so, and an
 * item refused again is one item still.
 */
export function joinNotAcceptedTellings(standing: NotAcceptedTelling, heard: NotAcceptedTelling): NotAcceptedTelling {
  return {
    kind: standing.kind === 'kept-copy' || heard.kind === 'kept-copy' ? 'kept-copy' : 'changes',
    items: [...new Set([...standing.items, ...heard.items])],
    marks: [...standing.marks, ...heard.marks],
    refusedAt: Math.max(standing.refusedAt, heard.refusedAt),
  };
}
