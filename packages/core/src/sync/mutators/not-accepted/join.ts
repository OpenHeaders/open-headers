/**
 * What an item's entry reads as after a refusal of it.
 *
 * An item has one entry, so a refusal of an item already listed joins
 * what is held: the held writes, then the refused ones the entry does
 * not hold yet. The time and the act are the latest refusal's, and the
 * name is the one the person left last, where one was read. An item
 * kept as a copy stays one whichever side says so. An entry held past
 * its time is not joined: the refusal starts the item's entry over.
 */

import type { NotAcceptedEntry } from './entry';
import { isNotAcceptedEntryKept } from './reads';

export function joinNotAccepted(held: NotAcceptedEntry | undefined, refused: NotAcceptedEntry): NotAcceptedEntry {
  if (held === undefined || !isNotAcceptedEntryKept(held, refused.refusedAt)) return refused;

  const heldIds = new Set(held.writes.map((write) => write.mutationId));
  const name = refused.name ?? held.name;
  return {
    itemType: refused.itemType,
    itemId: refused.itemId,
    ...(name === undefined ? {} : { name }),
    writes: [...held.writes, ...refused.writes.filter((write) => !heldIds.has(write.mutationId))],
    refusedAt: refused.refusedAt,
    ...(refused.act === undefined ? {} : { act: refused.act }),
    ...(held.keptAsCopy || refused.keptAsCopy ? { keptAsCopy: true } : {}),
  };
}
