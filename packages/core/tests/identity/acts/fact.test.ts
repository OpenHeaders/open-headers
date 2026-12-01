/**
 * The fact a server tells a host, for the twelve people the role gate
 * matrix judges — held against the first list as the plan rules it, not
 * against the resolver the fact is read from.
 */

import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import {
  type ActsFact,
  actsFactOf,
  DAEMON_ADMIN_FUNCTIONAL_ROLE,
  type IdentitySnapshot,
  KNOWN_ACTS,
  SERVER_ACTS,
  serverActsHeld,
  WORKSPACE_ACTS,
  WORKSPACE_CREATE_FUNCTIONAL_ROLE,
  workspaceActsHeld,
  workspaceIdsToJudge,
} from '../../../src/identity';
import { SYNC_ACTS_TYPE, SyncActsMessageSchema, type SyncActsWholeMessage } from '../../../src/protocol';
import type { WorkspaceRole } from '../../../src/types';
import { A_WORKSPACES_ACTS, heldBy, namesOf, THE_SERVERS_ACTS } from './_first-list';
import { type Standing, snapshotOf, WORKSPACE } from './_snapshots';

const W2 = '01900000-aaaa-7000-8000-000000000002';
const W3 = '01900000-aaaa-7000-8000-000000000003';
const W4 = '01900000-aaaa-7000-8000-000000000004';
const W5 = '01900000-aaaa-7000-8000-000000000005';

const BY_GRANT_ALONE = ['member:manage', 'workspace:share'];
const EVERY_ACT_OF_THE_SERVER = namesOf(THE_SERVERS_ACTS);
const ADMINISTRATION = EVERY_ACT_OF_THE_SERVER.filter((act) => act !== 'workspace:create');

interface Told {
  readonly workspace: readonly string[];
  readonly server: readonly string[];
}

/** The matrix's twelve, by what each stands on, and what each is told by the plan's own list. */
const PEOPLE: ReadonlyArray<readonly [who: string, standing: Standing | null, told: Told]> = [
  ['operator', { operator: true, grant: 'owner' }, { workspace: heldBy('owner'), server: EVERY_ACT_OF_THE_SERVER }],
  [
    'operatorUngranted',
    { operator: true },
    { workspace: heldBy('owner').filter((act) => !BY_GRANT_ALONE.includes(act)), server: EVERY_ACT_OF_THE_SERVER },
  ],
  ['serverAdmin', { functionalRoles: [DAEMON_ADMIN_FUNCTIONAL_ROLE] }, { workspace: [], server: ADMINISTRATION }],
  ['owner', { grant: 'owner' }, { workspace: heldBy('owner'), server: [] }],
  ['editor', { grant: 'editor' }, { workspace: heldBy('editor'), server: [] }],
  ['viewer', { grant: 'viewer' }, { workspace: heldBy('viewer'), server: [] }],
  ['unknownRole', { grant: 'tester' }, { workspace: heldBy('viewer'), server: [] }],
  ['creator', { functionalRoles: [WORKSPACE_CREATE_FUNCTIONAL_ROLE] }, { workspace: [], server: ['workspace:create'] }],
  ['internalReader', { internal: true }, { workspace: heldBy('viewer'), server: [] }],
  ['guest', { internal: true, primaryRole: 'guest' }, { workspace: [], server: [] }],
  ['serviceAccount', { internal: true, principalKind: 'service' }, { workspace: [], server: [] }],
  ['nobody', null, { workspace: [], server: [] }],
];

function heldOn(fact: ActsFact, workspaceId: string): readonly string[] {
  return workspaceId in fact.workspaces ? fact.lists[fact.workspaces[workspaceId]] : [];
}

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

