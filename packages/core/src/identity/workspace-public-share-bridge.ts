/**
 * The `workspacePublicShare` capability as a surface registers it when
 * its host process answers the `oh.workspacePublicShare.*` channels: the
 * desktop renderer over its preload bridge to MAIN, the extension's
 * workbench over the runtime message channel to the service worker. One
 * shim, both hosts — the host process holds the wires to joined servers
 * and knows the address it reaches each by, this side only relays.
 */

import { hostBridge } from '../bridge';
import type { WorkspacePublicShareApi } from '../capabilities/registry';

export function createBridgedWorkspacePublicShare(): WorkspacePublicShareApi {
  return {
    status: (workspaceId) => hostBridge.call('oh.workspacePublicShare.status', { workspaceId }),
    preview: (workspaceId) => hostBridge.call('oh.workspacePublicShare.preview', { workspaceId }),
    publish: (workspaceId) => hostBridge.call('oh.workspacePublicShare.publish', { workspaceId }),
    unpublish: (workspaceId) => hostBridge.call('oh.workspacePublicShare.unpublish', { workspaceId }),
  };
}
