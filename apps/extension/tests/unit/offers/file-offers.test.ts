/**
 * What may be written to the workspace's files from a control that
 * lists them, by the acts the person holds — `fileOffersOf`.
 *
 * Pins:
 *   - a person who holds every act has every write, and that is what a
 *     surface handed no answers gives its controls;
 *   - a read-only member has none;
 *   - act by act, exactly what a person loses without it: the upload
 *     with a file's create, the name's edit with its update, the bin
 *     with its delete.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { EVERY_FILE_OFFER, fileOffersOf } from '@openheaders/ui/workbench/offers/file-offers';
import { describe, expect, it } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';
import { everyPlace, lostWithout, offered } from '../../helpers/offered-answers';

const LOST_WITHOUT: Partial<Record<WorkspaceAct, readonly string[]>> = {
  'file:create': ['upload'],
  'file:update': ['rename'],
  'file:delete': ['delete'],
};

describe("what may be written to the workspace's files", () => {
  it('is every write for a person who holds every act', () => {
    const offers = fileOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(offered(offers)).toEqual(everyPlace(offers));
  });

  it('is every write on a surface handed no answers', () => {
    expect(EVERY_FILE_OFFER).toEqual(fileOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING));
  });

  it('is none for a read-only member', () => {
    expect(offered(fileOffersOf(A_PERSON_WHO_ONLY_READS))).toEqual([]);
  });

  it.each(WORKSPACE_ACTS.map((act) => [act]))('without %s a person loses exactly its writes', (act) => {
    expect(lostWithout(act, fileOffersOf)).toEqual([...(LOST_WITHOUT[act] ?? [])].sort());
  });

  it('is the upload alone for who may only add a file', () => {
    expect(offered(fileOffersOf(aPersonWhoHolds(['workspace:read', 'file:create'])))).toEqual(['upload']);
  });

  it("is the name's edit alone for who may only rename a file", () => {
    expect(offered(fileOffersOf(aPersonWhoHolds(['workspace:read', 'file:update'])))).toEqual(['rename']);
  });

  it('is the bin alone for who may only remove a file', () => {
    expect(offered(fileOffersOf(aPersonWhoHolds(['workspace:read', 'file:delete'])))).toEqual(['delete']);
  });
});
