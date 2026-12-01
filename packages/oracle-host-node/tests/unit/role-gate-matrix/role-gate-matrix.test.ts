/**
 * Role against gate (the Permissions plan, section 8, slice 3): every
 * place a server asks what a person may do, called for real as each of
 * twelve people. It pins what the gates decide while they move to the
 * table of acts — a row changes only with a ruling that changes who
 * holds an act.
 */

import { describe, expect, it } from 'vitest';
import { byPerson, MATRIX } from './matrix';
import { PEOPLE, type Person } from './people';
import { withRig } from './rig';
import type { Verdict } from './verdict';

describe('role against gate, as the server judges today', () => {
  it.each(MATRIX)('$label', async ({ gate, verdicts }) => {
    const judged: Partial<Record<Person, Verdict>> = {};
    for (const person of PEOPLE) judged[person] = await withRig(person, gate);
    expect(judged).toEqual(byPerson(verdicts));
  });
});
