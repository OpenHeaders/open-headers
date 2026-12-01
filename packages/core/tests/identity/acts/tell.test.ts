/**
 * The acts message built from the fact — whole, and what differs between
 * two facts — and the law that ties the change to the host's fold: a
 * host that folds the change onto the first fact's whole message keeps
 * what the second fact's whole message would leave.
 */

import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import {
  type ActsFact,
  actsChangeMessage,
  actsFactOf,
  DAEMON_ADMIN_FUNCTIONAL_ROLE,
  type IdentitySnapshot,
  type KeptActs,
  KNOWN_ACTS,
  keptActsAfter,
  wholeActsMessage,
} from '../../../src/identity';
import { SYNC_ACTS_TYPE, SyncActsMessageSchema } from '../../../src/protocol';
import type { WorkspaceRole } from '../../../src/types';
import { heldBy } from './_first-list';
import { snapshotOf, WORKSPACE as W1 } from './_snapshots';

const W2 = '01900000-aaaa-7000-8000-000000000002';
const W3 = '01900000-aaaa-7000-8000-000000000003';
const W4 = '01900000-aaaa-7000-8000-000000000004';
const EVERY_WORKSPACE = [W1, W2, W3, W4];

/** A member holding a grant on each workspace named, by its role. */
function memberWithGrants(roles: Readonly<Record<string, WorkspaceRole>>): IdentitySnapshot {
  const member = snapshotOf();
  return {
    ...member,
    wraByWorkspaceId: new Map(
      Object.entries(roles).map(([workspaceId, role], n) => [
        workspaceId,
        { id: `01900000-bbbb-7000-8000-00000000000${n}`, principalId: member.principal.id, workspaceId, role },
      ]),
    ),
  };
}

function factOfMember(roles: Readonly<Record<string, WorkspaceRole>>): ActsFact {
  return actsFactOf(memberWithGrants(roles), EVERY_WORKSPACE);
}

function heldOn(message: { lists: ReadonlyArray<readonly string[]>; workspaces: Readonly<Record<string, number>> }) {
  return Object.fromEntries(Object.entries(message.workspaces).map(([id, place]) => [id, message.lists[place]]));
}

/** A kept record by what it says, whatever order it is stored in. */
function said(kept: KeptActs | null) {
  if (kept === null) return null;
  return { known: kept.known, server: kept.server, workspaces: heldOn(kept) };
}

const FACTS: ReadonlyArray<readonly [who: string, fact: ActsFact]> = [
  ['nobody', actsFactOf(null, EVERY_WORKSPACE)],
  ['a member with no grant', factOfMember({})],
  ['a viewer of one', factOfMember({ [W1]: 'viewer' })],
  ['an editor of the same one', factOfMember({ [W1]: 'editor' })],
  ['a viewer, an editor and an owner of three', factOfMember({ [W1]: 'viewer', [W2]: 'editor', [W3]: 'owner' })],
  ['an owner of all four', factOfMember({ [W1]: 'owner', [W2]: 'owner', [W3]: 'owner', [W4]: 'owner' })],
  ['an internal reader of one', actsFactOf(snapshotOf({ internal: true }), EVERY_WORKSPACE)],
  ['a server admin', actsFactOf(snapshotOf({ functionalRoles: [DAEMON_ADMIN_FUNCTIONAL_ROLE] }), EVERY_WORKSPACE)],
  ['the operator of four workspaces', actsFactOf(snapshotOf({ operator: true }), EVERY_WORKSPACE)],
  ['the operator after one was deleted', actsFactOf(snapshotOf({ operator: true }), [W1, W2, W3])],
];

describe('the whole message of a fact', () => {
  it('carries everything the fact says', () => {
    const fact = factOfMember({ [W1]: 'viewer', [W2]: 'editor' });

    expect(wholeActsMessage(fact)).toEqual({ type: SYNC_ACTS_TYPE, whole: true, ...fact });
    expect(wholeActsMessage(fact).known).toBe(KNOWN_ACTS);
  });

  it.each(FACTS)('of %s rides the wire and comes back as it left', (_who, fact) => {
    const message = wholeActsMessage(fact);

    expect(v.parse(SyncActsMessageSchema, JSON.parse(JSON.stringify(message)))).toEqual(message);
  });
});

