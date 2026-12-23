/**
 * The matrix: a gate a row, a person a column, as the server judges
 * today. Eight verdict rows are all it holds — each gate answers as one
 * of them.
 */

import type { Gate } from './gate';
import * as admin from './gates/admin';
import * as agent from './gates/agent';
import * as catchUp from './gates/catch-up';
import * as delegated from './gates/delegated';
import * as members from './gates/members';
import * as mocks from './gates/mocks';
import * as publicCopy from './gates/public-copy';
import * as requests from './gates/requests';
import * as serverSends from './gates/server-sends';
import * as syncChannels from './gates/sync-channels';
import * as syncedWrite from './gates/synced-write';
import type { Person } from './people';
import type { Verdict } from './verdict';

const A = 'allow';
const D = 'deny';

type VerdictRow = readonly [
  operator: Verdict,
  operatorUngranted: Verdict,
  serverAdmin: Verdict,
  owner: Verdict,
  editor: Verdict,
  viewer: Verdict,
  unknownRole: Verdict,
  creator: Verdict,
  internalReader: Verdict,
  guest: Verdict,
  serviceAccount: Verdict,
  nobody: Verdict,
];

//                                 op op0 adm own edi vie unk cre int gue svc nob
const ADMITTED: VerdictRow = /* */ [A, A, A, A, A, A, A, A, A, A, A, D];
const READS: VerdictRow = /*    */ [A, A, D, A, A, A, A, D, A, D, D, D];
const WRITES: VerdictRow = /*   */ [A, A, D, A, A, D, D, D, D, D, D, D];
const FLIPS: VerdictRow = /*    */ [A, A, D, A, D, D, D, D, D, D, D, D];
const OWNS: VerdictRow = /*     */ [A, D, D, A, D, D, D, D, D, D, D, D];
const CREATES: VerdictRow = /*  */ [A, A, D, D, D, D, D, A, D, D, D, D];
const ADMINISTERS: VerdictRow = /**/ [A, A, A, D, D, D, D, D, D, D, D, D];
const OPERATES: VerdictRow = /* */ [A, A, D, D, D, D, D, D, D, D, D, D];

export interface MatrixRow {
  readonly label: string;
  readonly gate: Gate;
  readonly verdicts: VerdictRow;
}

