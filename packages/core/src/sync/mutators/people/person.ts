/**
 * People mutators — the one gesture on the singleton.
 *
 * `setPerson` upserts the whole row keyed by the person's id, so an add
 * and a rename share one op. There is no remove: a person who left
 * keeps their row, and their past work its name.
 *
 * No order key is written — every row holds the seed key, so the rows
 * read back ordered by id on every host.
 */

import type { Person } from '../../../types/people';
import type { MutatorContext, MutatorIntent } from '../types';
import { mintBatch } from './envelope';
import { PEOPLE_ENTITY_TYPE, PEOPLE_ID, PEOPLE_ROWS_PATH } from './types';

export interface SetPersonArgs {
  /** Whole row. `person.id` is the set-member itemId. */
  person: Person;
}

export function setPerson(ctx: MutatorContext, args: SetPersonArgs): MutatorIntent {
  const batch = mintBatch(ctx, [
    {
      kind: 'addToSet',
      type: PEOPLE_ENTITY_TYPE,
      id: PEOPLE_ID,
      path: PEOPLE_ROWS_PATH,
      itemId: args.person.id,
      item: args.person,
    },
  ]);
  return { batch, sideEffects: [] };
}
