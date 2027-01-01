/**
 * Who a hub hands a workspace's vault to: reading a workspace is not
 * reading its vault. The person who may change the vault holds it; one
 * who reads the workspace alone is caught up without it, wherever their
 * socket sits, and no peer is answered on the vault's own read channel.
 */

import { type IdentitySnapshot, resetAuditSink, setAuditSink } from '@openheaders/core/identity';
import { PROTOCOL_VERSION, SYNC_STATE_VECTOR_TYPE } from '@openheaders/core/protocol';
import { EXTENSION_WORKSPACE_GLOBAL_SCOPE } from '@openheaders/core/sync';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createPeerConnection, type PeerClaims } from '../../src/host-runtime/peer-connection';
import { handleStateVector } from '../../src/rpc/handshake-dispatch';
import { dispatchSyncRpc } from '../../src/rpc/sync-rpc';
import type { RespondToStateVectorOptions } from '../../src/sync/handshake-responder';
import { holdsTheVaultOf } from '../../src/sync/vault-holder';

const WORKSPACE = '01900000-aaaa-7000-8000-000000000001';
const OTHER_WORKSPACE = '01900000-aaaa-7000-8000-000000000002';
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

const WHO_HOLDS_IT: ReadonlyArray<readonly [who: string, snapshot: IdentitySnapshot | null, holds: boolean]> = [
  ['the operator', snapshotOf({ operator: true }), true],
  ['an owner', snapshotOf({ grant: 'owner' }), true],
  ['an editor', snapshotOf({ grant: 'editor' }), true],
  ['a viewer', snapshotOf({ grant: 'viewer' }), false],
  ['a member reading an internal workspace', snapshotOf({ internal: true }), false],
  ['a member with no grant', snapshotOf({}), false],
  ['nobody', null, false],
];

/** The people a catch-up of the workspace is answered for at all — each reads it. */
const WHO_READS_IT = WHO_HOLDS_IT.filter(([who]) => who !== 'a member with no grant' && who !== 'nobody');

const CLAIMS: PeerClaims = { userId: USER_ID, deviceId: 'device-peer', capabilities: new Set() };

/** What the responder is told for one catch-up; `null` where the catch-up never reached it. */
async function toldTheResponder(
  snapshot: IdentitySnapshot | null,
  scope: string,
  transportSaid: RespondToStateVectorOptions,
  claims: PeerClaims | null = CLAIMS,
): Promise<RespondToStateVectorOptions | null | undefined> {
  let told: RespondToStateVectorOptions | null | undefined = null;
  await handleStateVector(
    { type: SYNC_STATE_VECTOR_TYPE, workspaceId: scope, perNodeMaxHlc: {} },
    createPeerConnection({
      peerId: 'peer-1',
      nodeId: 'node-peer',
      role: 'extension',
      agent: '@openheaders/extension@test',
      workspaceId: WORKSPACE,
      protocolVersion: PROTOCOL_VERSION,
      ...(claims ? { claims } : {}),
      send: () => true,
      close: () => {},
    }),
    {
      responder: transportSaid,
      resolveSnapshot: async () => snapshot,
      readDeliveredWorkspaceIds: async () => new Set(),
      markDeliveredWorkspaceIds: async () => {},
      respond: async (_message, _reply, options) => {
        told = options;
        return { sentSnapshot: false, deltasSent: 0, syncedSent: true, stateVectorAfter: {} };
      },
    },
  );
  return told;
}

beforeEach(() => {
  setAuditSink(() => {});
});

afterEach(() => {
  resetAuditSink();
});

describe("a workspace's vault at a hub", () => {
  it.each(WHO_HOLDS_IT)('is held by who may change it: %s', (_who, snapshot, holds) => {
    expect(holdsTheVaultOf(snapshot, WORKSPACE)).toBe(holds);
  });

  it('is held on the workspace the grant names, and on no other', () => {
    expect(holdsTheVaultOf(snapshotOf({ grant: 'owner' }), OTHER_WORKSPACE)).toBe(false);
  });
});

describe("a peer's catch-up of a workspace", () => {
  it.each(WHO_READS_IT)(
    'on the same device carries the vault only for who holds it: %s',
    async (_who, snapshot, holds) => {
      const told = await toldTheResponder(snapshot, WORKSPACE, { withholdSameDeviceOnly: false });
      expect(told?.withholdSameDeviceOnly === true).toBe(!holds);
    },
  );

  it.each(WHO_READS_IT)('on another device carries no vault, whoever asks: %s', async (_who, snapshot) => {
    const told = await toldTheResponder(snapshot, WORKSPACE, { withholdSameDeviceOnly: true });
    expect(told?.withholdSameDeviceOnly).toBe(true);
  });

  it('keeps what else the transport said, beside the withholding', async () => {
    const told = await toldTheResponder(snapshotOf({ grant: 'viewer' }), WORKSPACE, { gitHead: 'abc1234' });
    expect(told).toMatchObject({ gitHead: 'abc1234', withholdSameDeviceOnly: true });
  });

  it('of the workspace list is told nothing of the vault: the list holds none', async () => {
    const told = await toldTheResponder(snapshotOf({ grant: 'viewer' }), EXTENSION_WORKSPACE_GLOBAL_SCOPE, {
      withholdSameDeviceOnly: false,
    });
    expect(told?.withholdSameDeviceOnly).toBe(false);
  });

  it('with no person behind it — the seam that asks no sign-in — stays as the transport said', async () => {
    const told = await toldTheResponder(null, WORKSPACE, { withholdSameDeviceOnly: false }, null);
    expect(told?.withholdSameDeviceOnly).toBe(false);
  });
});

describe("the vault's own read channel", () => {
  it('answers no peer: to a peer the dispatcher does not own it', () => {
    expect(dispatchSyncRpc({ type: 'oh.sync.snapshotVault', workspaceId: WORKSPACE }, { userId: USER_ID })).toBeNull();
  });
});
