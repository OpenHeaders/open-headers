/**
 * "Not accepted" mutators — the record's two gestures.
 *
 * `keepNotAccepted` upserts an item's whole entry, so a first refusal
 * of an item and a later one share one op: the caller hands the entry
 * as it should read. `discardNotAccepted` takes an entry out — a
 * person's Discard, and the host's own clearing of an entry kept past
 * its time.
 *
 * No order key is written: a list orders its entries by their time.
 */

import type { MutatorContext, MutatorIntent } from '../types';
import { type NotAcceptedEntry, notAcceptedEntryKey } from './entry';
import { mintBatch } from './envelope';
import { NOT_ACCEPTED_ENTITY_TYPE, NOT_ACCEPTED_ENTRIES_PATH, NOT_ACCEPTED_ID } from './types';

export interface KeepNotAcceptedArgs {
  /** Whole entry. Its item's kind and id are the set-member itemId. */
  entry: NotAcceptedEntry;
}

export function keepNotAccepted(ctx: MutatorContext, args: KeepNotAcceptedArgs): MutatorIntent {
  const batch = mintBatch(ctx, [
    {
      kind: 'addToSet',
      type: NOT_ACCEPTED_ENTITY_TYPE,
      id: NOT_ACCEPTED_ID,
      path: NOT_ACCEPTED_ENTRIES_PATH,
      itemId: notAcceptedEntryKey(args.entry),
      item: args.entry,
    },
  ]);
  return { batch, sideEffects: [] };
}

export interface DiscardNotAcceptedArgs {
  itemType: string;
  itemId: string;
}

export function discardNotAccepted(ctx: MutatorContext, args: DiscardNotAcceptedArgs): MutatorIntent {
  const batch = mintBatch(ctx, [
    {
      kind: 'removeFromSet',
      type: NOT_ACCEPTED_ENTITY_TYPE,
      id: NOT_ACCEPTED_ID,
      path: NOT_ACCEPTED_ENTRIES_PATH,
      itemId: notAcceptedEntryKey(args),
    },
  ]);
  return { batch, sideEffects: [] };
}
