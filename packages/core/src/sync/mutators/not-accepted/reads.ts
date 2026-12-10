/**
 * The "Not accepted" record's reads, and how long an entry is kept.
 *
 * An entry is kept for 30 days from its latest refusal. One rule, asked
 * twice: by the list's read, which leaves out an entry past its time,
 * and by the host's pass at a workspace's load, which discards it.
 */

import { isNotAcceptedEntry, type NotAcceptedEntry } from './entry';

export const NOT_ACCEPTED_KEPT_MS = 30 * 24 * 60 * 60 * 1000;

export function isNotAcceptedEntryKept(entry: NotAcceptedEntry, now: number): boolean {
  return now - entry.refusedAt < NOT_ACCEPTED_KEPT_MS;
}

/** Every entry the record's live members hold; a member that is not an entry is left out. */
export function notAcceptedEntriesOf(liveItems: ReadonlyArray<{ item: unknown }>): NotAcceptedEntry[] {
  const entries: NotAcceptedEntry[] = [];
  for (const { item } of liveItems) {
    if (isNotAcceptedEntry(item)) entries.push(item);
  }
  return entries;
}

/** What a list shows at `now`: the entries still kept, the latest refusal first. */
export function notAcceptedEntriesShown(entries: readonly NotAcceptedEntry[], now: number): NotAcceptedEntry[] {
  return entries.filter((entry) => isNotAcceptedEntryKept(entry, now)).sort((a, b) => b.refusedAt - a.refusedAt);
}
