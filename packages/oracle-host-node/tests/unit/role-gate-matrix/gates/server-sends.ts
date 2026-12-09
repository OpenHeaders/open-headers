/** What a server sends a peer of its own accord — the forward of a committed write, the offer, the retract. */

import { offerWorkspaceRowsToUserPeers } from '../../../../src/daemon/grant-workspace-offer';
import { retractWorkspaceRowsFromUserPeers } from '../../../../src/daemon/grant-workspace-retract';
import { makeWorkspaceReadFilter } from '../../../../src/daemon/peer-read-filter';
import type { OracleWsServer, PeerSummary } from '../../../../src/host-runtime/ws-server';
import type { Gate } from '../gate';
import type { Rig } from '../rig';
import { verdictWhen } from '../verdict';

function peerOf(rig: Rig): PeerSummary {
  return {
    peerId: 'peer-matrix',
    role: 'extension',
    agent: '@openheaders/extension@test',
    workspaceId: rig.workspaceId,
    nodeId: 'node-matrix',
    installId: null,
    tokenId: 'device-matrix',
    userId: rig.userId,
    isLoopback: true,
  };
}

/** A server whose one connected peer is this person's. */
function serverOf(rig: Rig): OracleWsServer {
  const peer = peerOf(rig);
  return {
    broadcast: () => {},
    broadcastFrame: () => {},
    connectedCount: () => 1,
    connectedTokenIds: () => new Set(),
    closePeersByTokenId: () => 0,
    listConnectedPeers: () => [peer],
    subscribePeerChange: () => () => {},
    close: async () => {},
  };
}

export const beSentAWorkspacesCommittedWrite: Gate = async (rig) => {
  const peer = peerOf(rig);
  return verdictWhen((await makeWorkspaceReadFilter(rig.workspaceId, [peer]))(peer));
};

export const beOfferedAWorkspacesRows: Gate = async (rig) =>
  verdictWhen((await offerWorkspaceRowsToUserPeers(rig.userId, [rig.workspaceId], () => serverOf(rig))) > 0);

export const keepAWorkspaceAtARetract: Gate = async (rig) =>
  verdictWhen((await retractWorkspaceRowsFromUserPeers(rig.userId, [rig.workspaceId], () => serverOf(rig))) === 0);
