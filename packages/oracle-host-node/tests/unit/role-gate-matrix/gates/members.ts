/** The members plane — the list any reader gets, and the owner's three: the candidates, a grant, a revoke. */

import {
  createPeerWorkspaceMembersRpc,
  GRANT_WORKSPACE_MEMBER_CHANNEL,
  LIST_WORKSPACE_MEMBERS_CHANNEL,
  REVOKE_WORKSPACE_MEMBER_CHANNEL,
} from '../../../../src/daemon/peer-workspace-members';
import type { Gate } from '../gate';
import type { Rig } from '../rig';
import { verdictOf, verdictWhen } from '../verdict';

function call(rig: Rig, type: string): Promise<unknown> {
  return createPeerWorkspaceMembersRpc({ getWsServer: () => null }).dispatch(
    { type, workspaceId: rig.workspaceId },
    rig.peer,
  );
}

export const listAWorkspacesMembers: Gate = async (rig) => {
  const answer = (await call(rig, LIST_WORKSPACE_MEMBERS_CHANNEL)) as { ok: boolean };
  return verdictWhen(answer.ok);
};

export const seeWhoCouldBeAdded: Gate = async (rig) => {
  const answer = (await call(rig, LIST_WORKSPACE_MEMBERS_CHANNEL)) as { candidates?: unknown };
  return verdictWhen(answer.candidates !== undefined);
};

/** The frames name no member: the owner test is judged and audited first, and nothing is granted or revoked. */
export const grantAMember: Gate = async (rig) =>
  verdictOf(await rig.judged(() => call(rig, GRANT_WORKSPACE_MEMBER_CHANNEL)));

export const revokeAMember: Gate = async (rig) =>
  verdictOf(await rig.judged(() => call(rig, REVOKE_WORKSPACE_MEMBER_CHANNEL)));
