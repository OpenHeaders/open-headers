/**
 * The acts of a server answered at once for every place a workspace can
 * live — `heldServerActsKey` and `heldServerActsOfKey`, over snapshots
 * as a page's mirror carries them.
 *
 * Pins:
 *   - nothing is held while the answer is not known: before the mirror
 *     is filled, and on a page in a realm of its own until what the back
 *     ends said reached the mirror — and the answers say so, where a
 *     person the server told nothing is known;
 *   - an Org a back end is bound to holds what its server said of itself
 *     and nothing else;
 *   - the device's own Org holds every act;
 *   - an Org the mirror does not hold holds none;
 *   - equal answers are equal keys, and a key reads back to its answers.
 */

import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  type IdentitySnapshot,
  installIdentitySnapshot,
  SERVER_ACTS,
  type ServerAct,
} from '@openheaders/core/identity';
import type { Org, SyntheticIdentityRecord } from '@openheaders/core/types';
import {
  type HeldServerActs,
  heldServerActsKey,
  heldServerActsOfKey,
} from '@openheaders/ui/shared/permissions/held-server-acts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';
import { SAID_ACTS_NOW, TEAM_ORG } from '../../helpers/said-acts';

let record: SyntheticIdentityRecord;

const AN_ORG_NEVER_JOINED = '01900000-0000-7000-8000-0000000000cc';

function withNothingSaidHandedIn(): IdentitySnapshot {
  return installIdentitySnapshot({ record, wras: [], joinedOrgs: [TEAM_ORG] });
}

function withTheTeamsServerSaying(ofItself: readonly ServerAct[]): IdentitySnapshot {
  return installIdentitySnapshot({
    record,
    wras: [],
    joinedOrgs: [TEAM_ORG],
    saidActsByWorkspaceId: new Map(),
    saidServerActsByOrgId: new Map([[TEAM_ORG.id, new Set(ofItself)]]),
  });
}

function answers(input: Parameters<typeof heldServerActsKey>[0]): HeldServerActs {
  return heldServerActsOfKey(heldServerActsKey(input));
}

const heldOn = (held: HeldServerActs, orgId: string): ServerAct[] =>
  SERVER_ACTS.filter((act) => held.holds(act, orgId));

beforeEach(async () => {
  installBackingStorage();
  record = await ensureSyntheticIdentity({ hostKind: 'browser', now: SAID_ACTS_NOW });
});

afterEach(clearIdentitySnapshot);

describe('nothing is held while the answer is not known', () => {
  it.each([true, false])('before the mirror is filled (own realm: %s)', (ownRealm) => {
    const held = answers({ snapshot: null, ownRealm });

    expect(heldOn(held, TEAM_ORG.id)).toEqual([]);
    expect(heldOn(held, record.org.id)).toEqual([]);
    expect(held.known).toBe(false);
  });

  it('on a page in a realm of its own until what the back ends said reached the mirror', () => {
    const held = answers({ snapshot: withNothingSaidHandedIn(), ownRealm: true });

    expect(heldOn(held, TEAM_ORG.id)).toEqual([]);
    expect(heldOn(held, record.org.id)).toEqual([]);
    expect(held.known).toBe(false);
  });
});

describe('the answer known', () => {
  it.each([true, false])(
    "holds on the team's server what it said of itself and nothing else (own realm: %s)",
    (ownRealm) => {
      const held = answers({ snapshot: withTheTeamsServerSaying(['workspace:create']), ownRealm });

      expect(heldOn(held, TEAM_ORG.id)).toEqual(['workspace:create']);
      expect(held.known).toBe(true);
    },
  );

  it("holds every act on the device's own Org, whatever the team's server said", () => {
    const held = answers({ snapshot: withTheTeamsServerSaying([]), ownRealm: true });

    expect(heldOn(held, record.org.id)).toEqual([...SERVER_ACTS]);
  });

  it('holds none on an Org the mirror does not hold', () => {
    const held = answers({ snapshot: withTheTeamsServerSaying([...SERVER_ACTS]), ownRealm: true });

    expect(heldOn(held, AN_ORG_NEVER_JOINED)).toEqual([]);
  });

  it('is known where the server said the person holds nothing, and is not the answer of a page that does not know', () => {
    const held = answers({ snapshot: withTheTeamsServerSaying([]), ownRealm: true });

    expect(heldOn(held, TEAM_ORG.id)).toEqual([]);
    expect(held.known).toBe(true);
    expect(held.key).not.toBe(heldServerActsKey({ snapshot: null, ownRealm: true }));
  });

  it("answers as the device's own for every Org on a page that shares a realm whose host handed in nothing", () => {
    const held = answers({ snapshot: withNothingSaidHandedIn(), ownRealm: false });

    expect(heldOn(held, TEAM_ORG.id)).toEqual([...SERVER_ACTS]);
    expect(heldOn(held, record.org.id)).toEqual([...SERVER_ACTS]);
    expect(held.known).toBe(true);
  });
});

describe('the key', () => {
  it('is equal for equal answers, whatever else the mirror carries', () => {
    const one = heldServerActsKey({ snapshot: withTheTeamsServerSaying(['workspace:create']), ownRealm: true });
    record = { ...record, org: { ...record.org, name: 'Work browser' } };
    const other = heldServerActsKey({ snapshot: withTheTeamsServerSaying(['workspace:create']), ownRealm: true });

    expect(other).toBe(one);
  });

  it('is equal whichever order the mirror holds its Orgs in', () => {
    const another: Org = { ...TEAM_ORG, id: AN_ORG_NEVER_JOINED, name: 'staging.openheaders.io' };
    const said = new Map([[TEAM_ORG.id, new Set<ServerAct>(['workspace:create'])]]);
    const holding = (joinedOrgs: Org[]): string =>
      heldServerActsKey({
        snapshot: installIdentitySnapshot({
          record,
          wras: [],
          joinedOrgs,
          saidActsByWorkspaceId: new Map(),
          saidServerActsByOrgId: said,
        }),
        ownRealm: true,
      });

    expect(holding([another, TEAM_ORG])).toBe(holding([TEAM_ORG, another]));
  });

  it('differs when one answer differs', () => {
    const without = heldServerActsKey({ snapshot: withTheTeamsServerSaying([]), ownRealm: true });
    const withIt = heldServerActsKey({ snapshot: withTheTeamsServerSaying(['workspace:create']), ownRealm: true });

    expect(withIt).not.toBe(without);
  });

  it('reads back to the same answers and carries itself', () => {
    const key = heldServerActsKey({
      snapshot: withTheTeamsServerSaying(['user:read', 'workspace:create']),
      ownRealm: false,
    });

    const held = heldServerActsOfKey(key);

    expect(held.key).toBe(key);
    expect(heldOn(held, TEAM_ORG.id)).toEqual(['user:read', 'workspace:create']);
    expect(heldOn(held, record.org.id)).toEqual([...SERVER_ACTS]);
  });
});
