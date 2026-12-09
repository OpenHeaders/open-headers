/** The catch-up a peer asks for a scope — `handleStateVector`, its row filter read off what it hands the responder. */

import { PROTOCOL_VERSION, SYNC_STATE_VECTOR_TYPE } from '@openheaders/core/protocol';
import { EXTENSION_WORKSPACE_GLOBAL_SCOPE } from '@openheaders/core/sync';
import { createPeerConnection } from '@openheaders/oracle/host-runtime/peer-connection';
import { handleStateVector } from '@openheaders/oracle/rpc';
import type { Gate } from '../gate';
import type { Rig } from '../rig';
import { verdictWhen } from '../verdict';

interface CatchUp {
  admitted: boolean;
  /** The list scope's row gate; absent where every row streams. */
  admitsRow?: (workspaceId: string) => boolean;
}

async function catchUp(rig: Rig, scope: string): Promise<CatchUp> {
  const seen: Pick<CatchUp, 'admitsRow'> = {};
  const outcome = await handleStateVector(
    { type: SYNC_STATE_VECTOR_TYPE, workspaceId: scope, perNodeMaxHlc: {} },
    createPeerConnection({
      peerId: 'peer-matrix',
      nodeId: 'node-matrix',
      role: 'extension',
      agent: '@openheaders/extension@test',
      workspaceId: rig.workspaceId,
      protocolVersion: PROTOCOL_VERSION,
      claims: { userId: rig.userId, deviceId: 'device-matrix', capabilities: new Set() },
      send: () => true,
      close: () => {},
    }),
    {
      respond: async (_message, _reply, options) => {
        seen.admitsRow = options?.workspaceListRowFilter;
        return { sentSnapshot: false, deltasSent: 0, syncedSent: true, stateVectorAfter: {} };
      },
    },
  );
  return { admitted: outcome.kind === 'ok', ...seen };
}

export const catchUpOnTheWorkspaceList: Gate = async (rig) =>
  verdictWhen((await catchUp(rig, EXTENSION_WORKSPACE_GLOBAL_SCOPE)).admitted);

export const catchUpOnAWorkspace: Gate = async (rig) => verdictWhen((await catchUp(rig, rig.workspaceId)).admitted);

export const receiveAWorkspacesRowInTheCatchUp: Gate = async (rig) => {
  const { admitted, admitsRow } = await catchUp(rig, EXTENSION_WORKSPACE_GLOBAL_SCOPE);
  return verdictWhen(admitted && (admitsRow?.(rig.workspaceId) ?? true));
};
