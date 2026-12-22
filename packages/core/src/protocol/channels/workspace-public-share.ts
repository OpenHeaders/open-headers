/**
 * Workspace public-link bridge RPCs — a surface's `workspacePublicShare`
 * capability is a thin shim over these on a host whose long-lived
 * process holds the wires to joined servers: the extension's service
 * worker and the desktop's MAIN process. That process sends the call to
 * the server the workspace's Org is bound to, as the person signed in
 * there, and relays the server's answer — its refusals included. Where
 * the answer says the path a copy is read at, the process adds the
 * address: the server's own, as this host reaches it. Same shapes as the
 * capability contract.
 */

import type {
  WorkspacePublicShareMutationResult,
  WorkspacePublicSharePreview,
  WorkspacePublicShareStatus,
} from '../../capabilities/registry';

interface OfAWorkspace {
  workspaceId: string;
}

export interface WorkspacePublicShareRpc {
  /** Whether the server serves public links, and the standing copy's time and place. */
  'oh.workspacePublicShare.status': { req: OfAWorkspace; res: WorkspacePublicShareStatus };
  /** What a copy shared now would hold. */
  'oh.workspacePublicShare.preview': { req: OfAWorkspace; res: WorkspacePublicSharePreview };
  /** Share a copy, or replace the standing one. */
  'oh.workspacePublicShare.publish': { req: OfAWorkspace; res: WorkspacePublicShareMutationResult };
  /** Take the standing copy down. */
  'oh.workspacePublicShare.unpublish': { req: OfAWorkspace; res: WorkspacePublicShareMutationResult };
}