describe('what differs between two facts', () => {
  it('is nothing when they say the same', () => {
    expect(actsChangeMessage(factOfMember({ [W1]: 'viewer' }), factOfMember({ [W1]: 'viewer' }))).toBeNull();
  });

  it('names the workspace whose list moved and no other', () => {
    const before = factOfMember({ [W1]: 'viewer', [W2]: 'editor' });
    const after = factOfMember({ [W1]: 'editor', [W2]: 'editor' });

    const change = actsChangeMessage(before, after);

    expect(change).toMatchObject({ type: SYNC_ACTS_TYPE, whole: false });
    expect(change && Object.keys(change.workspaces)).toEqual([W1]);
    expect(change && [...heldOn(change)[W1]].sort()).toEqual(heldBy('editor').sort());
  });

  it('names a workspace the person gained', () => {
    const change = actsChangeMessage(factOfMember({ [W1]: 'viewer' }), factOfMember({ [W1]: 'viewer', [W3]: 'owner' }));

    expect(change && Object.keys(change.workspaces)).toEqual([W3]);
    expect(change && [...heldOn(change)[W3]].sort()).toEqual(heldBy('owner').sort());
  });

  it('points a workspace the person lost at an empty list', () => {
    const change = actsChangeMessage(
      factOfMember({ [W1]: 'viewer', [W2]: 'editor' }),
      factOfMember({ [W2]: 'editor' }),
    );

    expect(change && heldOn(change)).toEqual({ [W1]: [] });
  });

  it('carries a list two workspaces moved to once', () => {
    const before = factOfMember({ [W1]: 'viewer', [W2]: 'viewer' });
    const after = factOfMember({ [W1]: 'owner', [W2]: 'owner' });

    const change = actsChangeMessage(before, after);

    expect(change?.lists).toHaveLength(1);
    expect(change?.workspaces).toEqual({ [W1]: 0, [W2]: 0 });
  });

  it("carries the server's acts only when they moved", () => {
    const member = factOfMember({ [W1]: 'viewer' });
    const promoted = factOfMember({ [W1]: 'editor' });
    const admin = actsFactOf(snapshotOf({ functionalRoles: [DAEMON_ADMIN_FUNCTIONAL_ROLE], grant: 'viewer' }), [W1]);

    const ofTheWorkspace = actsChangeMessage(member, promoted);
    expect(ofTheWorkspace && 'server' in ofTheWorkspace).toBe(false);

    const ofTheServer = actsChangeMessage(actsFactOf(memberWithGrants({ [W1]: 'viewer' }), [W1]), admin);
    expect(ofTheServer?.server).toEqual(admin.server);
    expect(ofTheServer?.workspaces).toEqual({});
  });
});

describe('the change and the fold', () => {
  const PAIRS = FACTS.flatMap(([from, before]) => FACTS.map(([to, after]) => [from, to, before, after] as const));

  it.each(PAIRS)('from %s to %s, a host that folds the change keeps the second fact', (_from, _to, before, after) => {
    const keptBefore = keptActsAfter(null, wholeActsMessage(before));
    const change = actsChangeMessage(before, after);

    const folded = change === null ? keptBefore : keptActsAfter(keptBefore, change);

    expect(said(folded)).toEqual(said(keptActsAfter(null, wholeActsMessage(after))));
  });

  it.each(PAIRS)('from %s to %s, the change rides the wire and comes back as it left', (_from, _to, before, after) => {
    const change = actsChangeMessage(before, after);
    if (change === null) return;

    expect(v.parse(SyncActsMessageSchema, JSON.parse(JSON.stringify(change)))).toEqual(change);
  });
});
