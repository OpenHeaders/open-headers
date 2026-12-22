/**
 * The `workspaceMembers` capability as a surface registers it when its
 * host process answers the `oh.workspaceMembers.*` channels: the desktop
 * renderer over its preload bridge to MAIN, the extension's workbench
 * over the runtime message channel to the service worker. One shim, both
 * hosts — the host process holds the wires to joined servers, this side
 * only relays.
 */

import { hostBridge } from '../bridge';
import type { WorkspaceMembersApi } from '../capabilities/registry';

export function createBridgedWorkspaceMembers(): WorkspaceMembersApi {
  return {
    list: (workspaceId) => hostBridge.call('oh.workspaceMembers.list', { workspaceId }),
    grant: (workspaceId, userId, role) => hostBridge.call('oh.workspaceMembers.grant', { workspaceId, userId, role }),
    revoke: (workspaceId, userId) => hostBridge.call('oh.workspaceMembers.revoke', { workspaceId, userId }),
  };
}
