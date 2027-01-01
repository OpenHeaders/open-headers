/**
 * The gate table of the sync + awareness dispatcher: a rule that names
 * an act must answer exactly as the capability it is audited under —
 * the decision and its reason — and the channels that name none are
 * the three that have no act. Kept from a peer: the read of a
 * workspace's vault, the reads of the host's own "Not accepted" record,
 * and an entry of it applied again.
 */

import { hasCapability, type IdentitySnapshot } from '@openheaders/core/identity';
import { describe, expect, it } from 'vitest';

import { judgeSyncGateRule, SYNC_GATE_RULES, servesAPeer } from '../../src/rpc/sync-gate-rules';

const WORKSPACE = '01900000-aaaa-7000-8000-000000000001';
const USER_ID = '01900000-aaaa-7000-8000-000000000aaa';
const ORG_ID = '01900000-aaaa-7000-8000-000000000bbb';
const PRINCIPAL_ID = '01900000-aaaa-7000-8000-000000000ccc';

interface Standing {
  operator?: boolean;
  grant?: 'owner' | 'editor' | 'viewer';
  internal?: boolean;
}

function snapshotOf(standing: Standing): IdentitySnapshot {
  return {
    user: { id: USER_ID, displayName: 'John Doe', homeOrgId: ORG_ID, isStandalone: false },
    principal: { id: PRINCIPAL_ID, userId: USER_ID, orgId: ORG_ID },
    membership: {
      id: '01900000-aaaa-7000-8000-000000000ddd',
      userId: USER_ID,
      orgId: ORG_ID,
      primaryRole: 'member',
      functionalRoles: [],
    },
    ...(standing.operator
      ? { localAdmin: { id: '01900000-aaaa-7000-8000-000000000eee', userId: USER_ID, isLocal: true } }
      : {}),
    wraByWorkspaceId: new Map(
      standing.grant !== undefined
        ? [
            [
              WORKSPACE,
              {
                id: '01900000-bbbb-7000-8000-000000000001',
                principalId: PRINCIPAL_ID,
                workspaceId: WORKSPACE,
                role: standing.grant,
              },
            ],
          ]
        : [],
    ),
    orgs: new Map([[ORG_ID, { id: ORG_ID, name: 'openheaders.io', hostKind: 'daemon', isPrivate: false }]]),
    ...(standing.internal ? { internalReadWorkspaceIds: new Set([WORKSPACE]) } : {}),
  };
}

const PEOPLE: ReadonlyArray<readonly [who: string, snapshot: IdentitySnapshot | null]> = [
  ['nobody', null],
  ['the operator', snapshotOf({ operator: true })],
  ['an owner', snapshotOf({ grant: 'owner' })],
  ['an editor', snapshotOf({ grant: 'editor' })],
  ['a viewer', snapshotOf({ grant: 'viewer' })],
  ['a member with no grant', snapshotOf({})],
  ['a member reading an internal workspace', snapshotOf({ internal: true })],
];

describe("the sync dispatcher's gate table", () => {
  it.each(PEOPLE)('a rule that names an act answers as its capability, for %s', (_who, snapshot) => {
    for (const [channel, rule] of SYNC_GATE_RULES) {
      if (rule.act === undefined) continue;
      expect(judgeSyncGateRule(rule, snapshot, WORKSPACE), channel).toEqual(
        hasCapability(snapshot, rule.capability, { workspaceId: WORKSPACE }),
      );
    }
  });

  it('names no act for the workspace list and for the two that apply a batch, and for no other channel', () => {
    const withoutAnAct = [...SYNC_GATE_RULES].filter(([, rule]) => rule.act === undefined).map(([channel]) => channel);
    expect(withoutAnAct.sort()).toEqual([
      'oh.sync.apply',
      'oh.sync.applyNotAcceptedAgain',
      'oh.sync.snapshotExtensionWorkspaces',
    ]);
  });

  it("asks the activity's own acts on the activity channels, and the read of what syncs on every other", () => {
    const named = new Map([...SYNC_GATE_RULES].flatMap(([channel, rule]) => (rule.act ? [[channel, rule.act]] : [])));
    const activity = {
      'oh.sync.listActivity': 'activity:read',
      'oh.sync.listActivityMutes': 'activity:read',
      'oh.sync.markActivityRead': 'activity:mark',
      'oh.sync.muteActivityEntity': 'activity:mark',
      'oh.sync.unmuteActivityEntity': 'activity:mark',
      'oh.sync.revertActivity': 'activity:revert',
    };
    for (const [channel, act] of Object.entries(activity)) {
      expect(named.get(channel), channel).toBe(act);
      named.delete(channel);
    }
    expect(named.size).toBeGreaterThan(0);
    for (const [channel, act] of named) expect(act, channel).toBe('workspace:read');
  });

  it('serves a peer every channel but the vault\'s read and the three of the "Not accepted" record', () => {
    const keptFromAPeer = [...SYNC_GATE_RULES]
      .filter(([, rule]) => rule.peer !== undefined)
      .map(([channel]) => channel);
    expect(keptFromAPeer.sort()).toEqual([
      'oh.sync.applyNotAcceptedAgain',
      'oh.sync.readNotAcceptedVersion',
      'oh.sync.snapshotNotAccepted',
      'oh.sync.snapshotVault',
    ]);

    for (const channel of SYNC_GATE_RULES.keys()) {
      expect(servesAPeer(channel), channel).toBe(!keptFromAPeer.includes(channel));
    }
    expect(servesAPeer('oh.sync.mutation')).toBe(true);

    // Reading a workspace is not reading its vault: a page asks its own
    // host, and a hub answers no peer on this channel.
    const vault = SYNC_GATE_RULES.get('oh.sync.snapshotVault');
    expect(vault).toMatchObject({ capability: 'workspace.read', act: 'workspace:read', peer: 'not-served' });
    expect(vault?.ownPerson).toBeUndefined();

    const read = SYNC_GATE_RULES.get('oh.sync.snapshotNotAccepted');
    expect(read).toMatchObject({ capability: 'workspace.read', act: 'workspace:read', peer: 'not-served' });
    expect(read?.ownPerson).toBeUndefined();

    const version = SYNC_GATE_RULES.get('oh.sync.readNotAcceptedVersion');
    expect(version).toMatchObject({ capability: 'workspace.read', act: 'workspace:read', peer: 'not-served' });
    expect(version?.ownPerson).toBeUndefined();

    const again = SYNC_GATE_RULES.get('oh.sync.applyNotAcceptedAgain');
    expect(again).toMatchObject({ capability: 'workspace.write', ownPerson: 'at-the-door', peer: 'not-served' });
    expect(again?.resolveWorkspaceId({ workspaceId: WORKSPACE })).toBe(WORKSPACE);
  });
});
