/**
 * An entry of the "Not accepted" record: one item, the writes of it a
 * person made on this host that were refused, and what a list says of
 * it. A write that places the item in its parent's order is the item's,
 * though it names the parent.
 */

import * as v from 'valibot';
import { MutationEnvelopeSchema } from '../../envelope/schema';
import type { MutationEnvelope } from '../../envelope/types';

export interface NotAcceptedEntry {
  /** The kind and id of the item the writes touched. */
  itemType: string;
  itemId: string;
  /** The item's name as the person left it; absent where it had none to read. */
  name?: string;
  /** The person's refused writes of the item, in the order they were made. */
  writes: MutationEnvelope[];
  /** When the latest of them was refused, in wall-clock milliseconds. */
  refusedAt: number;
  /** The act the refusal named; absent where it named none. */
  act?: string;
  /**
   * Set where the item is the person's own copy of a workspace whose
   * create was refused: the writes are the refused workspace's, and the
   * list's own writes do not tell a create from a rename.
   */
  keptAsCopy?: true;
}

const NotAcceptedEntrySchema = v.object({
  itemType: v.pipe(v.string(), v.minLength(1)),
  itemId: v.pipe(v.string(), v.minLength(1)),
  name: v.optional(v.string()),
  writes: v.pipe(v.array(MutationEnvelopeSchema), v.minLength(1)),
  refusedAt: v.pipe(v.number(), v.integer(), v.minValue(0)),
  act: v.optional(v.string()),
  keptAsCopy: v.optional(v.literal(true)),
});

/** A write's body is left to its kind: the door and the kind's mutators read it when it is applied again. */
export function isNotAcceptedEntry(value: unknown): value is NotAcceptedEntry {
  return v.is(NotAcceptedEntrySchema, value);
}

/** An entry's place in the record: one entry an item. */
export function notAcceptedEntryKey(item: Pick<NotAcceptedEntry, 'itemType' | 'itemId'>): string {
  return `${item.itemType}:${item.itemId}`;
}

/**
 * Whether an entry holds a write of the item itself. An item a person
 * only moved holds none: its writes are of its parent's order.
 */
export function notAcceptedEntryWritesItem({
  itemType,
  itemId,
  writes,
}: Pick<NotAcceptedEntry, 'itemType' | 'itemId' | 'writes'>): boolean {
  return writes.some(({ body }) => body.type === itemType && body.id === itemId);
}
