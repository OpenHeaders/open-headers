/**
 * Workspace-members bridge RPCs — a surface's `workspaceMembers`
 * capability is a thin shim over these on a host whose long-lived
 * process holds the wires to joined servers: the extension's service
 * worker and the desktop's MAIN process. That process sends the call to
 * the server the workspace's Org is bound to, as the person signed in
 * there, and relays the server's answer — its refusals included. A
 * workspace with no server to ask, or one that cannot be reached,
 * answers `ok: false` with no words of its own. Same shapes as the
 * capability contract.
 */

import type { WorkspaceMembersListResult, WorkspaceMembersMutationResult } from '../../capabilities/registry';

export interface WorkspaceMembersRpc {
  /** Who holds a grant on the workspace, and — for who manages them — who can be added. */
  'oh.workspaceMembers.list': { req: { workspaceId: string }; res: WorkspaceMembersListResult };
  /** Add a person, or change the role of one who is there. */
  'oh.workspaceMembers.grant': {
    req: { workspaceId: string; userId: string; role: 'editor' | 'viewer' };
    res: WorkspaceMembersMutationResult;
  };
  /** Take a person's grant away. */
  'oh.workspaceMembers.revoke': { req: { workspaceId: string; userId: string }; res: WorkspaceMembersMutationResult };
}