export const MATRIX: readonly MatrixRow[] = [
  { label: 'catch up on the workspace list', gate: catchUp.catchUpOnTheWorkspaceList, verdicts: ADMITTED },
  { label: 'catch up on a workspace', gate: catchUp.catchUpOnAWorkspace, verdicts: READS },
  {
    label: "receive a workspace's row in the catch-up",
    gate: catchUp.receiveAWorkspacesRowInTheCatchUp,
    verdicts: READS,
  },

  { label: 'write to a workspace', gate: syncedWrite.writeToAWorkspace, verdicts: WRITES },
  {
    label: 'write a vault secret to a workspace',
    gate: syncedWrite.writeAVaultSecretToAWorkspace,
    verdicts: WRITES,
  },
  { label: 'create a workspace', gate: syncedWrite.createAWorkspace, verdicts: CREATES },
  { label: 'rename a workspace', gate: syncedWrite.renameAWorkspace, verdicts: WRITES },
  { label: 'delete a workspace', gate: syncedWrite.deleteAWorkspace, verdicts: FLIPS },
  { label: 'reorder the workspace list', gate: syncedWrite.reorderTheWorkspaceList, verdicts: WRITES },
  { label: 'change who can see a workspace', gate: syncedWrite.changeWhoCanSeeAWorkspace, verdicts: FLIPS },
  {
    label: 'write the workspace list naming no workspace',
    gate: syncedWrite.writeTheListNamingNoWorkspace,
    verdicts: OPERATES,
  },
  { label: 'apply a batch sent whole', gate: syncedWrite.applyABatchSentWhole, verdicts: WRITES },

  { label: 'read a kind of item', gate: syncChannels.readAKindOfItem, verdicts: READS },
  { label: 'read the workspace list', gate: syncChannels.readTheWorkspaceList, verdicts: ADMITTED },
  { label: "read a workspace's row of the list", gate: syncChannels.readAWorkspacesRowOfTheList, verdicts: READS },
  { label: 'read the activity list', gate: syncChannels.readTheActivityList, verdicts: READS },
  { label: 'read the activity mutes', gate: syncChannels.readTheActivityMutes, verdicts: READS },
  { label: 'mark activity read', gate: syncChannels.markActivityRead, verdicts: WRITES },
  { label: 'mute an activity item', gate: syncChannels.muteAnActivityItem, verdicts: WRITES },
  { label: 'unmute an activity item', gate: syncChannels.unmuteAnActivityItem, verdicts: WRITES },
  { label: 'revert an activity entry', gate: syncChannels.revertAnActivityEntry, verdicts: WRITES },
  { label: 'publish presence', gate: syncChannels.publishPresence, verdicts: READS },
  { label: 'read presence', gate: syncChannels.readPresence, verdicts: READS },
  { label: 'send presence as a peer', gate: syncChannels.sendPresenceAsAPeer, verdicts: READS },

  { label: 'administer the server', gate: admin.administerTheServer, verdicts: ADMINISTERS },
  { label: 'ask whether I administer', gate: admin.askWhetherIAdminister, verdicts: ADMINISTERS },

  { label: 'run a request here', gate: requests.runARequestHere, verdicts: WRITES },
  { label: 'run a GraphQL request here', gate: requests.runAGraphqlRequestHere, verdicts: WRITES },
  { label: 'run a gRPC request here', gate: requests.runAGrpcRequestHere, verdicts: WRITES },
  { label: 'read the cookie jar', gate: requests.readTheCookieJar, verdicts: READS },
  { label: 'read the script fact', gate: requests.readTheScriptFact, verdicts: READS },
  { label: 'clear the cookie jar', gate: requests.clearTheCookieJar, verdicts: WRITES },
  { label: 'delete a cookie', gate: requests.deleteACookie, verdicts: WRITES },

  { label: 'hand over a resolved request', gate: delegated.handOverAResolvedRequest, verdicts: WRITES },
  { label: 'hand over a gRPC call', gate: delegated.handOverAGrpcCall, verdicts: WRITES },
  { label: 'open a WebSocket here', gate: delegated.openAWebSocketHere, verdicts: WRITES },
  { label: 'open an MQTT session here', gate: delegated.openAnMqttSessionHere, verdicts: WRITES },
  { label: 'open a gRPC stream here', gate: delegated.openAGrpcStreamHere, verdicts: WRITES },

  { label: 'start a mock', gate: mocks.startAMock, verdicts: WRITES },
  { label: 'stop a mock', gate: mocks.stopAMock, verdicts: WRITES },
  { label: 'read what mocks run here', gate: mocks.readWhatMocksRunHere, verdicts: READS },
  { label: "read a mock's calls", gate: mocks.readAMocksCalls, verdicts: READS },
  { label: "open a mock's call", gate: mocks.openAMocksCall, verdicts: READS },
  { label: "open a mock's call raw", gate: mocks.openAMocksCallRaw, verdicts: WRITES },

  { label: "list a workspace's members", gate: members.listAWorkspacesMembers, verdicts: READS },
  { label: 'see who could be added', gate: members.seeWhoCouldBeAdded, verdicts: OWNS },
  { label: 'grant a member', gate: members.grantAMember, verdicts: OWNS },
  { label: 'revoke a member', gate: members.revokeAMember, verdicts: OWNS },

  { label: "read the public copy's status", gate: publicCopy.readThePublicCopysStatus, verdicts: OWNS },
  { label: 'preview the public copy', gate: publicCopy.previewThePublicCopy, verdicts: OWNS },
  { label: 'publish the public copy', gate: publicCopy.publishThePublicCopy, verdicts: OWNS },
  { label: 'unpublish the public copy', gate: publicCopy.unpublishThePublicCopy, verdicts: OWNS },

  {
    label: "be sent a workspace's committed write",
    gate: serverSends.beSentAWorkspacesCommittedWrite,
    verdicts: READS,
  },
  { label: "be offered a workspace's rows", gate: serverSends.beOfferedAWorkspacesRows, verdicts: READS },
  { label: 'keep a workspace at a retract', gate: serverSends.keepAWorkspaceAtARetract, verdicts: READS },

  { label: 'call a read tool as an agent', gate: agent.callAReadTool, verdicts: READS },
  { label: 'call a write tool as an agent', gate: agent.callAWriteTool, verdicts: WRITES },
  { label: 'send a request through an agent', gate: agent.sendARequestThroughAnAgent, verdicts: WRITES },
  { label: 'get a token through an agent', gate: agent.getATokenThroughAnAgent, verdicts: WRITES },
  { label: 'run a workflow through an agent', gate: agent.runAWorkflowThroughAnAgent, verdicts: WRITES },
  { label: 'call an observe tool as an agent', gate: agent.callAnObserveTool, verdicts: ADMINISTERS },
  { label: 'list workspaces through an agent', gate: agent.listWorkspacesThroughAnAgent, verdicts: ADMITTED },
  {
    label: 'be listed a workspace through an agent',
    gate: agent.beListedAWorkspaceThroughAnAgent,
    verdicts: READS,
  },
  { label: 'create a workspace through an agent', gate: agent.createAWorkspaceThroughAnAgent, verdicts: OPERATES },
  {
    label: 'switch the active workspace through an agent',
    gate: agent.switchTheActiveWorkspaceThroughAnAgent,
    verdicts: OPERATES,
  },
  {
    label: 'switch the active environment through an agent',
    gate: agent.switchTheActiveEnvironmentThroughAnAgent,
    verdicts: OPERATES,
  },
  { label: 'reveal a secret through an agent', gate: agent.revealASecretThroughAnAgent, verdicts: OPERATES },
];

export function byPerson(verdicts: VerdictRow): Record<Person, Verdict> {
  const [operator, operatorUngranted, serverAdmin, owner, editor, viewer, unknownRole, creator, ...rest] = verdicts;
  const [internalReader, guest, serviceAccount, nobody] = rest;
  return {
    operator,
    operatorUngranted,
    serverAdmin,
    owner,
    editor,
    viewer,
    unknownRole,
    creator,
    internalReader,
    guest,
    serviceAccount,
    nobody,
  };
}
