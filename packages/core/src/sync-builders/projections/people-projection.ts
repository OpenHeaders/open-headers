/**
 * People projection — `People ⇄ MutationBatch / MaterializedEntity`.
 *
 * Mirrors `trusted-roots-projection.ts` for the singleton people
 * entity. The oracle stores rows as set members at `rows` (set member
 * identity = the person's id); persisted `People.rows` is a plain
 * array. `seedPeople` strips the array off the create payload and emits
 * one `addToSet` per row; `projectPeople` is the inverse over the live
 * set.
 *
 * Rows carry no order key, here as in `setPerson`, so a seeded record
 * and a written one read back in the same order: by id.
 */

import { MIN_SCHEMA_VERSION, PersonSchema } from '@openheaders/core/schemas';
import {
  type MaterializedEntity,
  type MutationBatch,
  type MutationBody,
  type MutatorContext,
  mintPeopleBatch,
  PEOPLE_ENTITY_TYPE,
  PEOPLE_ID,
  PEOPLE_ROWS_PATH,
} from '@openheaders/core/sync';
import type { People, Person } from '@openheaders/core/types';
import * as v from 'valibot';

export function seedPeople(people: People, ctx: MutatorContext): MutationBatch {
  const bodies: MutationBody[] = [
    {
      kind: 'create',
      type: PEOPLE_ENTITY_TYPE,
      id: PEOPLE_ID,
      payload: { schemaVersion: people.schemaVersion },
    },
  ];
  for (const person of people.rows) {
    bodies.push({
      kind: 'addToSet',
      type: PEOPLE_ENTITY_TYPE,
      id: PEOPLE_ID,
      path: PEOPLE_ROWS_PATH,
      itemId: person.id,
      item: person,
    });
  }
  return mintPeopleBatch(ctx, bodies);
}

/**
 * Fold the materialized singleton plus its live `rows` set back into a
 * `People`. Returns `null` for a foreign entity type; a member that is
 * not a row is left out.
 */
export function projectPeople(
  materialized: MaterializedEntity,
  liveItems: ReadonlyArray<{ itemId: string; item: unknown }>,
): People | null {
  if (materialized.type !== PEOPLE_ENTITY_TYPE) return null;
  const rows: Person[] = [];
  for (const entry of liveItems) {
    if (v.is(PersonSchema, entry.item)) rows.push(entry.item);
  }
  return { schemaVersion: MIN_SCHEMA_VERSION, rows };
}
