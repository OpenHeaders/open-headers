/**
 * What may be written to the workspace's files from a control that
 * lists them, by the acts the person holds — `fileOffersOf`.
 *
 * Pins:
 *   - a person who holds every act has both writes, and that is what a
 *     surface handed no answers gives its controls;
 *   - a read-only member has neither;
 *   - act by act, exactly what a person loses without it: the upload
 *     with a file's create, the bin with its delete.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { EVERY_FILE_OFFER, fileOffersOf } from '@openheaders/ui/workbench/offers/file-offers';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';
import { everyPlace, lostWithout, offered } from '../../helpers/offered-answers';

const LOST_WITHOUT: Partial<Record<WorkspaceAct, readonly string[]>> = {
  'file:create': ['upload'],
  'file:delete': ['delete'],
};

describe("what may be written to the workspace's files", () => {
  it('is both writes for a person who holds every act', () => {
    const offers = fileOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offered(offers)).toEqual(everyPlace(offers));
  });

  it('is both writes on a surface handed no answers', () => {
    expect(EVERY_FILE_OFFER).toEqual(fileOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING));
  });

  it('is neither for a read-only member', () => {
    expect(offered(fileOffersOf(A_PERSON_WHO_ONLY_READS))).toEqual([]);
  });

  it.each(WORKSPACE_ACTS.map((act) => [act]))('without %s a person loses exactly its writes', (act) => {
    expect(lostWithout(act, fileOffersOf)).toEqual([...(LOST_WITHOUT[act] ?? [])].sort());
  });

  it('is the upload alone for who may add a file and may not remove one', () => {
    expect(offered(fileOffersOf(aPersonWhoHolds(['workspace:read', 'file:create'])))).toEqual(['upload']);
  });

  it('is the bin alone for who may remove a file and may not add one', () => {
    expect(offered(fileOffersOf(aPersonWhoHolds(['workspace:read', 'file:delete'])))).toEqual(['delete']);
  });

  it('is neither for who may only rename a file', () => {
    expect(offered(fileOffersOf(aPersonWhoHolds(['workspace:read', 'file:update'])))).toEqual([]);
  });
});