describe('the fact of a snapshot', () => {
  describe.each(PEOPLE)('%s', (_who, standing, told) => {
    const snapshot = standing === null ? null : snapshotOf(standing);
    const fact = actsFactOf(snapshot, [WORKSPACE]);

    it('is told the acts the plan gives them on the workspace', () => {
      expect([...heldOn(fact, WORKSPACE)].sort()).toEqual([...told.workspace].sort());
    });

    it('is told the acts the plan gives them of the server', () => {
      expect([...fact.server].sort()).toEqual([...told.server].sort());
    });

    it('is told nothing of a workspace they hold nothing on', () => {
      if (told.workspace.length > 0) {
        expect(fact.workspaces).toEqual({ [WORKSPACE]: 0 });
        return;
      }
      expect(fact.workspaces).toEqual({});
      expect(fact.lists).toEqual([]);
    });

    it('reads one entry, and the server alone, as the whole fact reads them', () => {
      expect(workspaceActsHeld(snapshot, WORKSPACE)).toEqual(heldOn(fact, WORKSPACE));
      expect(serverActsHeld(snapshot)).toEqual(fact.server);
    });
  });

  it("names every act this build knows, a workspace's first — the plan's 51 and 15", () => {
    const fact = actsFactOf(snapshotOf(), []);
    expect(fact.known).toBe(KNOWN_ACTS);
    expect(fact.known).toEqual([...WORKSPACE_ACTS, ...SERVER_ACTS]);
    expect([...fact.known].sort()).toEqual([...namesOf(A_WORKSPACES_ACTS), ...EVERY_ACT_OF_THE_SERVER].sort());
  });

  it('carries each distinct list once, and each workspace points at its own', () => {
    const snapshot = memberWithGrants({ [WORKSPACE]: 'viewer', [W2]: 'editor', [W3]: 'viewer', [W4]: 'owner' });
    const fact = actsFactOf(snapshot, [WORKSPACE, W2, W3, W4, W5]);
    expect(fact.lists).toHaveLength(3);
    expect(fact.workspaces).toEqual({ [WORKSPACE]: 0, [W2]: 1, [W3]: 0, [W4]: 2 });
    expect([...heldOn(fact, W2)].sort()).toEqual(heldBy('editor').sort());
    expect([...heldOn(fact, W4)].sort()).toEqual(heldBy('owner').sort());
  });

  it("keeps every list in the names' own order", () => {
    const snapshot = memberWithGrants({ [WORKSPACE]: 'viewer', [W2]: 'editor', [W4]: 'owner' });
    for (const list of actsFactOf(snapshot, [WORKSPACE, W2, W4]).lists) {
      expect(list).toEqual(WORKSPACE_ACTS.filter((act) => list.includes(act)));
    }
  });

  it('judges the workspaces it is handed and no other', () => {
    const snapshot = memberWithGrants({ [WORKSPACE]: 'owner', [W2]: 'editor' });
    expect(actsFactOf(snapshot, [W2]).workspaces).toEqual({ [W2]: 0 });
    expect(actsFactOf(snapshot, []).workspaces).toEqual({});
  });

  it('rides the wire as a whole message, and comes back as it left', () => {
    const snapshot = memberWithGrants({ [WORKSPACE]: 'viewer', [W2]: 'editor' });
    const message: SyncActsWholeMessage = {
      type: SYNC_ACTS_TYPE,
      whole: true,
      ...actsFactOf(snapshot, [WORKSPACE, W2]),
    };
    expect(v.parse(SyncActsMessageSchema, JSON.parse(JSON.stringify(message)))).toEqual(message);
  });
});

describe("the workspaces a snapshot's fact is judged over", () => {
  const OF_THE_HOST = new Set([WORKSPACE, W2, W3]);

  it("are the host's own for its operator, whatever grants the operator holds", () => {
    expect(workspaceIdsToJudge(snapshotOf({ operator: true }), OF_THE_HOST)).toEqual([WORKSPACE, W2, W3]);
    expect(workspaceIdsToJudge(snapshotOf({ operator: true, grant: 'owner' }), OF_THE_HOST)).toEqual([
      WORKSPACE,
      W2,
      W3,
    ]);
  });

  it('are the ones their snapshot reads for anyone else', () => {
    expect(workspaceIdsToJudge(memberWithGrants({ [W2]: 'viewer', [W4]: 'editor' }), OF_THE_HOST)).toEqual([W2, W4]);
    expect(workspaceIdsToJudge(snapshotOf({ internal: true }), OF_THE_HOST)).toEqual([WORKSPACE]);
    expect(workspaceIdsToJudge(snapshotOf(), OF_THE_HOST)).toEqual([]);
  });

  it('are none for nobody', () => {
    expect(workspaceIdsToJudge(null, OF_THE_HOST)).toEqual([]);
    expect(workspaceIdsToJudge(null, OF_THE_HOST, new Set([W2]))).toEqual([]);
  });

  it('narrow to the workspaces a change names — for the operator, those the host still holds', () => {
    const named = new Set([W2, W5]);

    expect(workspaceIdsToJudge(snapshotOf({ operator: true }), OF_THE_HOST, named)).toEqual([W2]);
    expect(workspaceIdsToJudge(memberWithGrants({ [WORKSPACE]: 'owner' }), OF_THE_HOST, named)).toEqual([W2, W5]);
  });
});
